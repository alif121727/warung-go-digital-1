#!/usr/bin/env python3
"""Audit otomatis situs Warung Go Digital.

Mengukur hal-hal yang bisa dibuktikan dari hasil render Chromium:
bobot halaman, galat konsol, tautan internal yang rusak, atribut alt,
label formulir, urutan judul, target sentuh, dan overflow horizontal.

Jalankan (butuh server statis di port 12000):
    python3 -m http.server 12000 &
    python3 scripts/quality-check/audit-web.py

Hasil: reports/audit-web.json + ringkasan di stdout.
"""
import json
import os
import sys
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

BASE = os.environ.get("WGD_BASE", "http://localhost:12000/warung-go-digital/")
AKAR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KELUAR = os.path.join(AKAR, "reports", "audit-web.json")

HALAMAN = [
    ("landing", ""),
    ("unduh", "unduh.html"),
    ("privasi", "privasi.html"),
    ("panel-mitra", "app/"),
    ("pemilik", "pemilik/"),
    ("pengelola", "admin/"),
]

LEBAR = [320, 360, 390, 768, 1024, 1440, 1920]


def audit_halaman(b, nama, jalur):
    url = urljoin(BASE, jalur)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    # Lewati pembuka agar pengukuran tidak terganggu lapisan penuh layar.
    pg.add_init_script("try{sessionStorage.setItem('wgd-pembuka','1')}catch(e){}")
    galat, gagal, byte = [], [], {"total": 0}

    pg.on("pageerror", lambda e: galat.append(str(e)))
    pg.on("console", lambda m: galat.append(m.text) if m.type == "error" else None)
    pg.on("requestfailed", lambda r: gagal.append(f"{r.url} :: {r.failure}"))

    def hitung(res):
        try:
            panjang = res.headers.get("content-length")
            if panjang:
                byte["total"] += int(panjang)
        except Exception:
            pass

    pg.on("response", hitung)
    resp = pg.goto(url, wait_until="load")
    pg.wait_for_timeout(1500)

    hasil = {
        "nama": nama,
        "url": url,
        "status": resp.status if resp else None,
        "judul": pg.title(),
        "meta_deskripsi": pg.eval_on_selector(
            'meta[name="description"]', "e=>e.content"
        ) if pg.query_selector('meta[name="description"]') else None,
        "galat_konsol": galat,
        "permintaan_gagal": gagal,
        "byte_terkirim": byte["total"],
        "gambar_tanpa_alt": pg.evaluate(
            """() => [...document.images].filter(i => !i.hasAttribute('alt')).map(i => i.currentSrc || i.src)"""
        ),
        "input_tanpa_label": pg.evaluate(
            """() => [...document.querySelectorAll('input:not([type=hidden]), select, textarea')]
                 .filter(el => {
                   if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return false;
                   if (el.id && document.querySelector('label[for="' + el.id + '"]')) return false;
                   return !el.closest('label');
                 }).map(el => el.id || el.name || el.tagName)"""
        ),
        "judul_halaman": pg.evaluate(
            "() => [...document.querySelectorAll('h1,h2,h3,h4')].map(h => h.tagName + ':' + h.textContent.trim().slice(0,60))"
        ),
        "jumlah_h1": pg.evaluate("() => document.querySelectorAll('h1').length"),
        "tombol_tanpa_nama": pg.evaluate(
            """() => [...document.querySelectorAll('button, a')]
                 .filter(el => !(el.textContent || '').trim()
                    && !el.getAttribute('aria-label')
                    && !el.querySelector('[aria-label]')
                    && !el.querySelector('img[alt]:not([alt=""])'))
                 .map(el => el.outerHTML.slice(0, 90))"""
        ),
        "target_kecil": pg.evaluate(
            """() => [...document.querySelectorAll('a, button, [role=button]')]
                 .filter(el => {
                   const r = el.getBoundingClientRect();
                   if (!r.width || !r.height) return false;
                   return r.width < 24 || r.height < 24;
                 }).slice(0, 20)
                 .map(el => (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40)
                    + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height))"""
        ),
        "overflow": {},
    }

    for w in LEBAR:
        try:
            pg.set_viewport_size({"width": w, "height": 900})
            pg.wait_for_timeout(220)
            r = pg.evaluate(
                "() => ({sw: document.documentElement.scrollWidth, iw: window.innerWidth})"
            )
            hasil["overflow"][str(w)] = {
                "scrollWidth": r["sw"],
                "innerWidth": r["iw"],
                "meluber": r["sw"] > r["iw"] + 1,
            }
        except Exception as e:
            # Navigasi tak terduga (mis. service worker memperbarui halaman)
            # tidak boleh menggagalkan seluruh audit.
            hasil["overflow"][str(w)] = {"galat": str(e)}
            try:
                pg.wait_for_load_state("load", timeout=5000)
            except Exception:
                pass

    try:
        pg.set_viewport_size({"width": 1440, "height": 900})
        pg.reload(wait_until="load")
        pg.wait_for_timeout(1200)
        hasil["lcp_ms"] = pg.evaluate(
            """() => new Promise(resolve => {
                 const nav = performance.getEntriesByType('navigation')[0] || {};
                 const paint = performance.getEntriesByType('paint');
                 const lcp = performance.getEntriesByType('largest-contentful-paint');
                 resolve(Math.round((lcp.length ? lcp[lcp.length-1].startTime : (nav.domContentLoadedEventEnd || 0))));
               })"""
        )
        hasil["dom_content_ms"] = pg.evaluate(
            "() => Math.round((performance.getEntriesByType('navigation')[0]||{}).domContentLoadedEventEnd || 0)"
        )
    except Exception as e:
        hasil["lcp_ms"] = None
        hasil["catatan_lcp"] = str(e)

    pg.close()
    return hasil


