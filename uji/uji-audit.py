#!/usr/bin/env python3
"""Uji log audit lokal untuk perubahan penting di aplikasi Pemilik."""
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


def aksi(pg):
    return [x.get("aksi") for x in db(pg).get("audit", [])]


SEED = """() => {
  localStorage.setItem('wgd-pemilik-v1', JSON.stringify({
    meta: { versi: 4, dibuat: new Date().toISOString() },
    warung: { id:'w1', nama:'Warung Audit', menu:[
      { id:'mn1', nama:'Nasi Goreng', harga:15000, kategori:'Makanan', stok:10, stokMin:3, hargaBeli:8000 }
    ] },
    catatan: [], stokLog: [], utang: [], pemasok: [], pembelian: [], audit: []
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

    cek("awal: audit kosong", db(pg).get("audit") == [])

    # Simpan catatan manual
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(700)
    pg.fill("#omzet", "100.000")
    pg.fill("#trx", "4")
    pg.click("#simpan")
    pg.wait_for_timeout(1000)
    a = aksi(pg)
    cek("audit: simpan catatan", "Simpan catatan" in a, a[:3])
    cek("audit: pelaku terisi", bool(db(pg)["audit"][0].get("oleh")), db(pg)["audit"][0].get("oleh"))

    # Hapus catatan
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(800)
    pg.locator("[data-hapus]").first.click()
    pg.wait_for_timeout(300)
    pg.click("[data-ya]")
    pg.wait_for_timeout(800)
    cek("audit: hapus catatan", "Hapus catatan" in aksi(pg))

    # Tambah pemasok
    pg.click('[data-tab="menu"]')
    pg.wait_for_timeout(800)
    pg.click("#tambahPemasok")
    pg.wait_for_timeout(300)
    pg.fill("#psNama", "Toko Audit")
    pg.click("#simpanPemasok")
    pg.wait_for_timeout(800)
    cek("audit: tambah pemasok", "Tambah pemasok" in aksi(pg))

    # Pembelian
    pg.click("#catatPembelian")
    pg.wait_for_timeout(300)
    pg.fill("#beliJumlah", "2")
    pg.fill("#beliHarga", "9.000")
    pg.click("#simpanPembelian")
    pg.wait_for_timeout(900)
    cek("audit: catat pembelian", "Catat pembelian" in aksi(pg))

    # Ubah stok
    pg.locator("[data-stok-menu]").first.click()
    pg.wait_for_timeout(300)
    pg.select_option("#stokJenis", "masuk")
    pg.fill("#stokJumlah", "3")
    pg.click("#simpanStok")
    pg.wait_for_timeout(800)
    cek("audit: ubah stok", "Ubah stok" in aksi(pg))

    # Log tampil di Warung
    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(900)
    teks = pg.inner_text("#view")
    cek("warung: kartu log", "Log aktivitas" in teks)
    cek("warung: aksi tampil", "Simpan catatan" in teks and "Catat pembelian" in teks)
    cek("warung: tanpa NaN/undefined", "NaN" not in teks and "undefined" not in teks)

    # Bertahan setelah muat ulang
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1100)
    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(800)
    cek("audit: bertahan setelah reload", "Catat pembelian" in pg.inner_text("#view"))

    cek("tanpa galat JS", not galat, galat[:3])
    cek("tanpa geser samping", pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
    b.close()

print("=" * 64)
print(f"HASIL AUDIT: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
