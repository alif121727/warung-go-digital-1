#!/usr/bin/env python3
"""Uji kategori pengeluaran: simpan, rincian bulanan, dan ketahanan data kosong."""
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
  const d = {
    meta: { versi: 3, dibuat: new Date().toISOString() },
    warung: { id:'w1', nama:'Warung Uji', menu:[
      { id:'mn1', nama:'Nasi Goreng', harga:15000, kategori:'Makanan', stok:10, stokMin:3 }
    ] },
    catatan: [], stokLog: [], utang: []
  };
  localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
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

    # ── fungsi murni ───────────────────────────────────────
    hasil = pg.evaluate("""() => {
      const bulan = Inti.hariIni().slice(0,7);
      return Data.pengeluaranPerKategori([
        { tgl: bulan+'-01', pengeluaran: 30000, kategoriPengeluaran: 'Belanja bahan' },
        { tgl: bulan+'-02', pengeluaran: 10000, kategoriPengeluaran: 'Operasional' },
        { tgl: bulan+'-03', pengeluaran: 20000, kategoriPengeluaran: 'Belanja bahan' },
        { tgl: bulan+'-04', pengeluaran: 5000 }
      ], bulan);
    }""")
    cek("kategori: dijumlahkan per jenis", hasil[0]["kategori"] == "Belanja bahan" and hasil[0]["jumlah"] == 50000, hasil)
    cek("kategori: urut terbesar", [x["jumlah"] for x in hasil] == [50000, 10000, 5000])
    cek("kategori: tanpa kategori jadi Lainnya", any(x["kategori"] == "Lainnya" for x in hasil))
    cek("kategori: periode lain diabaikan", pg.evaluate("""() => Data.pengeluaranPerKategori([
      { tgl:'2020-01-01', pengeluaran: 99999, kategoriPengeluaran:'Sewa' }
    ], Inti.hariIni().slice(0,7)).length""") == 0)

    # ── simpan lewat formulir manual ───────────────────────
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(800)
    cek("form: pilihan kategori ada", pg.locator("#kategoriPengeluaran option").count() == 5)
    pg.fill("#omzet", "100.000")
    pg.fill("#pengeluaran", "30.000")
    pg.select_option("#kategoriPengeluaran", "Belanja bahan")
    pg.fill("#trx", "4")
    pg.click("#simpan")
    pg.wait_for_timeout(1100)
    d = db(pg)
    c = d.get("catatan", [{}])[0]
    cek("simpan: kategori tersimpan", c.get("kategoriPengeluaran") == "Belanja bahan", c.get("kategoriPengeluaran"))
    cek("simpan: pengeluaran tetap", c.get("pengeluaran") == 30000)

    # ── rincian di Riwayat ─────────────────────────────────
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(900)
    teks = pg.inner_text("#view")
    cek("riwayat: kartu pengeluaran", "Pengeluaran bulan ini" in teks)
    cek("riwayat: kategori tampil", "Belanja bahan" in teks)
    cek("riwayat: jumlah kategori", "Rp 30.000" in teks)
    cek("riwayat: batang kategori", pg.locator(".kat-bar i").count() >= 1)
    cek("riwayat: tanpa NaN/undefined", "NaN" not in teks and "undefined" not in teks)

    # ── kasir mempertahankan kategori ──────────────────────
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(800)
    cek("kasir: kategori lama terpilih", pg.input_value("#kategoriPengeluaran") == "Belanja bahan")
    pg.locator("[data-kasir-menu]").first.click()
    pg.wait_for_timeout(300)
    pg.fill("#kasirBayar", "15.000")
    pg.wait_for_timeout(200)
    pg.click("#kasirSimpan")
    pg.wait_for_timeout(1100)
    c = db(pg).get("catatan", [{}])[0]
    cek("kasir: kategori tidak hilang", c.get("kategoriPengeluaran") == "Belanja bahan", c.get("kategoriPengeluaran"))
    cek("kasir: omzet bertambah", c.get("omzet") == 115000, c.get("omzet"))
    if pg.query_selector("#modal [data-tutup]"):
        pg.click("#modal [data-tutup]")
        pg.wait_for_timeout(300)

    # ── data kosong tidak meledak ──────────────────────────
    pg.evaluate("""() => {
      const d = JSON.parse(localStorage.getItem('wgd-pemilik-v1'));
      d.catatan = []; localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1100)
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(800)
    teks = pg.inner_text("#view")
    cek("kosong: tanpa NaN", "NaN" not in teks)
    cek("kosong: tanpa undefined", "undefined" not in teks)

    cek("tanpa galat JS", not galat, galat[:3])
    cek("tanpa geser samping", pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
    b.close()

print("=" * 64)
print(f"HASIL KATEGORI: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