def tautan_internal(b):
    """Kumpulkan tautan internal dari landing lalu periksa statusnya."""
    pg = b.new_page(viewport={"width": 1280, "height": 900})
    pg.goto(BASE, wait_until="load")
    pg.wait_for_timeout(800)
    href = pg.evaluate(
        "() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'))"
    )
    pg.close()

    unik = sorted({
        urljoin(BASE, h).split("#")[0]
        for h in href
        if h and not h.startswith(("http", "mailto:", "tel:", "javascript:", "data:"))
    })
    hasil = []
    ctx = b.new_context()
    req = ctx.request
    for u in unik:
        if not u.startswith(BASE):
            continue
        try:
            r = req.get(u, timeout=15000)
            hasil.append({"url": u, "status": r.status})
        except Exception as e:
            hasil.append({"url": u, "status": None, "galat": str(e)})
    ctx.close()
    return hasil


def main():
    os.makedirs(os.path.dirname(KELUAR), exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        halaman = []
        for n, j in HALAMAN:
            try:
                halaman.append(audit_halaman(b, n, j))
            except Exception as e:
                halaman.append({"nama": n, "galat": str(e), "overflow": {},
                                "galat_konsol": [], "permintaan_gagal": [],
                                "gambar_tanpa_alt": [], "input_tanpa_label": [],
                                "jumlah_h1": 0, "byte_terkirim": 0, "status": None,
                                "judul": "", "target_kecil": [], "judul_halaman": []})
        laporan = {
            "dasar": BASE,
            "halaman": halaman,
            "tautan_internal": tautan_internal(b),
        }
        b.close()

    with open(KELUAR, "w", encoding="utf-8") as f:
        json.dump(laporan, f, ensure_ascii=False, indent=2)

    print(f"Ditulis: {KELUAR}\n")
    for h in laporan["halaman"]:
        rusak = [o for o, v in h["overflow"].items() if v["meluber"]]
        print(f"{h['nama']:12} status={h['status']} byte={h['byte_terkirim']:>8} "
              f"galat={len(h['galat_konsol'])} alt_kosong={len(h['gambar_tanpa_alt'])} "
              f"label_kurang={len(h['input_tanpa_label'])} h1={h['jumlah_h1']} "
              f"overflow={rusak or 'bersih'} lcp={h.get('lcp_ms')}ms")
    tautan_rusak = [t for t in laporan["tautan_internal"] if t["status"] != 200]
    print(f"\nTautan internal diperiksa: {len(laporan['tautan_internal'])}, rusak: {len(tautan_rusak)}")
    for t in tautan_rusak:
        print("  RUSAK", t)


if __name__ == "__main__":
    sys.exit(main())
