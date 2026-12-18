#!/usr/bin/env python3
"""Uji kuitansi cetak di aplikasi Pemilik.

Mencakup tombol kuitansi per catatan di tab Riwayat, rincian penjualan kasir,
kuitansi harian untuk catatan manual, dan struk kasir yang memakai jalur
cetak yang sama.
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


SEED = """() => {
  const ini = Inti.hariIni();
  const kemarin = Inti.geserHari(ini, -1);
  const d = {
    meta: { versi: 4, dibuat: new Date().toISOString() },
    warung: {
      id: 'w1', nama: 'Warung Bu Tini', alamat: 'Jl. Melati 12, Sleman',
      menu: [{ id:'mn1', nama:'Nasi Goreng', harga:15000, kategori:'Makanan', stok:null }]
    },
    catatan: [
      { id:'c1', tgl:ini, omzet:25000, pengeluaran:5000, jumlahTransaksi:1,
        kategoriPengeluaran:'Belanja bahan',
        item:[{menuId:'mn1',nama:'Nasi Goreng',jumlah:1,harga:15000},{nama:'Es Teh',jumlah:2,harga:5000}],
        penjualan:[{ id:'pj1', waktu:new Date().toISOString(), pelangganId:null, pelangganNama:'',
          item:[{menuId:'mn1',nama:'Nasi Goreng',harga:15000,jumlah:1},{nama:'Es Teh',harga:5000,jumlah:2}],
          subtotal:25000, diskon:0, total:25000, metode:'Tunai', bayar:50000, kembali:25000 }] },
      { id:'c2', tgl:kemarin, omzet:100000, pengeluaran:20000, jumlahTransaksi:4,
        kategoriPengeluaran:'Belanja bahan', item:[], catatan:'Setoran pasar' }
    ],
    stokLog: [], utang: [], pemasok: [], pembelian: [], pelanggan: [], audit: [], outlets: []
  };
  localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
  return { ini, kemarin };
}"""


def teks_popup(pg, klik, tunggu=900):
    with pg.expect_popup() as info:
        klik()
    pop = info.value
    pop.wait_for_timeout(tunggu)
    return pop, pop.inner_text("body")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    # Jendela cetak memanggil window.print(); di uji ini diganti penghitung
    # supaya tidak membuka dialog cetak.
    c.add_init_script("window.print = function(){ window.__cetak = (window.__cetak||0)+1; };")
    pg = c.new_page()
    galat = []
    pg.on("pageerror", lambda e: galat.append("pageerror: " + str(e)))
    pg.on("console", lambda m: galat.append("console: " + m.text) if m.type == "error" else None)

    pg.goto(B + "pemilik/", wait_until="load")
    pg.wait_for_timeout(900)
    bantu.masuk_cepat(pg, "pemilik")
    pg.wait_for_timeout(1100)
    tgl = pg.evaluate(SEED)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)

    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(900)
    cek("riwayat: tombol kuitansi per catatan", pg.locator("[data-kuitansi]").count() == 2,
        pg.locator("[data-kuitansi]").count())
    cek("riwayat: tanpa geser samping 390px",
        pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"),
        pg.evaluate("() => document.documentElement.scrollWidth"))

    # ── kuitansi catatan hari ini (ada penjualan kasir) ────
    pg.locator('[data-kuitansi="%s"]' % tgl["ini"]).click()
    pg.wait_for_timeout(600)
    modal = pg.inner_text("#modal")
    cek("kuitansi: jendela terbuka", "Kuitansi" in modal, modal.split("\n")[0])
    cek("kuitansi: ringkasan pendapatan", "Rp 25.000" in modal)
    cek("kuitansi: ringkasan pengeluaran", "Rp 5.000" in modal)
    cek("kuitansi: laba dihitung", "Rp 20.000" in modal)
    cek("kuitansi: rincian penjualan kasir", "penjualan kasir" in modal.lower() and "nasi goreng" in modal.lower())
    cek("kuitansi: satu tombol cetak penjualan", pg.locator("[data-cetak-jual]").count() == 1)

    pop, isi = teks_popup(pg, lambda: pg.locator("[data-cetak-jual]").first.click())
    cek("cetak penjualan: nama warung", "Warung Bu Tini" in isi, isi.split("\n")[0])
    cek("cetak penjualan: judul kuitansi", "Kuitansi penjualan" in isi)
    cek("cetak penjualan: rincian item", "Nasi Goreng" in isi and "2× Es Teh" in isi)
    cek("cetak penjualan: total & bayar", "Rp 25.000" in isi and "Rp 50.000" in isi)
    cek("cetak penjualan: kembalian", "Rp 25.000" in isi and "Kembalian" in isi)
    cek("cetak penjualan: print dipanggil", (pop.evaluate("() => window.__cetak || 0") or 0) >= 1,
        pop.evaluate("() => window.__cetak || 0"))
    pop.close()
    pg.wait_for_timeout(300)

    pop, isi = teks_popup(pg, lambda: pg.click("#cetakHarian"))
    cek("cetak harian: judul", "Kuitansi harian" in isi, isi.split("\n")[1] if "\n" in isi else isi[:80])
    cek("cetak harian: alamat warung", "Jl. Melati 12" in isi)
    cek("cetak harian: laba", "Rp 20.000" in isi and "Laba" in isi)
    cek("cetak harian: kolom tanda tangan", "Pemilik" in isi and "Pengelola" in isi)
    pop.close()
    pg.click("#modal [data-tutup]")
    pg.wait_for_timeout(400)

    # ── kuitansi catatan manual (tanpa penjualan kasir) ────
    pg.locator('[data-kuitansi="%s"]' % tgl["kemarin"]).click()
    pg.wait_for_timeout(600)
    modal2 = pg.inner_text("#modal")
    cek("manual: dijelaskan tanpa rincian kasir", "diisi manual" in modal2)
    cek("manual: tidak ada tombol cetak penjualan", pg.locator("[data-cetak-jual]").count() == 0)
    pop, isi2 = teks_popup(pg, lambda: pg.click("#cetakHarian"))
    cek("manual: catatan ikut tercetak", "Setoran pasar" in isi2)
    cek("manual: laba 80.000", "Rp 80.000" in isi2)
    cek("manual: kategori belanja", "Belanja bahan" in isi2)
    cek("manual: print dipanggil", (pop.evaluate("() => window.__cetak || 0") or 0) >= 1)
    pop.close()
    pg.click("#modal [data-tutup]")
    pg.wait_for_timeout(400)

    # ── struk kasir memakai jalur cetak yang sama ──────────
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(800)
    pg.locator("[data-kasir-menu]").first.click()
    pg.wait_for_timeout(350)
    pg.fill("#kasirBayar", "50.000")
    pg.wait_for_timeout(300)
    pg.click("#kasirSimpan")
    pg.wait_for_timeout(1200)
    cek("kasir: struk tampil setelah simpan", "Struk penjualan" in pg.inner_text("#modal"))
    pop, isi3 = teks_popup(pg, lambda: pg.click("#cetakStruk"))
    cek("kasir: cetak memakai kuitansi", "Kuitansi penjualan" in isi3 and "Nasi Goreng" in isi3)
    cek("kasir: print dipanggil", (pop.evaluate("() => window.__cetak || 0") or 0) >= 1)
    pop.close()

    # ── isi ekstrem: nama panjang, banyak item, nominal besar ──
    if pg.locator("#modal [data-tutup]").count():
        pg.click("#modal [data-tutup]")
        pg.wait_for_timeout(300)
    pg.evaluate("""() => {
      const d = JSON.parse(localStorage.getItem('wgd-pemilik-v1'));
      const ini = Inti.hariIni();
      d.catatan = [{
        id:'cx', tgl:ini, omzet:999999999, pengeluaran:0, jumlahTransaksi:15,
        kategoriPengeluaran:'Lainnya', catatan:'Catatan uji panjang',
        item:[], penjualan:[{
          id:'px', waktu:new Date().toISOString(),
          pelangganNama: 'Pelanggan Dengan Nama Yang Sangat Panjang Sekali '.repeat(3).trim(),
          item:[
            { nama:'Nasi Goreng Spesial '.repeat(10).trim(), harga:1000, jumlah:1 },
            { nama:'A'.repeat(120), harga:1000, jumlah:1 },
            ...Array.from({length:12}, (_,i)=>({nama:'Item '+(i+1), harga:100000, jumlah:1}))
          ],
          subtotal: 999999999, diskon: 0, total: 999999999,
          metode:'QRIS', bayar: 999999999, kembali: 0
        }]
      }];
      localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(800)
    pg.locator("[data-kuitansi]").first.click()
    pg.wait_for_timeout(600)
    pop, isiX = teks_popup(pg, lambda: pg.locator("[data-cetak-jual]").first.click())
    cek("ekstrem: semua item tercetak", "Item 12" in isiX)
    cek("ekstrem: nominal besar utuh", "Rp 999.999.999" in isiX, isiX.replace("\n", " | ")[:80])
    cek("ekstrem: nama pelanggan tercetak", "Pelanggan Dengan Nama" in isiX)
    cek("ekstrem: tanpa geser samping",
        pop.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1"),
        pop.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]"))
    cek("ekstrem: tanpa tombol/nav ikut tercetak",
        pop.locator("button, nav, a, input, select").count() == 0,
        pop.locator("button, nav, a, input, select").count())
    cek("ekstrem: hanya satu skrip cetak", pop.locator("script").count() == 1,
        pop.locator("script").count())
    cek("ekstrem: print sekali", pop.evaluate("() => window.__cetak || 0") == 1,
        pop.evaluate("() => window.__cetak || 0"))
    pop.close()
    pg.wait_for_timeout(300)

    # ── XSS: isi pengguna tidak boleh jadi HTML mentah ─────
    pg.evaluate("""() => {
      const d = JSON.parse(localStorage.getItem('wgd-pemilik-v1'));
      const ini = Inti.hariIni();
      d.warung.nama = 'Warung <b>Uji</b>';
      d.catatan[0].catatan = '</script><script>window.__xss=2</script>';
      d.catatan[0].penjualan[0].pelangganNama = '"><svg onload="window.__xss=3">';
      d.catatan[0].penjualan[0].item[0].nama = '<img src=x onerror="window.__xss=1">';
      localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(800)
    pg.locator("[data-kuitansi]").first.click()
    pg.wait_for_timeout(600)
    pop, isiZ = teks_popup(pg, lambda: pg.click("#cetakHarian"))
    cek("xss: tidak ada img disuntik", pop.locator("img").count() == 0,
        pop.locator("img").count())
    cek("xss: tidak ada svg disuntik", pop.locator("svg").count() == 0,
        pop.locator("svg").count())
    cek("xss: tidak ada skrip tambahan", pop.locator("script").count() == 1,
        pop.locator("script").count())
    cek("xss: tidak ada eksekusi", pop.evaluate("() => window.__xss") is None,
        pop.evaluate("() => window.__xss"))
    cek("xss: catatan jahat tampil sebagai teks", "</script><script>" in isiZ,
        isiZ.replace("\n", " | ")[:120])
    pop.close()
    pop, isiS = teks_popup(pg, lambda: pg.locator("[data-cetak-jual]").first.click())
    cek("xss: nama item jahat tampil sebagai teks", "<img" in isiS and "onerror" in isiS,
        isiS.replace("\n", " | ")[:120])
    cek("xss: struk tanpa img", pop.locator("img").count() == 0,
        pop.locator("img").count())
    cek("xss: struk tanpa svg", pop.locator("svg").count() == 0,
        pop.locator("svg").count())
    cek("xss: struk tanpa eksekusi", pop.evaluate("() => window.__xss") is None,
        pop.evaluate("() => window.__xss"))
    pop.close()
    pg.click("#modal [data-tutup]")
    pg.wait_for_timeout(300)

    # ── isolasi outlet: kuitansi hanya memuat outlet aktif ──
    pg.evaluate("""() => {
      const d = JSON.parse(localStorage.getItem('wgd-pemilik-v1'));
      const ini = Inti.hariIni();
      d.warung = { id:'w1', nama:'Pusat', alamat:'Jl. Pusat', menu:[] };
      d.outlets = [{ id:'o2', nama:'Cabang', alamat:'Jl. Cabang', menu:[] }];
      d.catatan = [
        { id:'ca', tgl:ini, omzet:111000, pengeluaran:0, jumlahTransaksi:1, item:[], penjualan:[] },
        { id:'cb', tgl:ini, omzet:222000, pengeluaran:0, jumlahTransaksi:2, item:[], penjualan:[], outletId:'o2' }
      ];
      localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
      localStorage.setItem('wgd-pemilik-outlet-v1', 'w1');
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(800)
    pg.locator("[data-kuitansi]").first.click()
    pg.wait_for_timeout(600)
    pop, isiA = teks_popup(pg, lambda: pg.click("#cetakHarian"))
    cek("outlet pusat: omzet pusat", "Rp 111.000" in isiA and "Rp 222.000" not in isiA,
        isiA.replace("\n", " | ")[:100])
    pop.close()
    pg.click("#modal [data-tutup]")
    pg.wait_for_timeout(300)
    pg.evaluate("() => localStorage.setItem('wgd-pemilik-outlet-v1', 'o2')")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(800)
    pg.locator("[data-kuitansi]").first.click()
    pg.wait_for_timeout(600)
    pop, isiB = teks_popup(pg, lambda: pg.click("#cetakHarian"))
    cek("outlet cabang: omzet cabang", "Rp 222.000" in isiB and "Rp 111.000" not in isiB,
        isiB.replace("\n", " | ")[:100])
    pop.close()
    pg.click("#modal [data-tutup]")
    pg.wait_for_timeout(300)

    # ── catatan nol: tetap bisa dicetak tanpa NaN ──────────
    pg.evaluate("""() => {
      const d = JSON.parse(localStorage.getItem('wgd-pemilik-v1'));
      d.catatan = [{ id:'c0', tgl:Inti.hariIni(), omzet:0, pengeluaran:0,
                     jumlahTransaksi:0, item:[], penjualan:[] }];
      localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
      localStorage.setItem('wgd-pemilik-outlet-v1', 'w1');
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(800)
    pg.locator("[data-kuitansi]").first.click()
    pg.wait_for_timeout(600)
    pop, isiN = teks_popup(pg, lambda: pg.click("#cetakHarian"))
    cek("nol: tanpa NaN/undefined", "NaN" not in isiN and "undefined" not in isiN)
    cek("nol: tetap ada judul", "Kuitansi harian" in isiN)
    cek("nol: print dipanggil", (pop.evaluate("() => window.__cetak || 0") or 0) >= 1)
    pop.close()

    cek("tanpa galat JS", not galat, galat[:2])

    b.close()

print("=" * 64)
print(f"HASIL KUITANSI: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
