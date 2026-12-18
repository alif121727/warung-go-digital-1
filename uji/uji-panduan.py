#!/usr/bin/env python3
"""Uji panduan awal (onboarding) pemilik baru.

Mencakup empat langkah, kemajuan otomatis dari data, tombol yang membawa ke
tab yang tepat, sembunyikan/tampilkan lagi, dan hilang sendiri saat selesai.
"""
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
        print(f"LULUS  {nama:<56} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<56} {bukti}")


LENGKAP = """() => {
  const ini = Inti.hariIni();
  localStorage.setItem('wgd-pemilik-v1', JSON.stringify({
    meta: { versi: 4, dibuat: new Date().toISOString(), terkirim: new Date().toISOString() },
    warung: { id:'w1', nama:'Warung Uji', alamat:'Jl. Uji 1', menu:[
      { id:'mn1', nama:'Nasi Goreng', harga:15000, kategori:'Makanan', stok:null }
    ] },
    catatan: [{ id:'c1', tgl:ini, omzet:50000, pengeluaran:0, jumlahTransaksi:2, item:[] }],
    stokLog: [], utang: [], pemasok: [], pembelian: [], pelanggan: [], audit: [], outlets: []
  }));
}"""

SEBAGIAN = """() => {
  const ini = Inti.hariIni();
  localStorage.setItem('wgd-pemilik-v1', JSON.stringify({
    meta: { versi: 4, dibuat: new Date().toISOString() },
    warung: { id:'w1', nama:'Warung Uji', alamat:'Jl. Uji 1', menu:[
      { id:'mn1', nama:'Nasi Goreng', harga:15000, kategori:'Makanan', stok:null }
    ] },
    catatan: [{ id:'c1', tgl:ini, omzet:50000, pengeluaran:0, jumlahTransaksi:2, item:[] }],
    stokLog: [], utang: [], pemasok: [], pembelian: [], pelanggan: [], audit: [], outlets: []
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
    pg.wait_for_timeout(1200)

    # ── pemilik baru: belum ada data warung ────────────────
    cek("baru: diarahkan ke tab Warung", "Data Warung" in pg.inner_text("#judul"),
        pg.inner_text("#judul"))
    cek("baru: panduan tampil", pg.locator("#panduanAwal").count() == 1)
    teks = pg.inner_text("#panduanAwal")
    cek("baru: kemajuan 0/4", "0/4" in teks, teks.split("\n")[1] if "\n" in teks else teks)
    cek("baru: empat langkah disebut", all(x in teks for x in
        ["Lengkapi data warung", "Tambahkan menu", "Catat penjualan pertama", "Kirim laporan pertama"]))
    cek("baru: tombol aksi tersedia", pg.locator("[data-panduan]").count() == 4,
        pg.locator("[data-panduan]").count())

    # tombol panduan membawa ke tab yang benar
    pg.locator('[data-panduan="menu"]').first.click()
    pg.wait_for_timeout(700)
    cek("panduan: tombol menu pindah tab", "Daftar Menu" in pg.inner_text("#judul"),
        pg.inner_text("#judul"))
    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(700)

    # ── langkah 1 selesai setelah isi data ────────────────
    pg.fill("#nama", "Warung Bu Sari")
    pg.fill("#alamat", "Jl. Melati 12, Sleman")
    pg.click("#simpanWarung")
    pg.wait_for_timeout(900)
    teks = pg.inner_text("#panduanAwal")
    cek("isi data: kemajuan 1/4", "1/4" in teks, teks.split("\n")[1] if "\n" in teks else teks)
    cek("isi data: langkah pertama selesai", teks.count("Selesai") >= 1)
    cek("isi data: tombol langkah 1 hilang", pg.locator('[data-panduan="warung"]').count() == 0)

    # ── panduan juga tampil di tab Catat ──────────────────
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(800)
    cek("catat: panduan ikut tampil", pg.locator("#panduanAwal").count() == 1)

    # ── sembunyikan & tampilkan lagi ──────────────────────
    pg.click("#tutupPanduan")
    pg.wait_for_timeout(800)
    cek("sembunyikan: kartu hilang", pg.locator("#panduanAwal").count() == 0)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(700)
    cek("sembunyikan: tetap hilang setelah muat ulang", pg.locator("#panduanAwal").count() == 0)
    cek("sembunyikan: tersimpan di perangkat",
        pg.evaluate("() => JSON.parse(localStorage.getItem('wgd-pemilik-panduan-v1')||'{}').sembunyi") is True)

    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(700)
    cek("tampilkan lagi: tombol tersedia", pg.locator("#bukaPanduan").count() == 1)
    pg.click("#bukaPanduan")
    pg.wait_for_timeout(800)
    cek("tampilkan lagi: kartu kembali", pg.locator("#panduanAwal").count() == 1)

    # ── kemajuan dari data: 3/4 ───────────────────────────
    pg.evaluate(SEBAGIAN)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(700)
    teks = pg.inner_text("#panduanAwal")
    cek("sebagian: kemajuan 3/4", "3/4" in teks, teks.split("\n")[1] if "\n" in teks else teks)
    cek("sebagian: tinggal kirim laporan", pg.locator('[data-panduan="kirim"]').count() == 1)

    # ── semua selesai: panduan hilang sendiri ─────────────
    pg.evaluate(LENGKAP)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(700)
    cek("selesai: panduan hilang", pg.locator("#panduanAwal").count() == 0)
    cek("selesai: tidak menawarkan tampilkan lagi", pg.locator("#bukaPanduan").count() == 0)
    cek("selesai: data warung tetap tampil", "Data warung" in pg.inner_text("#view"))

    # ── data dihapus setelah selesai: panduan muncul lagi ──
    pg.evaluate("""() => {
      const d = JSON.parse(localStorage.getItem('wgd-pemilik-v1'));
      d.warung.menu = [];
      d.warung.alamat = '';
      d.catatan = [];
      d.meta.terkirim = null;
      localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(700)
    teks = pg.inner_text("#panduanAwal")
    cek("dihapus: panduan kembali 0/4", "0/4" in teks,
        teks.split("\n")[1] if "\n" in teks else teks)

    # ── klik tombol langkah tidak menaikkan progres ───────
    for aksi in ("menu", "catat", "kirim", "warung"):
        pg.locator(f'[data-panduan="{aksi}"]').first.click()
        pg.wait_for_timeout(450)
        pg.click('[data-tab="warung"]')
        pg.wait_for_timeout(550)
    teks = pg.inner_text("#panduanAwal")
    cek("progres palsu: tetap 0/4 setelah klik", "0/4" in teks,
        teks.split("\n")[1] if "\n" in teks else teks)

    # ── nama tanpa alamat belum dianggap lengkap ──────────
    pg.evaluate("""() => {
      const d = JSON.parse(localStorage.getItem('wgd-pemilik-v1'));
      d.warung.nama = 'Warung Tanpa Alamat';
      d.warung.alamat = '';
      localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(700)
    teks = pg.inner_text("#panduanAwal")
    cek("nama saja: langkah 1 belum selesai", "0/4" in teks)
    cek("nama saja: tombol isi data masih ada",
        pg.locator('[data-panduan="warung"]').count() == 1)

    # ── sembunyikan lalu hapus data: pemulihan tetap ada ──
    pg.click("#tutupPanduan")
    pg.wait_for_timeout(700)
    cek("tersembunyi: kartu hilang", pg.locator("#panduanAwal").count() == 0)
    cek("tersembunyi: kartu pemulihan tampil", pg.locator("#bukaPanduan").count() == 1)
    pg.click("#bukaPanduan")
    pg.wait_for_timeout(700)
    cek("tersembunyi: panduan kembali", pg.locator("#panduanAwal").count() == 1)

    # ── kunci panduan terpisah dari data usaha ────────────
    cadangan = pg.evaluate("() => localStorage.getItem('wgd-pemilik-v1')")
    cek("kunci panduan tidak ikut data", "panduan" not in cadangan)
    cek("kunci panduan tersimpan sendiri",
        pg.evaluate("() => localStorage.getItem('wgd-pemilik-panduan-v1')") is not None)

    # ── isolasi outlet: progres mengikuti outlet aktif ────
    pg.evaluate("""() => {
      const d = JSON.parse(localStorage.getItem('wgd-pemilik-v1'));
      d.warung = { id:'w1', nama:'Pusat', alamat:'Jl. Pusat 1', menu:[] };
      d.outlets = [{ id:'o2', nama:'Cabang', alamat:'Jl. Cabang 2', menu:[
        { id:'m2', nama:'Teh', harga:5000, kategori:'Minuman', stok:null }
      ] }];
      d.catatan = [{ id:'c2', tgl:Inti.hariIni(), omzet:10000, pengeluaran:0,
                     jumlahTransaksi:1, item:[], outletId:'o2' }];
      d.meta.terkirim = null;
      localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
      localStorage.setItem('wgd-pemilik-outlet-v1', 'o2');
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(700)
    teks = pg.inner_text("#panduanAwal")
    cek("outlet cabang: 3/4", "3/4" in teks,
        teks.split("\n")[1] if "\n" in teks else teks)
    pg.evaluate("() => localStorage.setItem('wgd-pemilik-outlet-v1', 'w1')")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(700)
    teks = pg.inner_text("#panduanAwal")
    cek("outlet pusat: 1/4", "1/4" in teks,
        teks.split("\n")[1] if "\n" in teks else teks)

    # ── lebar sempit tetap aman ───────────────────────────
    pg.evaluate("() => localStorage.removeItem('wgd-pemilik-panduan-v1')")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1000)
    for w in (320, 390):
        pg.set_viewport_size({"width": w, "height": 760})
        pg.wait_for_timeout(500)
        cek(f"tanpa geser samping {w}px",
            pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"),
            pg.evaluate("() => document.documentElement.scrollWidth"))

    # ── penyimpanan baru (perangkat lain) tidak mewarisi status ──
    c2 = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg2 = c2.new_page()
    pg2.goto(B + "pemilik/", wait_until="load")
    pg2.wait_for_timeout(900)
    bantu.masuk_cepat(pg2, "pemilik")
    pg2.wait_for_timeout(1200)
    cek("perangkat baru: panduan tampil lagi", pg2.locator("#panduanAwal").count() == 1)
    cek("perangkat baru: kemajuan 0/4", "0/4" in pg2.inner_text("#panduanAwal"))
    c2.close()

    cek("tanpa galat JS", not galat, galat[:2])

    b.close()

print("=" * 64)
print(f"HASIL PANDUAN: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
