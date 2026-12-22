"""Uji tautan QR menu: server/tenant ikut di tautan dan disimpan pelanggan.

Yang dibuktikan:
  1. Saat penerbitan memakai server sinkron, QR menu membawa `server` dan
     `tenant`, sehingga HP pelanggan tidak perlu diatur manual.
  2. Halaman menu menyimpan kedua nilai itu dari query SEBELUM memuat menu.
  3. Alamat server yang tidak sah (mis. `javascript:`) tidak disimpan.
"""
import sys
from urllib.parse import quote
from playwright.sync_api import sync_playwright

BASE = "http://localhost:12000/warung-go-digital/"
APP = BASE + "app/"
SERVER = "https://sinkron.contoh.id"
hasil = []


def cek(nama, ok, ket=""):
    hasil.append((nama, bool(ok), ket))
    print(("  OK  " if ok else " GAGAL") + f"  {nama}" + (f"   [{ket}]" if ket and not ok else ""))


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])

    # ── 1. QR membawa server/tenant ─────────────────────────
    ctx = b.new_context(viewport={"width": 1440, "height": 950})
    pg = ctx.new_page()
    galat = []
    pg.on("pageerror", lambda e: galat.append(str(e)))
    pg.goto(APP, wait_until="load")
    pg.wait_for_timeout(1200)
    pg.evaluate("()=>Store.muatContoh()")
    pg.wait_for_timeout(300)
    pg.evaluate(
        "([s,t])=>Terbit.simpan({metode:'server',server:s,tenant:t,kunciServer:'uji'})",
        [SERVER, "warung-bu-sari"],
    )
    # Uji berjalan lokal; jangan biarkan QR menunjuk GitHub Pages.
    pg.evaluate(
        "()=>{document.querySelector('meta[name=wgd-situs-publik]').content="
        "'http://localhost:12000/warung-go-digital/'}"
    )
    pg.evaluate("location.hash='#/warung'")
    pg.wait_for_timeout(700)
    pg.click("[data-qr]")
    pg.wait_for_timeout(700)
    url = pg.input_value("#urlMenu")
    cek("QR memuat alamat server", "server=https%3A%2F%2Fsinkron.contoh.id" in url, url)
    cek("QR memuat ID tenant", "tenant=warung-bu-sari" in url, url)
    cek("QR tetap memuat ID warung", "w=wr-001" in url, url)
    cek("tanpa galat saat membuat QR", not galat, galat[:1])
    ctx.close()

    # ── 2. Halaman menu menyimpan server/tenant dari query ──
    ctx2 = b.new_context(**p.devices["iPhone 13"])
    pg2 = ctx2.new_page()
    galat2 = []
    pg2.on("pageerror", lambda e: galat2.append(str(e)))
    lokal = ("http://localhost:12000/warung-go-digital/app/menu.html?w=wr-001"
             "&server=" + quote("http://127.0.0.1:12001", safe="") + "&tenant=warung-bu-sari")
    pg2.goto(lokal, wait_until="load")
    pg2.wait_for_selector("#isiMenu .item", timeout=15000)
    cek(
        "server dari query tersimpan",
        pg2.evaluate("()=>localStorage.getItem('wgd-menu-server')") == "http://127.0.0.1:12001",
    )
    cek(
        "tenant dari query tersimpan",
        pg2.evaluate("()=>localStorage.getItem('wgd-menu-tenant')") == "warung-bu-sari",
    )
    cek("menu statis tetap tampil", pg2.locator("#isiMenu .item").count() >= 4)
    cek("tanpa galat di halaman menu", not galat2, galat2[:1])
    ctx2.close()

    # ── 3. Alamat server tidak sah diabaikan ────────────────
    ctx3 = b.new_context(**p.devices["iPhone 13"])
    pg3 = ctx3.new_page()
    pg3.goto(BASE + "app/menu.html?w=wr-001&server=javascript:alert(1)&tenant=x", wait_until="load")
    pg3.wait_for_timeout(1000)
    cek(
        "server javascript: tidak disimpan",
        pg3.evaluate("()=>localStorage.getItem('wgd-menu-server')") is None,
    )
    ctx3.close()
    b.close()

print("\n" + "=" * 58)
lulus = sum(1 for _, ok, _ in hasil if ok)
print(f"HASIL TAUTAN SERVER: {lulus} lulus, {len(hasil) - lulus} gagal, dari {len(hasil)} uji")
sys.exit(0 if lulus == len(hasil) else 1)
