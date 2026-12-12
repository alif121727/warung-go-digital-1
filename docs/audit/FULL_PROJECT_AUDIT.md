# Audit Menyeluruh — Warung Go Digital

Tanggal: 2026-12-09
Ruang lingkup: `warung-go-digital/` (situs, Panel Mitra, aplikasi Pemilik, Panel
Pengelola, server sinkron, PWA, kemasan APK/IPA) dan `uji/`.

Metode: pembacaan kode, penelusuran alur data, render Chromium melalui
Playwright, uji otomatis yang sudah ada, dan pengukuran bobot halaman.
Setiap temuan menyebut bukti berkas/baris. Status diisi apa adanya.

## Ringkasan

| Kode | Tingkat | Temuan | Status |
|---|---|---|---|
| SEC-01 | Tinggi | Tautan pembayaran di halaman menu menerima `javascript:` (XSS tersimpan) | Diperbaiki |
| SEC-02 | Tinggi | Perbandingan kunci server sinkron tidak waktu-tetap | Diperbaiki |
| SEC-03 | Tinggi | `POST /api/pesanan` terbuka tanpa batas laju; 400 pesanan bisa dibanjiri | Diperbaiki |
| SEC-04 | Sedang | `/api/status` membocorkan jumlah laporan tanpa kunci | Diperbaiki |
| SEC-05 | Sedang | Gerbang masuk aplikasi berjalan di peramban (bukan brankas) | Diterima & didokumentasikan |
| SEC-06 | Sedang | Token penerbitan GitHub disimpan di `localStorage` tanpa kedaluwarsa | Terbuka |
| SEC-07 | Rendah | CORS server sinkron bawaan `*` | Terbuka |
| PERF-01 | Sedang | Video pembuka 3,7 MB diunduh saat halaman awal dimuat | Diperbaiki |
| PERF-02 | Sedang | Bobot awal beranda besar karena video | Diperbaiki sebagian |
| UI-01 | Sedang | Bilah tab menu menutupi tombol aksi di layar ≤560 px | Diperbaiki |
| A11Y-01 | Sedang | Tombol tong sampah hanya punya `title`, tanpa nama aksesibel | Diperbaiki |
| A11Y-02 | Rendah | Input berkas `fileImpor` tanpa label | Diperbaiki |
| A11Y-03 | Sedang | Tombol lompat adegan setinggi 6 px | Diperbaiki |
| TEST-01 | Tinggi | Rumus uang tidak punya uji satuan langsung | Diperbaiki (`uji/uji-hitung.py`, 51 uji) |
| FEAT-01 | Sedang | Panel Pengelola belum memisahkan peran (least privilege) | Terbuka |
| FEAT-02 | Info | Sinkronisasi multi-perangkat butuh server dinyalakan | Diterima |
| FEAT-03 | Info | APK/IPA bertanda tangan menunggu rahasia pemilik | Eksternal |
| DATA-01 | Tinggi | Data korup ditimpa diam-diam saat gagal dibaca | Diperbaiki |
| DATA-02 | Sedang | Migrasi skema tidak tersimpan, versi lama terus terbaca | Diperbaiki |
| DATA-03 | Sedang | Kuota penuh diabaikan tanpa pemberitahuan | Diperbaiki |
| FEAT-04 | Sedang | Stok produk & peringatan menipis belum ada | Diperbaiki |
| FEAT-05 | Rendah | Ringkasan usaha hanya angka, tanpa saran yang bisa ditindaklanjuti | Diperbaiki (berbasis aturan) |
| FEAT-06 | Sedang | Utang-piutang tidak tercatat, jatuh tempo mudah terlupa | Diperbaiki (pengingat) |
| FEAT-07 | Tinggi | Penjualan hanya bisa dicatat sebagai angka harian, tanpa keranjang/struk | Diperbaiki |
| FEAT-08 | Sedang | Pengeluaran hanya satu angka, tidak bisa dianalisis per jenis | Diperbaiki |

## Bukti utama

### SEC-01 — XSS tersimpan pada tautan pembayaran
`app/menu.js` menyusun `href` dari data menu yang bisa berasal dari berkas
terbit atau server. Sebelum perbaikan, nilai apa pun diterima, termasuk
`javascript:...`. Perbaikan: fungsi `tautanAman()` hanya meloloskan
`http:`/`https:` dan menambahkan `rel="noopener noreferrer"`. Server sinkron
juga menyaring `tautan` dengan aturan yang sama, sehingga data berbahaya tidak
pernah tersimpan.

### SEC-02 — Perbandingan kunci tidak waktu-tetap
`sinkron/server.mjs` memakai `!==` untuk membandingkan kunci tulis/baca.
Perbandingan itu bisa menjadi oracle waktu. Perbaikan: `kunciCocok()` memakai
`crypto.timingSafeEqual` dengan penyamaan panjang lebih dulu.

### SEC-03 — Pesanan tanpa batas laju
`POST /api/pesanan` memang harus terbuka bagi pelanggan, tetapi sebelumnya
tidak ada batas. Penyimpanan dibatasi 400 pesanan; pengiriman massal bisa
menghapus pesanan asli. Perbaikan: pembatas token per IP (20 permintaan per
10 menit) dan validasi ukuran badan permintaan.

### SEC-04 — Status tanpa kunci
`GET /api/status` mengembalikan `jumlahLaporan` kepada siapa pun. Sekarang
endpoint itu meminta kunci baca/tulis.

