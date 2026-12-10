#!/usr/bin/env python3
"""Uji pemasok, pembelian, saran restock, dan migrasi data v3 → v4."""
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


SEED_V3 = """() => {
  const d = {
    meta: { versi: 3, dibuat: '2026-12-01T00:00:00.000Z' },
    warung: { id:'w1', nama:'Warung Uji', menu:[
      { id:'mn1', nama:'Nasi Goreng', harga:15000, kategori:'Makanan', stok:10, stokMin:3, hargaBeli:8000 },
      { id:'mn2', nama:'Es Teh', harga:5000, kategori:'Minuman', stok:2, stokMin:5, hargaBeli:1500 }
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
    pg.evaluate(SEED_V3)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)

    d = db(pg)
    cek("migrasi: versi jadi 4", d.get("meta", {}).get("versi") == 4, d.get("meta", {}).get("versi"))
    cek("migrasi: pemasok array", isinstance(d.get("pemasok"), list))
    cek("migrasi: pembelian array", isinstance(d.get("pembelian"), list))

    pg.click('[data-tab="menu"]')
    pg.wait_for_timeout(900)
    teks = pg.inner_text("#view")
    cek("menu: kartu pemasok", "Pemasok" in teks)
    cek("menu: kartu pembelian", "Pembelian terakhir" in teks)
    cek("menu: kartu restock", "Perlu restock" in teks)
    cek("menu: saran restock Es Teh", "Es Teh" in teks)

    # Tambah pemasok
    pg.click("#tambahPemasok")
    pg.wait_for_timeout(300)
    pg.fill("#psNama", "Toko Sembako Jaya")
    pg.fill("#psWa", "081234567890")
    pg.fill("#psAlamat", "Pasar Pagi")
    pg.click("#simpanPemasok")
    pg.wait_for_timeout(800)
    d = db(pg)
    cek("pemasok: tersimpan", len(d.get("pemasok", [])) == 1, d.get("pemasok"))
    cek("pemasok: nama benar", d["pemasok"][0]["nama"] == "Toko Sembako Jaya")
    cek("pemasok: WA benar", d["pemasok"][0]["wa"] == "081234567890")

    # Ubah pemasok
    pg.click("[data-ubah-pemasok]")
    pg.wait_for_timeout(300)
    pg.fill("#psNama", "Toko Sembako Jaya Makmur")
    pg.click("#simpanPemasok")
    pg.wait_for_timeout(700)
    cek("pemasok: bisa diubah", db(pg)["pemasok"][0]["nama"] == "Toko Sembako Jaya Makmur")

    # Catat pembelian
    pg.click("#catatPembelian")
    pg.wait_for_timeout(300)
    pg.select_option("#beliMenu", "mn1")
    pg.fill("#beliJumlah", "5")
    pg.fill("#beliHarga", "9.000")
    pg.select_option("#beliPemasok", db(pg)["pemasok"][0]["id"])
    pg.fill("#beliKet", "Belanja pagi")
    pg.click("#simpanPembelian")
    pg.wait_for_timeout(900)
    d = db(pg)
    m1 = next(x for x in d["warung"]["menu"] if x["id"] == "mn1")
    cek("pembelian: stok bertambah 10→15", m1.get("stok") == 15, m1.get("stok"))
    cek("pembelian: harga beli terbaru", m1.get("hargaBeli") == 9000, m1.get("hargaBeli"))
    cek("pembelian: riwayat tersimpan", len(d.get("pembelian", [])) == 1)
    pb = d["pembelian"][0]
    cek("pembelian: total benar", pb.get("total") == 45000, pb.get("total"))
    cek("pembelian: pemasok tersimpan", pb.get("pemasokNama") == "Toko Sembako Jaya Makmur")
    cek("pembelian: log stok masuk", any(x.get("jenis") == "masuk" and x.get("menuId") == "mn1" for x in d.get("stokLog", [])))

    # Restock tinggal Es Teh
    pg.wait_for_timeout(400)
    teks = pg.inner_text("#view")
    cek("restock: Es Teh masih menipis", "Es Teh" in teks)
    pg.locator("[data-restock]").first.click()
    pg.wait_for_timeout(400)
    cek("restock: modal terbuka", pg.locator("#simpanPembelian").count() == 1)
    cek("restock: barang terpilih", pg.input_value("#beliMenu") == "mn2", pg.input_value("#beliMenu"))
    pg.fill("#beliJumlah", "10")
    pg.click("#simpanPembelian")
    pg.wait_for_timeout(900)
    d = db(pg)
    m2 = next(x for x in d["warung"]["menu"] if x["id"] == "mn2")
    cek("restock: stok Es Teh 2→12", m2.get("stok") == 12, m2.get("stok"))

    # Hapus pemasok, riwayat tetap
    pg.wait_for_timeout(500)
    pg.locator("[data-hapus-pemasok]").first.click()
    pg.wait_for_timeout(300)
    pg.click("[data-ya]")
    pg.wait_for_timeout(700)
    d = db(pg)
    cek("pemasok: terhapus", len(d.get("pemasok", [])) == 0)
    cek("pemasok: riwayat pembelian tetap", len(d.get("pembelian", [])) == 2)

    cek("tanpa galat JS", not galat, galat[:3])
    cek("tanpa geser samping", pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
    b.close()

print("=" * 64)
print(f"HASIL PEMASOK: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
