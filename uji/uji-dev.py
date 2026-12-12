#!/usr/bin/env python3
"""Uji Developer Center: ringkasan aman, tanpa rahasia, tanpa galat."""
import json, sys, os, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright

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


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, accept_downloads=True)
    pg = c.new_page()
    galat = []
    pg.on("pageerror", lambda e: galat.append("pageerror: " + str(e)))
    pg.on("console", lambda m: galat.append("console: " + m.text) if m.type == "error" else None)
    pg.goto(B + "dev/", wait_until="load")
    pg.wait_for_timeout(700)

    pg.evaluate("""() => {
      localStorage.setItem('wgd-pemilik-v1', JSON.stringify({
        meta:{versi:4}, warung:{id:'w1',nama:'Warung Dev',menu:[{id:'m1',nama:'Nasi',harga:15000}]},
        catatan:[{tgl:'2026-12-10',omzet:100000}], stokLog:[], pemasok:[{id:'p1',nama:'Toko'}],
        pembelian:[], pelanggan:[{id:'pl1',nama:'Bu Rina',wa:'08123'}], utang:[],
        audit:[{aksi:'Tambah pelanggan',detail:'Bu Rina',waktu:new Date().toISOString()}]
      }));
      localStorage.setItem('wgd-admin-v1', JSON.stringify({mitra:{w1:{warung:{nama:'Warung Dev'}}}, audit:[{aksi:'Impor laporan'}]}));
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(800)

    teks = pg.inner_text("#view") if pg.query_selector("#view") else pg.inner_text("body")
    cek("dev: judul", "Developer Center" in teks)
    cek("dev: nama warung", "Warung Dev" in teks)
    cek("dev: hitungan menu", "1" in pg.inner_text("#ringkasan"))
    cek("dev: audit tampil", "Tambah pelanggan" in pg.inner_text("#ringkasan"))
    cek("dev: status fitur", "Multi-tenant API" in pg.inner_text("#fitur"))
    cek("dev: noindex", pg.locator('meta[name="robots"]').get_attribute("content") == "noindex, nofollow")

    with pg.expect_download() as info:
        pg.click("#ekspor")
    unduhan = info.value
    path = unduhan.path()
    isi = json.loads(open(path, encoding="utf-8").read())
    teks_json = json.dumps(isi)
    cek("ekspor: berkas JSON", unduhan.suggested_filename.endswith(".json"))
    cek("ekspor: tanpa nama pelanggan", "Bu Rina" not in teks_json)
    cek("ekspor: tanpa nomor WA", "08123" not in teks_json)
    cek("ekspor: tanpa kunci/sandi", "kunci" not in teks_json.lower() and "sandi" not in teks_json.lower())
    cek("ekspor: ada versi data", isi.get("versiData") == 4)
    cek("ekspor: ada hitungan pelanggan", isi["pemilik"]["pelanggan"] == 1)

    cek("tanpa galat JS", not galat, galat[:3])
    cek("tanpa geser samping", pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
    b.close()

print("=" * 64)
print(f"HASIL DEV: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