### PERF-01 — Video pembuka berebut unduhan awal
`index.html` memuat video pembuka lewat `pembuka.js`. Dulu berkas mulai
diunduh saat elemen dibuat, bersamaan dengan CSS/font/JS. Sekarang `src`
dipasang setelah peristiwa `load` + 350 ms, dan dibatalkan bila pengunjung
menekan "Lewati" lebih dulu. `preload="none"` dipertahankan.

### UI-01 — Bilah tab menu menutupi tombol
Pada 390 px, tombol "Pesan via WhatsApp"/"Lihat Lokasi" membungkus dua baris,
lalu bilah tab dengan `margin-top: -34px` menutupi baris kedua. Perbaikan:
tombol dipaksa sebaris (`flex: 1 1 0; min-width: 0; nowrap`) dan bilah tab
tidak lagi ditarik ke atas (`margin: 14px auto 0`). Diukur ulang lewat
tangkapan layar 390×844.

### TEST-01 — Uang tanpa uji satuan
Uji yang ada memeriksa tampilan, bukan rumus. `uji/uji-hitung.py` kini menguji
`Data.ringkas`, `Data.itemTerlaris`, `Data.perBulan`, `Data.gabungCatatan`,
`Data.bacaLaporan`, `Store.laporanBulanan`, `Store.ringkas`,
`Store.trenPendapatan`, dan `Store.perMetode` dengan angka harapan eksplisit,
termasuk keadaan kosong (tanpa `NaN`).

### DATA-01 — Data korup ditimpa
`Data.buatPenyimpanan.load()` dulu memulai data kosong lalu menyimpan di atas
kunci yang sama bila JSON rusak. Sekarang isi mentah disalin ke
`<kunci>-rusak-<waktu>` lebih dulu, baru data kosong dipakai. Dijaga
`uji/uji-stok.py`.

### DATA-02 — Migrasi tidak tersimpan
`migrasi()` menaikkan `meta.versi` di memori, tetapi `load()` tidak menulis
hasilnya. Akibatnya versi di localStorage tetap 1 dan migrasi dijalankan ulang
tiap muat. Sekarang `load()` memanggil `simpanSegera()` setelah migrasi.

### DATA-03 — Kuota penuh diam
`simpanSegera()` dulu menelan `QuotaExceededError`. Sekarang kegagalan
memancarkan `wgd-penyimpanan-gagal`; aplikasi Pemilik menampilkan pesan agar
pengguna mencadangkan data dan menghapus foto lama.

### FEAT-04 — Stok produk
Stok per item menu (opsional, `null` = belum dilacak), stok minimum, harga
beli, satuan, nilai inventaris, riwayat masuk/keluar/opname. Penjualan
mengurangi stok; mengedit jumlah atau menghapus catatan mengembalikan selisih.
Pencocokan memakai `menuId`, lalu nama yang dinormalkan. Dijaga
`uji/uji-stok.py` (30 uji).

### FEAT-05 — Ringkasan usaha
Kartu "Ringkasan Usaha" di tab Riwayat menghitung laba/pendapatan/pengeluaran
bulan berjalan, stok menipis, dan produk terlaris dari catatan nyata. Saran
memakai aturan sederhana; tidak ada model bahasa, tidak ada ramalan, dan
labelnya menyatakan "dari catatan".

### FEAT-06 — Utang & piutang
Kartu di tab Riwayat mencatat utang saya dan piutang pelanggan, jumlah,
jatuh tempo, catatan, serta status lunas. Total belum lunas dan jumlah yang
lewat tempo tampil di ringkasan. Nilainya **tidak** otomatis mengurangi laba;
itu keputusan pemilik saat mencatat pembayaran. Dijaga `uji/uji-stok.py`.

### FEAT-07 — Kasir cepat
Kartu kasir di tab Catat: ketuk menu, atur jumlah, diskon, pilih metode,
masukkan uang tunai, lihat kembalian, simpan, lalu struk muncul. Penjualan
menambah catatan harian yang sama (`item`, `omzet`, `jumlahTransaksi`) dan
menyimpan struk di `catatan.penjualan[]`. Stok berkurang lewat jalur yang
sudah ada. Dijaga `uji/uji-pos.py` (30 uji).

### FEAT-08 — Kategori pengeluaran
Setiap catatan harian menyimpan satu kategori pengeluaran. Tab Riwayat
menampilkan total bulan berjalan per kategori dengan batang proporsi.
`Data.pengeluaranPerKategori()` adalah satu-satunya perhitungan; catatan
lama tanpa kategori masuk "Lainnya". Dijaga `uji/uji-kategori.py` (19 uji).

## Yang tidak berubah

- Harga layanan (revisi proposal): Hemat Rp 10.000, Premium Rp 45.000,
  Platinum Rp 90.000 — masing-masing per 30 hari; tidak ada paket gratis.
- Alur data lokal (`localStorage`) dan batas peran Pemilik/Pengelola.
- Struktur URL publik dan deployment GitHub Pages.
- Seluruh video cerita dan pembuka yang sudah ada.

## Keterbatasan audit

- Tidak ada pengujian pada perangkat Android/iOS fisik. Kemasan APK/IPA diuji
  lewat tiruan jembatan Capacitor (`uji/uji-native.py`).
- Lighthouse tidak dijalankan; metrik performa diukur dari timing Chromium
  dan `content-length`.
- Uji kontras otomatis memakai ambang WCAG AA pada teks kecil di halaman
  aplikasi; teks besar dan elemen dekoratif tidak diperiksa satu per satu.
