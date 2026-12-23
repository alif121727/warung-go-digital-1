#!/usr/bin/env python3
"""QA browser untuk kandidat rilis 48886cb.

Menjalankan halaman publik dan aplikasi di beberapa ukuran layar, memeriksa
galat konsol/jaringan, overflow, aksesibilitas dasar, kartu laporan mingguan,
panduan awal, dialog cetak, dan mode offline. Tangkapan layar disimpan di
`reports/qa-48886cb/`.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from importlib import import_module
from playwright.sync_api import sync_playwright

bantu = import_module("bantu-masuk")
B = "http://localhost:12000/warung-go-digital/"
AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAMBAR = os.path.join(AKAR, "reports", "qa-48886cb")
os.makedirs(GAMBAR, exist_ok=True)
lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<58} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<58} {bukti}")


SEED = """() => {
  const ini = Inti.hariIni();
  localStorage.setItem('wgd-pemilik-v1', JSON.stringify({
    meta: { versi: 4, dibuat: new Date().toISOString() },
    warung: {
      id:'w1', nama:'Warung Bu Tini', alamat:'Jl. Melati 12, Sleman',
      wa:'081563324546', menu:[
        { id:'mn1', nama:'Nasi Goreng', harga:15000, kategori:'Makanan', stok:null },
        { id:'mn2', nama:'Es Teh', harga:5000, kategori:'Minuman', stok:null }
      ]
    },
    catatan: [
      { id:'c1', tgl:ini, omzet:45000, pengeluaran:5000, jumlahTransaksi:3,
        kategoriPengeluaran:'Belanja bahan',
        item:[{menuId:'mn1',nama:'Nasi Goreng',jumlah:1,harga:15000},
              {menuId:'mn2',nama:'Es Teh',jumlah:2,harga:5000}],
        penjualan:[{ id:'pj1', waktu:new Date().toISOString(), pelangganNama:'',
          item:[{menuId:'mn1',nama:'Nasi Goreng',harga:15000,jumlah:1},
                {menuId:'mn2',nama:'Es Teh',harga:5000,jumlah:2}],
          subtotal:25000, diskon:0, total:25000, metode:'Tunai', bayar:50000, kembali:25000 }] },
      { id:'c2', tgl:Inti.geserHari(ini,-3), omzet:30000, pengeluaran:0,
        jumlahTransaksi:2, item:[] }
    ],
    stokLog: [], utang: [], pemasok: [], pembelian: [], pelanggan: [], audit: [], outlets: []
  }));
}"""


def pasang_pemantau(pg):
    galat, gagal_jaringan = [], []
    pg.on("pageerror", lambda e: galat.append("pageerror: " + str(e)))
    pg.on("console", lambda m: galat.append("console: " + m.text) if m.type == "error" else None)
    pg.on(
        "response",
        lambda r: gagal_jaringan.append((r.status, r.url))
        if r.url.startswith("http://localhost:12000/") and r.status >= 400
        and not r.url.endswith("/favicon.ico")
        else None,
    )
    return galat, gagal_jaringan


def a11y_ringkas(pg):
    return pg.evaluate("""() => {
      const terlihat = (el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
      };
      const gambar = [...document.querySelectorAll('img')].filter(terlihat);
      const tanpaAlt = gambar.filter((g) => !g.hasAttribute('alt')).length;
      const tombol = [...document.querySelectorAll('button')].filter(terlihat);
      const tanpaNama = tombol.filter((b) => !(b.innerText.trim() || b.getAttribute('aria-label') || b.getAttribute('title'))).length;
      const input = [...document.querySelectorAll('input, select, textarea')].filter(terlihat);
      const tanpaLabel = input.filter((i) => {
        if (i.getAttribute('aria-label') || i.getAttribute('aria-labelledby')) return false;
        if (i.id && document.querySelector('label[for="' + i.id + '"]')) return false;
        return !i.closest('label');
      }).length;
      return { gambar: gambar.length, tanpaAlt, tombol: tombol.length, tanpaNama, input: input.length, tanpaLabel };
    }""")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])

    # ══════════ Landing page ══════════
    c = b.new_context(viewport={"width": 1440, "height": 900})
    c.add_init_script("window.print = function(){ window.__cetak = (window.__cetak||0)+1; };")
    pg = c.new_page()
    galat, jaringan = pasang_pemantau(pg)
    pg.goto(B, wait_until="load")
    pg.wait_for_timeout(1800)
    cek("landing: tanpa galat konsol", not galat, galat[:2])
    cek("landing: tanpa respons galat", not jaringan, jaringan[:3])
    cek("landing: satu H1", pg.locator("h1").count() == 1, pg.locator("h1").count())
    a11y = a11y_ringkas(pg)
    cek("landing: semua gambar punya alt", a11y["tanpaAlt"] == 0, a11y)
    cek("landing: tombol punya nama", a11y["tanpaNama"] == 0, a11y)
    cek("landing: input punya label", a11y["tanpaLabel"] == 0, a11y)
    cek("landing: huruf termuat",
        pg.evaluate("""async () => {
          await document.fonts.ready;
          return document.fonts.check('400 16px "Bricolage Grotesque"');
        }"""))
    pg.screenshot(path=os.path.join(GAMBAR, "landing-desktop.png"))
    for lebar, tinggi, nama in ((768, 1024, "tablet"), (390, 844, "mobile"), (320, 720, "kecil")):
        pg.set_viewport_size({"width": lebar, "height": tinggi})
        pg.wait_for_timeout(500)
        cek(f"landing: tanpa geser samping {lebar}px",
            pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"),
            pg.evaluate("() => document.documentElement.scrollWidth"))
    pg.screenshot(path=os.path.join(GAMBAR, "landing-mobile.png"))
    pg.set_viewport_size({"width": 1440, "height": 900})
    pg.wait_for_timeout(300)

    # ══════════ Aplikasi Pemilik ══════════
    pg.goto(B + "pemilik/", wait_until="load")
    pg.wait_for_timeout(900)
    bantu.masuk_cepat(pg, "pemilik")
    pg.wait_for_timeout(1000)
    pg.evaluate(SEED)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)

    cek("pemilik: panduan tampil 3/4", "3/4" in pg.inner_text("#panduanAwal"),
        pg.inner_text("#panduanAwal").split("\n")[1])
    pg.screenshot(path=os.path.join(GAMBAR, "pemilik-panduan.png"))

    tab = ["catat", "pesanan", "menu", "riwayat", "kirim", "warung", "sinkron"]

    def pilih_tab(t):
        # Di layar lebar tabbar bawah disembunyikan; sidebar memakai data-side-tab.
        if pg.locator(f'[data-side-tab="{t}"]').is_visible():
            pg.click(f'[data-side-tab="{t}"]')
        else:
            pg.click(f'[data-tab="{t}"]')

    for t in tab:
        pilih_tab(t)
        pg.wait_for_timeout(450)
        cek(f"pemilik: tab {t} terbuka", pg.locator("#view").count() == 1)

    pilih_tab("riwayat")
    pg.wait_for_timeout(700)
    cek("pemilik: kartu laporan mingguan tampil", pg.locator("#kartuMinggu").count() == 1)
    cek("pemilik: minggu ini bertanda", "minggu ini" in
        pg.locator("#pilihMinggu option").first.inner_text())
    pg.screenshot(path=os.path.join(GAMBAR, "pemilik-riwayat.png"))

    pg.locator("[data-kuitansi]").first.click()
    pg.wait_for_timeout(600)
    cek("pemilik: kuitansi terbuka", pg.locator("#modal").count() == 1)
    pg.screenshot(path=os.path.join(GAMBAR, "pemilik-kuitansi.png"))
    with pg.expect_popup() as info:
        pg.click("#cetakHarian")
    pop = info.value
    pop.wait_for_timeout(900)
    cek("pemilik: jendela cetak berisi", "Kuitansi harian" in pop.inner_text("body"))
    cek("pemilik: jendela cetak tanpa navigasi",
        pop.locator("button, nav, a").count() == 0)
    pop.screenshot(path=os.path.join(GAMBAR, "pemilik-cetak.png"))
    pop.close()
    pg.click("#modal [data-tutup]")
    pg.wait_for_timeout(300)

    cek("pemilik: tanpa galat konsol", not galat, galat[:2])
    cek("pemilik: tanpa respons galat", not jaringan, jaringan[:3])

    for lebar, tinggi in ((1440, 900), (768, 1024), (390, 844), (320, 720)):
        pg.set_viewport_size({"width": lebar, "height": tinggi})
        pg.wait_for_timeout(450)
        cek(f"pemilik: tanpa geser samping {lebar}px",
            pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"),
            pg.evaluate("() => document.documentElement.scrollWidth"))
    pg.screenshot(path=os.path.join(GAMBAR, "pemilik-mobile.png"))

    # ══════════ Offline setelah kunjungan pertama ══════════
    pg.set_viewport_size({"width": 390, "height": 844})
    pg.evaluate("async () => { if (navigator.serviceWorker) await navigator.serviceWorker.ready; }")
    pg.wait_for_timeout(1500)
    c.set_offline(True)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    cek("offline: aplikasi pemilik tetap terbuka", pg.locator("#judul").count() == 1,
        pg.title())
    cek("offline: panduan/halaman tergambar",
        pg.locator("#view").count() == 1)
    c.set_offline(False)

    # ══════════ Panel Pengelola ══════════
    pg.goto(B + "admin/", wait_until="load")
    pg.wait_for_timeout(900)
    bantu.masuk_cepat(pg, "pengelola")
    pg.wait_for_timeout(1000)
    cek("admin: halaman terbuka", pg.locator("#judul").count() == 1)
    cek("admin: tanpa galat konsol", not galat, galat[:2])
    cek("admin: tanpa respons galat", not jaringan, jaringan[:3])
    pg.screenshot(path=os.path.join(GAMBAR, "admin.png"))

    c.close()
    b.close()

print("=" * 68)
print(f"HASIL QA RILIS: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print(f"Tangkapan layar: {GAMBAR}")
print("=" * 68)
sys.exit(1 if gagal else 0)
