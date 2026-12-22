#!/usr/bin/env python3
"""Uji status pesanan pelanggan: token, server, dan tombol Perbarui."""
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
def port_bebas():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


PORT = port_bebas()
BASE = f"http://127.0.0.1:{PORT}"
B = "http://localhost:12000/warung-go-digital/"
lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<56} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<56} {bukti}")


def minta(method, jalur, isi=None, kunci=None, admin=None):
    data = json.dumps(isi).encode() if isi is not None else None
    req = urllib.request.Request(BASE + jalur, data=data, method=method)
    req.add_header("content-type", "application/json")
    if kunci:
        req.add_header("x-kunci-sinkron", kunci)
    if admin:
        req.add_header("x-kunci-admin", admin)
    try:
        with urllib.request.urlopen(req, timeout=5) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


MENU = [
    {"nama": "Nasi Goreng", "harga": 15000, "kategori": "Makanan"},
    {"nama": "Es Teh", "harga": 5000, "kategori": "Minuman"},
]
PUBLIK = {
    "wgd": 2,
    "jenis": "menu-publik",
    "warung": {
        "id": "status-uji", "nama": "Warung Status", "pemilik": "Bu Uji",
        "wa": "6281234567890", "alamat": "Jl. Uji", "kategori": "Makanan",
        "layanan": ["makan", "bungkus"],
    },
    "menu": MENU,
}


