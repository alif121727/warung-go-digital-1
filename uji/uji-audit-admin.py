#!/usr/bin/env python3
"""Uji log audit panel pengelola: impor laporan dan hapus mitra."""
import sys, os, json, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from importlib import import_module
from playwright.sync_api import sync_playwright

bantu = import_module("bantu-masuk")
B = "http://localhost:12000/warung-go-digital/"
lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<52} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<52} {bukti}")


def db(pg):
    return pg.evaluate("()=>JSON.parse(localStorage.getItem('wgd-admin-v1')||'{}')")


def aksi(pg):
    return [x.get("aksi") for x in db(pg).get("audit", [])]


laporan = {
    "wgd": 1, "jenis": "laporan-harian", "dibuat": "2026-12-10T08:00:00.000Z",
    "warung": {"id": "wr-audit", "nama": "Warung Audit", "pemilik": "Bu Audit", "wa": "6281234567890", "alamat": "Sleman"},
    "catatan": [{"id": "c1", "tgl": "2026-12-10", "omzet": 125000, "pengeluaran": 25000,
                 "jumlahTransaksi": 9, "item": [], "catatan": "uji"}],
}
fd, path = tempfile.mkstemp(suffix=".json")
with os.fdopen(fd, "w") as f:
    json.dump(laporan, f)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = c.new_page()
    galat = []
    pg.on("pageerror", lambda e: galat.append("pageerror: " + str(e)))
    pg.on("console", lambda m: galat.append("console: " + m.text) if m.type == "error" else None)

    pg.goto(B + "admin/", wait_until="load")
    pg.wait_for_timeout(900)
    bantu.masuk_cepat(pg, "pengelola")
    pg.wait_for_timeout(1200)

    cek("awal: audit kosong", db(pg).get("audit") in (None, []))
    pg.set_input_files("#fileImpor", path)
    pg.wait_for_timeout(1600)
    cek("impor: mitra masuk", len(db(pg).get("mitra", {})) == 1)
    cek("audit: impor tercatat", "Impor laporan" in aksi(pg), aksi(pg)[:3])
    cek("audit: pelaku pengelola", db(pg)["audit"][0].get("oleh") == "uji-admin", db(pg)["audit"][0].get("oleh"))

    teks = pg.inner_text("#view")
    cek("ringkasan: kartu log", "Log aktivitas pengelola" in teks)
    cek("ringkasan: aksi tampil", "Impor laporan" in teks)

    pg.click('[data-tab="mitra"]')
    pg.wait_for_timeout(800)
    pg.locator("[data-mitra]").first.click()
    pg.wait_for_timeout(500)
    cek("mitra: tombol hapus ada", pg.locator("#hapusMitra").count() == 1)
    pg.click("#hapusMitra")
    pg.wait_for_timeout(300)
    pg.click("[data-ya]")
    pg.wait_for_timeout(900)
    cek("hapus: mitra hilang", len(db(pg).get("mitra", {})) == 0)
    cek("audit: hapus mitra tercatat", "Hapus mitra" in aksi(pg), aksi(pg)[:3])

    cek("tanpa galat JS", not galat, galat[:3])
    cek("tanpa geser samping", pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
    b.close()

os.unlink(path)
print("=" * 64)
print(f"HASIL AUDIT ADMIN: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
