#!/usr/bin/env python3
"""Uji pelanggan tetap dan poin loyalitas dari penjualan kasir."""
import sys, os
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
    return pg.evaluate("()=>JSON.parse(localStorage.getItem('wgd-pemilik-v1')||'{}')")


SEED = """() => {
  localStorage.setItem('wgd-pemilik-v1', JSON.stringify({
    meta: { versi: 4, dibuat: new Date().toISOString() },
    warung: { id:'w1', nama:'Warung Pelanggan', menu:[
      { id:'mn1', nama:'Nasi Goreng', harga:15000, kategori:'Makanan', stok:20, stokMin:3 }
    ] },
    catatan: [], stokLog: [], utang: [], pemasok: [], pembelian: [], pelanggan: [], audit: []
  }));
}"""


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = c.new_page()
    galat = []
    pg.on("pageerror", lambda e: galat.append("pageerror: " + str(e)))
    pg.on("console", lambda m: galat.append("console: " + m.text) if m.type == "error" else None)

    pg.goto(B + "pemilik/", wait_until="load")
    pg.wait_for_timeout(900)
    bantu.masuk_cepat(pg, "pemilik")
    pg.wait_for_timeout(1100)
    pg.evaluate(SEED)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)

    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(800)
    cek("warung: kartu pelanggan", "Pelanggan & loyalitas" in pg.inner_text("#view"))
    pg.click("#tambahPelanggan")
    pg.wait_for_timeout(300)
    pg.fill("#plNama", "Bu Rina")
    pg.fill("#plWa", "081234567890")
    pg.click("#simpanPelanggan")
    pg.wait_for_timeout(800)
    d = db(pg)
    cek("pelanggan: tersimpan", len(d.get("pelanggan", [])) == 1, d.get("pelanggan"))
    cek("pelanggan: poin awal 0", d["pelanggan"][0].get("poin") == 0)
    cek("audit: tambah pelanggan", any(x.get("aksi") == "Tambah pelanggan" for x in d.get("audit", [])))

    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(800)
    pg.locator("[data-kasir-menu]").first.click()
    pg.wait_for_timeout(300)
    cek("kasir: pilihan pelanggan ada", pg.locator("#kasirPelanggan option").count() == 2)
    pg.select_option("#kasirPelanggan", db(pg)["pelanggan"][0]["id"])
    pg.fill("#kasirBayar", "15.000")
    pg.wait_for_timeout(200)
    pg.click("#kasirSimpan")
    pg.wait_for_timeout(1100)
    d = db(pg)
    pl = d["pelanggan"][0]
    cek("kasir: kunjungan bertambah", pl.get("kunjungan") == 1, pl.get("kunjungan"))
    cek("kasir: belanja bertambah", pl.get("belanja") == 15000, pl.get("belanja"))
    cek("kasir: poin 1 per 10rb", pl.get("poin") == 1, pl.get("poin"))
    sale = d["catatan"][0]["penjualan"][0]
    cek("kasir: nama pelanggan di struk", sale.get("pelangganNama") == "Bu Rina", sale.get("pelangganNama"))
    if pg.query_selector("#modal [data-tutup]"):
        pg.click("#modal [data-tutup]")
        pg.wait_for_timeout(300)

    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(800)
    teks = pg.inner_text("#view")
    cek("warung: nama pelanggan tampil", "Bu Rina" in teks)
    cek("warung: poin tampil", "1 poin" in teks)
    cek("warung: tanpa NaN/undefined", "NaN" not in teks and "undefined" not in teks)

    pg.click("[data-ubah-pelanggan]")
    pg.wait_for_timeout(300)
    pg.fill("#plNama", "Bu Rina Sari")
    pg.click("#simpanPelanggan")
    pg.wait_for_timeout(700)
    cek("pelanggan: bisa diubah", db(pg)["pelanggan"][0]["nama"] == "Bu Rina Sari")

    pg.click("[data-hapus-pelanggan]")
    pg.wait_for_timeout(300)
    pg.click("[data-ya]")
    pg.wait_for_timeout(700)
    cek("pelanggan: terhapus", len(db(pg).get("pelanggan", [])) == 0)
    cek("audit: hapus pelanggan", any(x.get("aksi") == "Hapus pelanggan" for x in db(pg).get("audit", [])))

    cek("tanpa galat JS", not galat, galat[:3])
    cek("tanpa geser samping", pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
    b.close()

print("=" * 64)
print(f"HASIL PELANGGAN: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