def main():
    tmp = tempfile.mkdtemp(prefix="wgd-status-")
    env = os.environ.copy()
    env.update({
        "PORT": str(PORT),
        "DATA": os.path.join(tmp, "laporan.json"),
        "KUNCI_TULIS": "tulis-uji",
        "KUNCI_BACA": "baca-uji",
        "KUNCI_ADMIN": "admin-uji",
    })
    proc = subprocess.Popen(["node", "sinkron/server.mjs"], cwd=str(ROOT), env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        for _ in range(40):
            try:
                if minta("GET", "/api/status")[0] == 200:
                    break
            except Exception:
                time.sleep(0.15)
        else:
            raise RuntimeError("server tidak siap")

        kode, t = minta("POST", "/api/v1/tenant", {"nama": "Status", "id": "status-a"}, admin="admin-uji")
        cek("tenant dibuat", kode == 201, kode)
        tulis, baca = t.get("kunciTulis"), t.get("kunciBaca")
        kode, _ = minta("POST", "/api/v1/tenant/status-a/menu-publik", PUBLIK, kunci=tulis)
        cek("menu terbit", kode == 200, kode)

        with sync_playwright() as p:
            b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
            c = b.new_context(viewport={"width": 390, "height": 844})
            pg = c.new_page()
            galat = []
            pg.on("console", lambda m: galat.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
            pg.on("pageerror", lambda e: galat.append(str(e)))
            pg.add_init_script(
                "localStorage.setItem('wgd-menu-server', '%s');"
                "localStorage.setItem('wgd-menu-tenant', 'status-a');" % BASE
            )

            pg.goto(B + "app/menu.html?w=status-uji", wait_until="load")
            pg.wait_for_selector("#isiMenu .item", timeout=8000)
            cek("menu dari server tampil", pg.locator("#isiMenu .item").count() == 2)

            pg.locator("#isiMenu .item [data-tambah]").first.click()
            pg.wait_for_timeout(150)
            pg.click("#kbBayar")
            pg.wait_for_timeout(200)
            pg.fill("#namaPelanggan", "Rina Status")
            pg.click("#btnPesan")
            pg.wait_for_timeout(700)

            cek("pesanan terkirim ke server", "Pesanan terkirim" in pg.inner_text("#tabBayar"))
            saya = pg.evaluate("() => JSON.parse(localStorage.getItem('wgd-pesanan-saya-v1')||'{}')['status-uji']||[]")
            cek("pesanan lokal punya token", bool(saya and saya[0].get("token")), saya[:1])
            entri = saya[0]

            kode, d = minta("GET", "/api/v1/tenant/status-a/pesanan?w=status-uji", kunci=baca)
            cek("pemilik melihat pesanan", kode == 200 and d.get("jumlah", 0) == 1, d.get("jumlah"))
            cek("token tidak bocor ke pemilik", "token" not in (d.get("pesanan") or [{}])[0])

            kode, _ = minta("POST", "/api/v1/tenant/status-a/pesanan-ubah",
                            {"id": entri["id"], "warungId": "status-uji", "status": "lunas"}, kunci=baca)
            cek("pemilik menandai lunas", kode == 200, kode)

            pg.click("[data-cekstatus]")
            pg.wait_for_timeout(700)
            cek("pelanggan melihat status lunas", "Lunas" in pg.inner_text("#kartuStatus"), pg.inner_text("#kartuStatus")[:90])
            cek("tanpa galat konsol", not galat, galat[:1])
            pg.set_viewport_size({"width": 320, "height": 844})
            pg.wait_for_timeout(150)
            geser_menu = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            cek("menu status 320px: tanpa geser samping", geser_menu <= 0, geser_menu)

            # ── Tautan status bisa dibuka tanpa data perangkat ──
            tautan = pg.locator("a[href*='status.html']").first.get_attribute("href")
            cek("tautan status dibuat", bool(tautan and "#id=" in tautan and "token=" in tautan), (tautan or "")[:80])
            cek("token ada di hash, bukan query", "token=" not in tautan.split("#")[0], tautan[:60])

            c2 = b.new_context(viewport={"width": 390, "height": 844})
            pg2 = c2.new_page()
            pg2.goto(tautan, wait_until="load")
            pg2.wait_for_selector("#statusBadge", timeout=8000)
            cek("tautan status terbuka di perangkat lain", "Lunas" in pg2.inner_text("#statusBadge"), pg2.inner_text("#statusBadge"))
            cek("tautan status menampilkan total", "15.000" in pg2.inner_text("#statusTotal"), pg2.inner_text("#statusTotal"))
            c2.close()

            c3 = b.new_context(viewport={"width": 390, "height": 844})
            pg3 = c3.new_page()
            pg3.goto(tautan.replace(entri["token"], "token-palsu"), wait_until="load")
            pg3.wait_for_timeout(600)
            cek("tautan token salah ditolak", "tidak ditemukan" in pg3.inner_text("body").lower(), pg3.inner_text("body")[:80])
            c3.close()

            # ── Emulasi HP: sentuh, target sentuh, tanpa geser ──
            for nama in ("iPhone 13", "Pixel 5"):
                dev = p.devices.get(nama)
                cek(f"{nama}: profil tersedia", bool(dev))
                if not dev:
                    continue
                c4 = b.new_context(**dev)
                pg4 = c4.new_page()
                pg4.add_init_script(
                    "localStorage.setItem('wgd-menu-server', '%s');"
                    "localStorage.setItem('wgd-menu-tenant', 'status-a');" % BASE
                )
                pg4.goto(B + "app/menu.html?w=status-uji", wait_until="load")
                pg4.wait_for_selector("#isiMenu .item", timeout=8000)
                pg4.locator("#isiMenu .item [data-tambah]").first.tap()
                pg4.wait_for_timeout(150)
                pg4.locator("#kbBayar").tap()
                pg4.wait_for_timeout(200)
                pg4.fill("#namaPelanggan", "HP " + nama)
                pg4.locator("#btnPesan").tap()
                pg4.wait_for_timeout(700)
                cek(f"{nama}: kartu status tampil", pg4.locator("#kartuStatus").count() == 1)
                cek(f"{nama}: tombol bagikan ada", pg4.locator("[data-tautan]").count() == 1)
                tinggi = pg4.locator("[data-tautan]").first.bounding_box()["height"]
                cek(f"{nama}: target sentuh >= 40px", tinggi >= 40, tinggi)
                geser = pg4.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
                cek(f"{nama}: tanpa geser samping", geser <= 0, geser)
                c4.close()

            for lebar in (320, 390, 768):
                pg.set_viewport_size({"width": lebar, "height": 844})
                pg.wait_for_timeout(120)
                geser = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
                cek(f"status {lebar}px: tanpa geser samping", geser <= 0, geser)

            c.close()
            b.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()

    print(f"\n{lulus} lulus, {gagal} gagal")
    return 1 if gagal else 0


if __name__ == "__main__":
    sys.exit(main())
