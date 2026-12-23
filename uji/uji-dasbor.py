#!/usr/bin/env python3
"""Uji dasbor Pengelola dan Pemilik: kartu analitik, grafik, donat, tata letak HP."""
import os
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from importlib import import_module

bantu = import_module("bantu-masuk")
B = "http://localhost:12000/warung-go-digital/admin/"
hasil = []


def cek(nama, ok, bukti=""):
    hasil.append((nama, bool(ok), bukti))
    print(("  OK  " if ok else " GAGAL") + f"  {nama}" + (f"   [{bukti}]" if bukti and not ok else ""))


SEED = """() => {
  const hari = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const nama = ['Warung Bu Sari', 'Warung Pak Budi', 'Warung Mbak Rina', 'Warung Mas Adi'];
  const alamat = ['Purwokerto', 'Sokaraja', 'Banyumas', 'Purbalingga'];
  const mitra = {};
  nama.forEach((nm, i) => {
    const catatan = [];
    for (let d = 0; d < 30; d++) {
      if ((d + i) % 5 === 0) continue;
      const omzet = 180000 + ((i * 37 + d * 53) % 220) * 1000;
      catatan.push({
        id: 'c' + i + '-' + d, tgl: hari(d), omzet,
        pengeluaran: Math.round(omzet * 0.3), jumlahTransaksi: 8 + (i * 3 + d) % 25,
        item: [{ nama: 'Nasi Goreng', jumlah: 4, harga: 15000 }],
        kategoriPengeluaran: 'Belanja bahan',
      });
    }
    mitra['wr-' + i] = {
      warung: { id: 'wr-' + i, nama: nm, pemilik: 'Pemilik ' + (i + 1), wa: '62812345678' + i,
                alamat: alamat[i], jenis: 'Warung makan', lat: -7.4 + i * 0.02, lng: 109.2 + i * 0.03 },
      catatan, diimpor: new Date().toISOString(),
    };
  });
  localStorage.setItem('wgd-admin-v1', JSON.stringify({
    meta: { versi: 4, dibuat: new Date().toISOString() }, mitra,
    catatan: [], stokLog: [], utang: [], pemasok: [], pembelian: [], pelanggan: [], outlets: [],
    audit: [
      { id: 'a1', waktu: new Date().toISOString(), aksi: 'Impor laporan', detail: 'Warung Bu Sari: +12 catatan', oleh: 'uji-admin' },
      { id: 'a2', waktu: new Date(Date.now() - 3600000).toISOString(), aksi: 'Hapus mitra', detail: 'Warung Lama', oleh: 'uji-admin' },
    ],
  }));
}"""


