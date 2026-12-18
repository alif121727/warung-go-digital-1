#!/usr/bin/env python3
"""Uji laporan mingguan Senin–Minggu di aplikasi Pemilik.

Mencakup perhitungan batas minggu (termasuk pergantian bulan/tahun),
pemisahan minggu, dan kartu "Laporan mingguan" di tab Riwayat.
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
  const senin = Data.awalMinggu(Inti.hariIni());
  const t = (n) => Inti.geserHari(senin, n);
  const d = {
    meta: { versi: 4, dibuat: new Date().toISOString() },
    warung: { id: 'w1', nama: 'Warung Uji', alamat: 'Jl. Uji 1', menu: [] },
    catatan: [
      { id:'c1', tgl:t(-7), omzet:200000, pengeluaran:0,    jumlahTransaksi:10, item:[] },
      { id:'c2', tgl:t(0),  omzet:100000, pengeluaran:10000, jumlahTransaksi:5,  item:[] },
      { id:'c3', tgl:t(2),  omzet:50000,  pengeluaran:0,     jumlahTransaksi:3,  item:[] },
      { id:'c4', tgl:t(6),  omzet:25000,  pengeluaran:5000,  jumlahTransaksi:2,  item:[] }
    ],
    stokLog: [], utang: [], pemasok: [], pembelian: [], pelanggan: [], audit: [], outlets: []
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

    # ── fungsi murni: batas minggu ─────────────────────────
    hasil = pg.evaluate("""() => ({
      jumat:   Data.awalMinggu('2026-12-18'),
      minggu:  Data.awalMinggu('2026-12-20'),
      senin:   Data.awalMinggu('2026-12-14'),
      akhir:   Data.akhirMinggu('2026-12-14'),
      lintas:  Data.awalMinggu('2026-01-01'),
      akhirL:  Data.akhirMinggu('2026-01-01'),
      kosong:  Data.awalMinggu(''),
      akhirK:  Data.akhirMinggu('bukan-tanggal')
    })""")
    cek("minggu: Jumat 18 Des → Senin 14 Des", hasil["jumat"] == "2026-12-14", hasil["jumat"])
    cek("minggu: Minggu 20 Des → Senin 14 Des", hasil["minggu"] == "2026-12-14", hasil["minggu"])
    cek("minggu: Senin tetap Senin", hasil["senin"] == "2026-12-14", hasil["senin"])
    cek("minggu: akhir minggu = Minggu", hasil["akhir"] == "2026-12-20", hasil["akhir"])
    cek("minggu: lintas tahun 1 Jan → 29 Des", hasil["lintas"] == "2025-12-29", hasil["lintas"])
    cek("minggu: akhir lintas tahun 4 Jan", hasil["akhirL"] == "2026-01-04", hasil["akhirL"])
    cek("minggu: tanggal kosong → null", hasil["kosong"] is None and hasil["akhirK"] is None, hasil)

    # ── fungsi murni: penjumlahan rentang ──────────────────
    r = pg.evaluate("""() => {
      const c = [
        { tgl:'2026-12-13', omzet:999999, pengeluaran:0, jumlahTransaksi:1 },
        { tgl:'2026-12-14', omzet:100000, pengeluaran:10000, jumlahTransaksi:5 },
        { tgl:'2026-12-20', omzet:75000,  pengeluaran:5000,  jumlahTransaksi:2 },
        { tgl:'2026-12-21', omzet:888888, pengeluaran:0, jumlahTransaksi:1 }
      ];
      return Data.ringkasRentang(c, '2026-12-14', '2026-12-20');
    }""")
    cek("rentang: Minggu sebelum tidak ikut", r["totalOmzet"] == 175000, r["totalOmzet"])
    cek("rentang: Senin sesudah tidak ikut", r["totalTransaksi"] == 7, r["totalTransaksi"])
    cek("rentang: laba = omzet − pengeluaran", r["laba"] == 160000, r["laba"])
    cek("rentang: hari tercatat", r["hariTercatat"] == 2, r["hariTercatat"])

    # ── data contoh + UI ───────────────────────────────────
    pg.evaluate(SEED)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(900)

    cek("ui: kartu laporan mingguan tampil", pg.locator("#kartuMinggu").count() == 1)
    cek("ui: pilihan minggu 8 buah", pg.locator("#pilihMinggu option").count() == 8,
        pg.locator("#pilihMinggu option").count())
    opsi0 = pg.locator("#pilihMinggu option").first.inner_text()
    cek("ui: minggu terbaru ditandai", "minggu ini" in opsi0, opsi0)
    isi = pg.inner_text("#isiMinggu")
    cek("ui: total minggu ini 175.000", "Rp 175.000" in isi, isi.replace("\n", " | ")[:120])
    cek("ui: hari tercatat 3 dari 7", "3 dari 7" in isi)
    cek("ui: tidak ada NaN", "NaN" not in isi and "undefined" not in isi)
    cek("ui: ada pembanding minggu sebelumnya", "minggu sebelumnya" in isi)
    cek("ui: turun 12% dari minggu sebelumnya", "▼ 12%" in isi, isi.split("\n")[2] if len(isi.split("\n")) > 2 else isi)

    pg.select_option("#pilihMinggu", "1")
    pg.wait_for_timeout(400)
    isi1 = pg.inner_text("#isiMinggu")
    cek("ui: minggu sebelumnya 200.000", "Rp 200.000" in isi1, isi1.replace("\n", " | ")[:120])
    cek("ui: pembanding kosong dinyatakan", "belum ada pendapatan" in isi1)
    cek("ui: hari minggu sebelumnya 1", "1 dari 7" in isi1)

    # minggu tanpa catatan
    pg.select_option("#pilihMinggu", "3")
    pg.wait_for_timeout(400)
    isi3 = pg.inner_text("#isiMinggu")
    cek("ui: minggu kosong tetap Rp 0", "Rp 0" in isi3, isi3.replace("\n", " | ")[:100])
    cek("ui: minggu kosong tanpa NaN", "NaN" not in isi3)

    cek("ui: tanpa geser samping 390px",
        pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"),
        pg.evaluate("() => document.documentElement.scrollWidth"))

    # lebar 320 juga harus aman
    pg.set_viewport_size({"width": 320, "height": 720})
    pg.wait_for_timeout(500)
    cek("ui: tanpa geser samping 320px",
        pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"),
        pg.evaluate("() => document.documentElement.scrollWidth"))

    cek("tanpa galat JS", not galat, galat[:2])

    b.close()

print("=" * 64)
print(f"HASIL MINGGUAN: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
