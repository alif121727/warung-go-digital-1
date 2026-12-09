# Audit Aplikasi Pemilik & Panel Mitra

## Peta aplikasi

| Bagian | Berkas | Penyimpanan |
|---|---|---|
| Aplikasi Pemilik | `pemilik/` | `wgd-pemilik-v1` |
| Panel Pengelola | `admin/` | `wgd-admin-v1` |
| Panel Mitra (menu, katalog, rating, promo, foto, laporan) | `app/` | `wgd-panel-v1` |
| Menu publik pelanggan | `app/menu.html` | berkas `menu/<id>.json` → server → `localStorage` |

Akun dibagi lewat `wgd-akun-v1`; data usaha **tidak** dibagi. Sesi terpisah:
`wgd-pemilik-sesi-v1`, `wgd-admin-sesi-v1`.

## Alur kerja yang berfungsi

- Pemilik mencatat omzet, pengeluaran, jumlah transaksi, item, dan catatan
  harian. Tanggal sama menimpa, bukan menggandakan.
- Ringkasan menghitung laba = omzet − pengeluaran; tren 14 hari/6 bulan;
  item terlaris digabung tanpa membedakan huruf besar/kecil dan spasi tepi.
- Laporan dikirim lewat berkas JSON atau teks WhatsApp; pengelola mengimpor.
- Panel Mitra: transaksi (QRIS/transfer/tunai/e-wallet), kuitansi cetak, CSV,
  rating Google Maps 90 hari, QR ulasan, katalog WhatsApp, promo, foto produk
  (dikecilkan ke 900 px & ≤260 KB), laporan bulanan.
- Menu publik: QR 3-in-1 (Menu/Nilai/Bayar), keranjang, pesanan ke server,
  status `menunggu → dibayar-klaim → lunas`, batas 30 menit.
- Offline: seluruh data lokal; pesanan yang gagal dikirim masuk antrean dan
  dikirim ulang saat halaman dibuka.

## Temuan

| Kode | Tingkat | Temuan | Status |
|---|---|---|---|
| MOB-01 | Sedang | Tidak ada pengelolaan stok produk (hanya harga/kategori/aktif) | Terbuka — lihat roadmap |
| MOB-02 | Sedang | Data hanya di `localStorage`; membersihkan data peramban menghapus usaha | Diterima + ada Cadangan/Pulihkan |
| MOB-03 | Rendah | Aplikasi Pemilik belum punya kuitansi cetak (Panel Mitra punya) | Terbuka |
| MOB-04 | Rendah | Laporan laba belum memisahkan jenis pengeluaran | Terbuka |
| MOB-05 | Info | APK/IPA bertanda tangan menunggu rahasia pemilik | Eksternal |

## Uji perangkat

- `uji/uji-hp.py` (bila ada) / `uji/uji-fungsional.py`: 320/360/390/430 px,
  tablet 768, target sentuh, tabel berubah menjadi kartu.
- `uji/uji-native.py`: menirukan jembatan Capacitor — unduh berkas, menu
  bagikan, urutan tombol kembali.
- `uji/uji-ios.py`: panduan pasang di layar utama, termasuk iPad modern.
- `uji/uji-hitung.py`: 51 uji rumus uang (lihat `docs/testing/TEST_RESULTS.md`).

## Catatan rilis aplikasi

- Versi dibaca dari `apk/package.json`; alur kerja membuat tag `v<versi>` dan
  `ios-v<versi>`.
- `apk/android/` dan `apk/www/` hasil generate, diabaikan git.
- Unduhan `blob:` tidak jalan di WebView; `bersama/native.js` menggantinya
  dengan Filesystem + Share.
- Izin lokasi ditambahkan lewat `apk/siapkan-manifest-android.py` dan
  `apk/siapkan-izin-ios.py` karena folder native tidak di-commit.

## Rekomendasi

1. Tambahkan `stok` pada katalog + peringatan stok menipis + pengurangan saat
   transaksi (butuh keputusan: stok per produk atau per varian).
2. Tambahkan kategori pengeluaran (bahan baku, listrik, gaji, lain-lain) agar
   laba bisa dianalisis, bukan hanya dijumlah.
3. Ekspor laporan bulanan ke PDF nyata (sekarang cetak A4 lewat peramban).