SEED_PEMILIK = """() => {
  const hari = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const catatan = [];
  for (let d = 0; d < 24; d++) {
    if (d === 3 || d === 8) continue;
    const omzet = 240000 + ((d * 47) % 160) * 1000;
    catatan.push({
      id: 'ct-' + d, tgl: hari(d), omzet,
      pengeluaran: Math.round(omzet * (0.24 + (d % 4) / 100)),
      kategoriPengeluaran: ['Belanja bahan', 'Operasional', 'Gaji'][d % 3],
      jumlahTransaksi: 9 + (d * 3) % 18,
      item: [{ nama: 'Nasi Goreng', jumlah: 3 + d % 5, harga: 15000 }, { nama: 'Es Teh', jumlah: 4, harga: 5000 }],
      catatan: '',
    });
  }
  localStorage.setItem('wgd-pemilik-v1', JSON.stringify({
    meta: { versi: 4, dibuat: new Date().toISOString() },
    warung: {
      id: 'wr-dasbor', nama: 'Warung Bu Sari', pemilik: 'Bu Sari', wa: '6281234567890',
      alamat: 'Purwokerto', jenis: 'Warung makan',
      menu: [
        { id: 'm1', nama: 'Nasi Goreng', harga: 15000, stok: 4, stokMin: 5, hargaBeli: 9000 },
        { id: 'm2', nama: 'Es Teh', harga: 5000, stok: 20, stokMin: 5, hargaBeli: 2000 },
      ],
    },
    catatan, stokLog: [], utang: [
      { id: 'u1', jenis: 'utang', nama: 'Pemasok', jumlah: 120000, jatuhTempo: hari(2), lunas: false },
      { id: 'u2', jenis: 'piutang', nama: 'Pelanggan', jumlah: 80000, jatuhTempo: hari(5), lunas: false },
    ], pemasok: [], pembelian: [], pelanggan: [{ id: 'p1', nama: 'Bu Rina', wa: '628111', poin: 3, kunjungan: 2 }], audit: [], outlets: [],
  }));
}"""


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = c.new_page()
    galat = []
    pg.on("pageerror", lambda e: galat.append("pageerror: " + str(e)))
    pg.on("console", lambda m: galat.append("console: " + m.text) if m.type == "error" else None)

    pg.goto(B, wait_until="load")
    pg.wait_for_timeout(700)
    bantu.masuk_cepat(pg, "pengelola")
    pg.wait_for_timeout(900)
    pg.evaluate(SEED)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)

    cek("dasbor: hero tampil", pg.locator(".dash-hero").count() == 1)
    cek("dasbor: empat kartu analitik", pg.locator(".dash-stat").count() == 4)
    cek("dasbor: grafik area berupa SVG", pg.locator(".dash-chart .area svg").count() == 1)
    cek("dasbor: grafik punya garis", pg.locator(".area__line").count() == 1)
    cek("dasbor: donat tampil", pg.locator(".dash-donut").count() == 1)
    cek("dasbor: legenda donat terisi", pg.locator(".dash-legend__row").count() >= 2)
    cek("dasbor: peringkat mitra tampil", pg.locator(".dash-row[data-mitra]").count() >= 4)
    cek("dasbor: log aktivitas tampil", "Log aktivitas pengelola" in pg.inner_text("#view"))
    cek("dasbor: tanpa NaN/undefined", "NaN" not in pg.inner_text("#view") and "undefined" not in pg.inner_text("#view"))

    awal = pg.get_attribute(".area__line", "d")
    pg.click('#segPeriode button[data-p="7"]')
    pg.wait_for_timeout(500)
    akhir = pg.get_attribute(".area__line", "d")
    cek("dasbor: ganti periode menggambar ulang grafik", awal != akhir)
    cek("dasbor: tombol 7 hari aktif", pg.get_attribute('#segPeriode button[data-p="7"]', "class").find("on") >= 0)

    pg.locator(".dash-row[data-mitra]").first.click()
    pg.wait_for_timeout(500)
    cek("dasbor: klik peringkat membuka detail mitra", "Hapus mitra" in pg.inner_text("#view") or pg.locator("#hapusMitra").count() == 1)
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(300)

    for lebar in (320, 360, 390, 430, 768, 1440):
        pg.set_viewport_size({"width": lebar, "height": 900})
        pg.wait_for_timeout(250)
        geser = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        cek(f"dasbor {lebar}px: tanpa geser samping", geser <= 0, geser)

    pg.evaluate("() => { if (window.Inti) Inti.tutupModal(); }")
    pg.set_viewport_size({"width": 1440, "height": 900})
    pg.wait_for_timeout(350)
    cek("dasbor web pengelola: sidebar kiri tampil", pg.locator("#sidebar").is_visible())
    cek("dasbor web pengelola: sidebar berisi 6 menu", pg.locator(".sidebar__item").count() == 6)
    cek("dasbor web pengelola: tabbar bawah disembunyikan", not pg.locator("#tabbar").is_visible())
    pg.fill("#cariCepat", "mitra")
    pg.wait_for_timeout(300)
    cek("dasbor web pengelola: pencarian cepat menemukan Mitra", pg.locator('[data-cari-tab="mitra"]').count() == 1)
    pg.locator('[data-cari-tab="mitra"]').click()
    pg.wait_for_timeout(500)
    cek("dasbor web pengelola: klik hasil pindah tab", pg.inner_text("#judul") == "Daftar Mitra")

    pg.set_viewport_size({"width": 390, "height": 844})
    pg.wait_for_timeout(250)
    tinggi = pg.evaluate("() => document.querySelector('.topbar__judul h1').getBoundingClientRect().height")
    cek("dasbor HP: judul bilah atas satu baris", tinggi <= 22, tinggi)
    cek("dasbor: tanpa galat konsol", not galat, galat[:2])
    c.close()

    # ── Dasbor aplikasi Pemilik (APK) ────────────────────
    c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = c.new_page()
    galat = []
    pg.on("pageerror", lambda e: galat.append("pageerror: " + str(e)))
    pg.on("console", lambda m: galat.append("console: " + m.text) if m.type == "error" else None)
    pg.goto("http://localhost:12000/warung-go-digital/pemilik/", wait_until="load")
    pg.wait_for_timeout(700)
    bantu.masuk_cepat(pg, "pemilik")
    pg.wait_for_timeout(900)
    pg.evaluate(SEED_PEMILIK)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)

    cek("pemilik: tab Dasbor ditambahkan", pg.locator('.tabbar__item[data-tab="dasbor"]').count() == 1)
    cek("pemilik: tab bawah menjadi 8", pg.locator(".tabbar__item").count() == 8)
    cek("pemilik: dasbor tampil", pg.locator(".dasbor").count() == 1)
    cek("pemilik: empat kartu analitik", pg.locator(".dash-stat").count() == 4)
    cek("pemilik: grafik area tampil", pg.locator(".dash-chart .area svg").count() == 1)
    cek("pemilik: donat pengeluaran tampil", pg.locator(".dash-donut").count() == 1)
    cek("pemilik: menu terlaris tampil", pg.locator(".dash-row").count() >= 2)
    cek("pemilik: status sistem tampil", "Status aplikasi" in pg.inner_text("#view"))
    cek("pemilik: panel target tampil", "Target bulan ini" in pg.inner_text("#view"))
    cek("pemilik: catatan terbaru tampil", "Catatan terbaru" in pg.inner_text("#view"))
    cek("pemilik: tanpa NaN/undefined", "NaN" not in pg.inner_text("#view") and "undefined" not in pg.inner_text("#view"))

    pg.click("[data-atur-target]")
    pg.wait_for_timeout(450)
    cek("pemilik: modal target terbuka", pg.locator("#targetBulanan").count() == 1)
    pg.fill("#targetBulanan", "10000000")
    pg.click("#simpanTarget")
    pg.wait_for_timeout(600)
    target = pg.evaluate("() => JSON.parse(localStorage.getItem('wgd-pemilik-v1')).warung.targetBulanan")
    cek("pemilik: target tersimpan", target == 10000000, target)
    cek("pemilik: progres target terlihat", "dari Rp 10.000.000" in pg.inner_text("#view"))
    lebarTarget = pg.get_attribute(".dash-target__bar i", "style") or ""
    cek("pemilik: bilah target terisi", "width: 0%" not in lebarTarget and "width:0%" not in lebarTarget, lebarTarget)

    with pg.expect_download() as unduhan:
        pg.click("[data-cadangkan]")
    berkas = unduhan.value
    cek("pemilik: cadangan diunduh dari dasbor", berkas.suggested_filename.startswith("cadangan-warung-"), berkas.suggested_filename)

    awal = pg.get_attribute(".area__line", "d")
    pg.click('[data-dasbor-hari="7"]')
    pg.wait_for_timeout(450)
    cek("pemilik: ganti periode grafik", awal != pg.get_attribute(".area__line", "d"))
    cek("pemilik: periode 7 hari aktif", "on" in (pg.get_attribute('[data-dasbor-hari="7"]', "class") or ""))

    pg.click('[data-pindah="catat"]')
    pg.wait_for_timeout(700)
    cek("pemilik: aksi cepat membuka Catat", pg.locator("#omzet").count() == 1)

    pg.set_viewport_size({"width": 1440, "height": 900})
    pg.wait_for_timeout(350)
    cek("dasbor web pemilik: sidebar kiri tampil", pg.locator("#sidebar").is_visible())
    cek("dasbor web pemilik: sidebar berisi 8 menu", pg.locator(".sidebar__item").count() == 8)
    cek("dasbor web pemilik: tabbar bawah disembunyikan", not pg.locator("#tabbar").is_visible())
    pg.fill("#cariCepat", "laporan")
    pg.wait_for_timeout(300)
    cek("dasbor web pemilik: pencarian cepat menemukan Kirim", pg.locator('[data-cari-tab="kirim"]').count() == 1)
    pg.locator('[data-cari-tab="kirim"]').click()
    pg.wait_for_timeout(500)
    cek("dasbor web pemilik: klik hasil pindah tab", pg.inner_text("#judul") == "Kirim Laporan")

    for lebar in (320, 390, 768):
        pg.set_viewport_size({"width": lebar, "height": 900})
        pg.wait_for_timeout(250)
        geser = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        cek(f"pemilik {lebar}px: tanpa geser samping", geser <= 0, geser)
    cek("pemilik: tanpa galat konsol", not galat, galat[:2])
    c.close()
    b.close()

print("\n" + "=" * 58)
lulus = sum(1 for _, ok, _ in hasil if ok)
print(f"HASIL DASBOR: {lulus} lulus, {len(hasil) - lulus} gagal, dari {len(hasil)} uji")
sys.exit(0 if lulus == len(hasil) else 1)
