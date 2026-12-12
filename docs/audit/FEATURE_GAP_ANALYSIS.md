# Analisis Celah Fitur

Dibandingkan dengan daftar fitur pada arahan pengembangan. Status dinilai
dari kode yang benar-benar ada dan diuji, bukan dari niat.

## Situs publik

| Fitur | Status | Bukti / catatan |
|---|---|---|
| Navigasi modern | Ada | Bilah atas + drawer di HP |
| Hero dengan headline, CTA, mockup | Ada | `index.html` `.hero` |
| Demonstrasi produk interaktif | Ada | Cerita 6 adegan + mockup ponsel |
| Manfaat bagi UMKM | Ada | Bagian masalah/manfaat |
| Showcase aplikasi | Ada | Bagian dua aplikasi + tangkapan |
| Demonstrasi QR menu | Ada | Mockup + QR asli (terdekode di uji) |
| Showcase panel pengelola | Ada | Bagian "Panel Pengelola" |
| Perbandingan harga | Ada | Hemat/Premium/Platinum per 30 hari |
| Testimoni pelanggan | **Tidak ada (sengaja)** | Belum ada testimoni terverifikasi; membuatnya berarti mengarang |
| FAQ | Ada | `#tentang`, 5 tanya-jawab, JSON-LD cocok |
| Bagian konversi + kontak | Ada | WhatsApp `wa.me/6281563324546` |
| Footer profesional | Ada | Tautan, privasi, unduh |

## Lapisan gerak

| Fitur | Status |
|---|---|
| Scroll reveal | Ada (`ax-reveal`) |
| Hover & microinteraction | Ada |
| Transisi kartu/nav | Ada |
| Angka dashboard beranimasi | Ada di video promosi; di aplikasi angka statis |
| Transisi halaman | Tidak ada (situs multi-halaman statis) |
| Hormati `prefers-reduced-motion` | Ada, diuji |

## Aplikasi pemilik / Panel Mitra

| Fitur | Status | Catatan |
|---|---|---|
| Dasbor omzet harian/bulanan | Ada | `pemilik/app.js`, `app/store.js` |
| Laba (omzet − pengeluaran) | Ada | `Data.ringkas`, diuji 51 kasus |
| Transaksi terbaru | Ada | Riwayat harian |
| Produk terlaris | Ada | `Data.itemTerlaris`, digabung case-insensitive |
| Grafik tren | Ada | `UI.grafikTren`, `grafikGaris` |
| Tambah/ubah/hapus produk | Ada | `app/modul-katalog.js` |
| Kategori & harga | Ada | Makanan/Minuman/Tambahan/Sembako/Jasa |
| **Stok & peringatan stok menipis** | **Ada** | `pemilik/app.js`: stok per item menu, stok minimum, nilai inventaris, riwayat masuk/keluar, penjualan mengurangi stok, edit/hapus catatan mengembalikan selisih. Dijaga `uji/uji-stok.py` (30 uji). |
| Pencarian produk | Ada | Kotak cari katalog |
| Foto produk | Ada | `app/modul-foto.js`, ≤900 px & ≤260 KB |
| Catat penjualan & pengeluaran | Ada | Aplikasi Pemilik |
| Riwayat & koreksi | Ada | Tanggal sama menimpa; `Store.log` mencatat perubahan |
| Kuitansi cetak | Ada | Panel Mitra (`modul-transaksi.js`) |
| Laporan harian/mingguan/bulanan | Sebagian | Harian & bulanan; mingguan lewat rentang 14 hari |
| Ekspor CSV | Ada | Transaksi |
| Ekspor PDF | Sebagian | Cetak A4 lewat peramban, bukan PDF ter-embed |
| Ringkasan usaha berbasis aturan | Ada | `wawasan()` di `pemilik/app.js`: laba/pendapatan/pengeluaran bulan ini, stok menipis, produk terlaris, saran belanja; tanpa AI berbayar dan tanpa ramalan |
| Kategori pengeluaran | Ada | Satu kategori per catatan harian (belanja bahan/operasional/gaji/sewa/lainnya), rincian bulanan dengan batang, dan total per kategori. |
| Kasir cepat (POS) | Ada | Keranjang dari menu, diskon, tunai/kembalian, QRIS/transfer/e-wallet, struk cetak, stok otomatis. Menulis ke catatan harian yang sama. |
| Utang & piutang | Ada | `db.utang[]`: catat utang/piutang, jatuh tempo, tandai lunas, total belum lunas, peringatan lewat tempo. Pengingat, bukan pembukuan otomatis. |
| Cadangan otomatis & pemulihan | Ada | `Data.buatPenyimpanan`: migrasi versi 2, salinan `-cadangan` sebelum impor/hapus, salinan `-rusak-*` untuk data korup, tombol **Cadangan terakhir** |
| Offline-first | Ada | `localStorage`, tanpa server |
| Antrean sinkronisasi | Ada | Antrean pesanan (`wgd-antrean-pesanan-v1`) |
| Deteksi konflik | Sebagian | Upsert per tanggal; tidak ada resolusi konflik bersamaan |
| Cegah duplikat | Ada | `gabungCatatan` menimpa tanggal sama |
| Retry | Ada | Kirim ulang antrean saat halaman dibuka |
| Cadangan/pulihkan | Ada | JSON ekspor/impor |
| Status sinkronisasi | Ada | Tab Sinkron |
| Empty/loading/error state | Ada | Diuji `uji-kosong.py` |
| Konfirmasi tindakan merusak | Ada | `UI.konfirmasi` |
| Bahasa Indonesia | Ada | Seluruh antarmuka |

## Panel pengelola

| Fitur | Status |
|---|---|
| Total mitra, aktif, laporan masuk | Ada |
| Pendapatan & transaksi | Ada |
| Tren pendaftaran/pendapatan | Sebagian (pendapatan ada; pendaftaran belum grafik) |
| Distribusi paket | Ada di Panel Mitra (`perPaket`), belum di panel pengelola |
| Aktivitas terbaru | Sebagian (daftar mitra, belum log audit) |
| Role-based permission | **Belum** (satu peran) |
| Audit log tindakan pengelola | **Belum** |

## Keamanan

| Butir | Status |
|---|---|
| Kata sandi tidak disimpan apa adanya | Ada (PBKDF2 150.000 putaran) |
| Perbandingan waktu-tetap | Ada |
| Sesi bertahan/keluar | Ada, diuji |
| Validasi input impor | Ada |
| Sanitasi URL | Ada (diperbaiki) |
| Least privilege admin | Belum |
| CSP | Belum |

## Kesimpulan

Yang **belum** dan layak dikerjakan lebih dulu: kategori pengeluaran,
pemasok, pemisahan peran pengelola, dan log audit. Stok produk
sudah ada dan diuji; ringkasan usaha berbasis aturan juga sudah ada. Sisanya
sudah ada dan memiliki uji. Tidak ada fitur yang diklaim ada padahal tidak.
