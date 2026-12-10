#!/usr/bin/env python3
"""Uji kasir cepat: keranjang, diskon, tunai/kembalian, QRIS, stok, struk."""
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
  const hari = new Date().toISOString().slice(0,10);
  const d = {
    meta: { versi: 3, dibuat: new Date().toISOString() },
    warung: { id: 'w1', nama: 'Warung Uji', alamat: 'Jl. Uji 1',
      menu: [
        { id:'mn1', nama:'Nasi Goreng', harga:15000, kategori:'Makanan', stok:10, stokMin:3, hargaBeli:9000, satuan:'porsi' },
        { id:'mn2', nama:'Es Teh', harga:5000, kategori:'Minuman', stok:20, stokMin:5, hargaBeli:1500, satuan:'gelas' }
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
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(800)

    teks = pg.inner_text("#view")
    cek("kasir: kartu tampil", "Kasir cepat" in teks)
    cek("kasir: dua menu tampil", pg.locator("[data-kasir-menu]").count() == 2)

    # ── tunai, diskon, kembalian ───────────────────────────
    pg.locator("[data-kasir-menu]").first.click()
    pg.wait_for_timeout(350)
    cek("kasir: item masuk keranjang", "Nasi Goreng" in pg.inner_text("#kasirCart"))
    cek("kasir: total awal 15.000", "Rp 15.000" in pg.inner_text("#kasirTotal"))
    pg.locator("[data-tambah-kasir]").first.click()
    pg.wait_for_timeout(300)
    cek("kasir: jumlah menjadi 2", "2" in pg.inner_text(".kasir-qty"))
    pg.fill("#kasirDiskon", "5.000")
    pg.wait_for_timeout(250)
    cek("kasir: diskon mengurangi total", pg.inner_text("#kasirTotal") == "Rp 25.000")
    pg.fill("#kasirBayar", "20.000")
    pg.wait_for_timeout(250)
    cek("kasir: uang kurang menonaktifkan simpan", pg.eval_on_selector("#kasirSimpan", "e=>e.disabled"))
    cek("kasir: pesan uang kurang", "kurang" in pg.inner_text("#kasirHint").lower())
    pg.fill("#kasirBayar", "30.000")
    pg.wait_for_timeout(250)
    cek("kasir: kembalian 5.000", pg.inner_text("#kasirKembali") == "Rp 5.000")
    cek("kasir: simpan aktif", not pg.eval_on_selector("#kasirSimpan", "e=>e.disabled"))
    pg.click("#kasirSimpan")
    pg.wait_for_timeout(1200)

    d = db(pg)
    c = d.get("catatan", [{}])[0]
    cek("jual: omzet tersimpan", c.get("omzet") == 25000, c.get("omzet"))
    cek("jual: transaksi bertambah", c.get("jumlahTransaksi") == 1, c.get("jumlahTransaksi"))
    cek("jual: item terjual 2", (c.get("item") or [{}])[0].get("jumlah") == 2)
    cek("jual: penjualan tercatat", len(c.get("penjualan", [])) == 1)
    cek("jual: stok berkurang 10→8", (d.get("warung", {}).get("menu") or [{}])[0].get("stok") == 8)
    cek("struk: modal tampil", "Struk penjualan" in pg.inner_text("#modal"))
    cek("struk: total & kembalian", "Rp 25.000" in pg.inner_text("#modal") and "Rp 5.000" in pg.inner_text("#modal"))
    pg.click("#modal [data-tutup]")
    pg.wait_for_timeout(400)

    # ── QRIS tanpa uang tunai ──────────────────────────────
    pg.locator("[data-kasir-menu]").first.click()
    pg.wait_for_timeout(300)
    pg.select_option("#kasirMetode", "QRIS")
    pg.wait_for_timeout(350)
    cek("qris: input tunai disembunyikan", pg.query_selector("#kasirBayar") is None)
    cek("qris: simpan aktif", not pg.eval_on_selector("#kasirSimpan", "e=>e.disabled"))
    pg.click("#kasirSimpan")
    pg.wait_for_timeout(1200)
    d = db(pg)
    c = d.get("catatan", [{}])[0]
    cek("qris: omzet bertambah", c.get("omzet") == 40000, c.get("omzet"))
    cek("qris: transaksi menjadi 2", c.get("jumlahTransaksi") == 2)
    cek("qris: metode tersimpan", (c.get("penjualan") or [{}])[-1].get("metode") == "QRIS")
    cek("qris: stok 8→7", (d.get("warung", {}).get("menu") or [{}])[0].get("stok") == 7)
    pg.click("#modal [data-tutup]")
    pg.wait_for_timeout(400)

    # ── formulir manual tetap ada ──────────────────────────
    cek("manual: omzet terisi dari catatan", pg.input_value("#omzet") == "40.000", pg.input_value("#omzet"))
    cek("manual: tombol simpan ada", pg.query_selector("#simpan") is not None)

    # ── stok habis: tombol mati & tidak bisa menambah ──────
    pg.evaluate("""() => {
      const d = JSON.parse(localStorage.getItem('wgd-pemilik-v1'));
      d.warung.menu[0].stok = 1; d.catatan = []; d.stokLog = [];
      localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(800)
    pg.locator("[data-kasir-menu]").first.click()
    pg.wait_for_timeout(300)
    cek("stok 1: tambah dinonaktifkan", pg.eval_on_selector("[data-tambah-kasir]", "e=>e.disabled"))
    pg.fill("#kasirBayar", "15.000")
    pg.wait_for_timeout(250)
    pg.click("#kasirSimpan")
    pg.wait_for_timeout(1200)
    d = db(pg)
    cek("stok 1: terjual habis", (d.get("warung", {}).get("menu") or [{}])[0].get("stok") == 0)
    cek("stok 0: tombol menu mati", pg.locator("[data-kasir-menu]").first.is_disabled())

    cek("tanpa galat JS", not galat, galat[:3])
    cek("tanpa geser samping", pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
    b.close()

print("=" * 64)
print(f"HASIL POS: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
