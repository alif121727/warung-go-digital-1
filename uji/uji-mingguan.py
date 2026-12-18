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

    # ── fungsi murni: kabisat, lintas bulan/tahun, tengah malam ──
    e = pg.evaluate("""() => ({
      kabA: Data.awalMinggu('2028-02-29'),
      kabB: Data.akhirMinggu('2028-02-29'),
      bulanA: Data.awalMinggu('2026-08-01'),
      bulanB: Data.akhirMinggu('2026-08-01'),
      tahunA: Data.awalMinggu('2026-12-31'),
      tahunB: Data.akhirMinggu('2026-12-31'),
      malam: Inti.hariIni(new Date(2026, 11, 31, 23, 59, 59)),
      pagi: Inti.hariIni(new Date(2027, 0, 1, 0, 0, 1)),
      nol: Data.ringkasRentang([], null, null).totalOmzet
    })""")
    cek("kabisat: 29 Feb 2028 → Senin 28 Feb", e["kabA"] == "2028-02-28", e["kabA"])
    cek("kabisat: akhir minggu 5 Mar 2028", e["kabB"] == "2028-03-05", e["kabB"])
    cek("lintas bulan: 1 Agu 2026 → 27 Jul", e["bulanA"] == "2026-07-27", e["bulanA"])
    cek("lintas bulan: akhir 2 Agu 2026", e["bulanB"] == "2026-08-02", e["bulanB"])
    cek("lintas tahun: 31 Des 2026 → 28 Des", e["tahunA"] == "2026-12-28", e["tahunA"])
    cek("lintas tahun: akhir 3 Jan 2027", e["tahunB"] == "2027-01-03", e["tahunB"])
    cek("tengah malam: 23.59 tetap tanggal lokal", e["malam"] == "2026-12-31", e["malam"])
    cek("tengah malam: 00.00 tanggal baru", e["pagi"] == "2027-01-01", e["pagi"])
    cek("rentang tanpa batas → kosong", e["nol"] == 0, e["nol"])

    dup = pg.evaluate("""() => {
      const c = [
        { tgl:'2026-12-14', omzet:1000, pengeluaran:0, jumlahTransaksi:1 },
        { tgl:'2026-12-14', omzet:2000, pengeluaran:0, jumlahTransaksi:1 }
      ];
      return Data.ringkasRentang(c, '2026-12-14', '2026-12-20');
    }""")
    cek("rentang: tanggal ganda = satu hari", dup["hariTercatat"] == 1, dup["hariTercatat"])
    cek("rentang: omzet tanggal ganda dijumlah", dup["totalOmzet"] == 3000, dup["totalOmzet"])

    minggu = pg.evaluate("""() => {
      const ini = Data.awalMinggu(Inti.hariIni());
      const lama = Inti.geserHari(ini, -21);
      const c = [{ tgl: lama, omzet: 50000, pengeluaran: 0, jumlahTransaksi: 1 }];
      const hasil = Data.mingguTerakhir(c, 8);
      return { n: hasil.length, mulai0: hasil[0].mulai, ini,
               omzet0: hasil[0].ringkas.totalOmzet,
               mingguLama: hasil[3].mulai, omzet3: hasil[3].ringkas.totalOmzet };
    }""")
    cek("daftar: selalu 8 minggu", minggu["n"] == 8, minggu["n"])
    cek("daftar: dimulai minggu berjalan", minggu["mulai0"] == minggu["ini"], minggu["mulai0"])
    cek("daftar: minggu berjalan kosong", minggu["omzet0"] == 0, minggu["omzet0"])
    cek("daftar: catatan lama tetap muncul", minggu["omzet3"] == 50000, minggu["omzet3"])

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
    cek("ui: pembanding kosong tanpa panah menyesatkan",
        "▲ minggu sebelumnya" not in isi1, isi1.replace("\n", " | ")[:120])
    cek("ui: hari minggu sebelumnya 1", "1 dari 7" in isi1)

    # minggu tanpa catatan
    pg.select_option("#pilihMinggu", "3")
    pg.wait_for_timeout(400)
    isi3 = pg.inner_text("#isiMinggu")
    cek("ui: minggu kosong tetap Rp 0", "Rp 0" in isi3, isi3.replace("\n", " | ")[:100])
    cek("ui: minggu kosong tanpa NaN", "NaN" not in isi3)

    # skenario: minggu ini belum ada catatan, minggu lalu ada
    pg.evaluate("""() => {
      const d = JSON.parse(localStorage.getItem('wgd-pemilik-v1'));
      const senin = Data.awalMinggu(Inti.hariIni());
      d.catatan = [{ id:'x1', tgl:Inti.geserHari(senin, -7), omzet:100000,
                     pengeluaran:0, jumlahTransaksi:4, item:[] }];
      localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
    }""")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1100)
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(700)
    opsi = pg.locator("#pilihMinggu option").first.inner_text()
    isiX = pg.inner_text("#isiMinggu")
    cek("ui: minggu ini tetap pilihan pertama", "minggu ini" in opsi, opsi)
    cek("ui: minggu ini kosong → Rp 0", "Rp 0" in isiX, isiX.replace("\n", " | ")[:100])
    cek("ui: turun 100% dari minggu lalu", "▼ 100%" in isiX,
        isiX.replace("\n", " | ")[:120])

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
