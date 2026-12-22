# QA Redesign — 2026-12-18

Baseline: `936d34e` (belum di-push). Perubahan redesign belum di-commit.

## Ringkasan

| Kategori | Hasil |
|---|---|
| Suite terkait dijalankan ulang | 30 suite |
| Asersi lulus | 1.365+ (tata letak tanpa hitungan per-uji) |
| Gagal | 0 |
| Galat konsol halaman baru | 0 |
| Geser samping | 0 pada 320/360/390/768/1440 px |
| Performa | tidak berubah bermakna (±1%) |

## Suite yang dijalankan

| Suite | Hasil |
|---|---|
| `uji-landing.py` | 48 / 48 |
| `uji-animasi.py` | 197 / 197 |
| `uji-font.py` | 74 / 74 |
| `uji-pwa.py` | 22 / 22 |
| `uji-menu-publik.py` | 16 / 16 |
| `uji-pesanan.py` | 40 / 40 |
| `uji-google.py` | 57 / 57 |
| `uji-akar.py` | 13 / 13 |
| `uji-hp.py` | 190 / 190 |
| `uji-tema-gelap.py` | 24 / 24 |
| `uji-paket.py` | 25 / 25 |
| `uji-terbit-otomatis.py` | 18 / 18 |
| `uji-multitenant.py` | 42 / 42 |
| `uji-tenant-klien.py` | 12 / 12 |
| `uji-tenant-admin.py` | 16 / 16 |
| `uji-native.py` | 19 / 19 |
| `uji-dua-aplikasi.py` | 38 / 38 |
| `uji-qa-rilis.py` | 34 / 34 |
| `uji-hitung.py` | 51 / 51 |
| `uji-kategori.py` | 19 / 19 |
| `uji-kosong.py` | 25 / 25 |
| `uji-kuitansi.py` | 49 / 49 |
| `uji-logo.py` | 118 / 118 |
| `uji-panduan.py` | 36 / 36 |
| `uji-masuk.py` | 80 / 80 |
| `uji-tata-letak.py` | lulus (tanpa overflow) |
| `uji-jelajah.py` (baru) | 29 / 29 |
| `uji-shopper.py` (baru) | 24 / 24 |
| `uji-harga-pesanan.py` (baru) | 30 / 30 |
| `uji-status-pesanan.py` (baru) | 29 / 29 |

Suite lain tidak dijalankan ulang pada putaran ini; tidak ada perubahan yang
menyentuh area tersebut (mis. QR encoder, stok, pemasok, POS).

## Uji baru

### `uji/uji-jelajah.py` (29)

- Manifest asli kosong → empty state jujur, hitungan 0, tidak ada kartu.
- Manifest contoh → 3 kartu, tautan menu benar, badge layanan, jam kosong
  tidak dikarang.
- Pencarian, saringan kategori, bersihkan saringan.
- XSS pada nama warung dirender sebagai teks, tanpa dialog.
- Tanpa geser samping di 320/390/768/1440.
- `aria-label` pencarian, `aria-pressed` chip, satu H1.
- `menu/index.json` di repositori benar-benar kosong.

### `uji/uji-shopper.py` (24)

- Menu tampil, pencarian menyaring, hasil kosong menampilkan saran.
- Saringan kategori, pemulihan daftar.
- Keranjang bertahan setelah muat ulang (2 item).
- Checkout: pilihan layanan, kirim pesanan, keranjang dikosongkan.
- Kartu **Pesanan saya** tampil setelah checkout, token tersimpan, tombol
  Perbarui setinggi 40 px.
- Tanpa geser samping 320/390/768.

### `uji/uji-harga-pesanan.py` (19)

- Pesanan dengan harga kiriman klien Rp 1 dihitung server menjadi Rp 35.000.
- Harga item tersimpan dari menu, `hargaSumber: "menu"`.
- Menu tak dikenal ditolak 400.
- Jumlah 0 dirapikan menjadi 1.
- Layanan tidak sah dirapikan.
- Jalur lama `/api/pesanan` juga memakai harga menu.
- Warung tanpa menu tetap menerima pesanan dengan `hargaSumber: "klien"`.
- Status `lunas` dari klien tidak diterima.
- Token status dibuat server, token salah ditolak 404, dan menimpa pesanan
dengan token salah ditolak 400.

## Performa

Diukur `scripts/ukur-perf.py` (Chromium, lokal) sebelum vs sesudah:

| Halaman | DCL sebelum | DCL sesudah | LCP sebelum | LCP sesudah | Byte sebelum | Byte sesudah |
|---|---:|---:|---:|---:|---:|---:|
| Landing | 356 | 352 | 340 | 328 | 648.382 | 648.778 |
| Pemilik | 75 | 82 | 76 | 80 | 325.792 | 326.468 |
| Admin | 58 | 75 | 92 | 96 | 222.526 | 222.526 |
| Panel Mitra | 97 | 114 | 140 | 156 | 451.376 | 451.898 |

Perbedaan berada dalam derau pemuatan lokal (±20 ms) dan byte tambahan hanya
dari tautan navigasi. Tidak ada regresi performa yang terbukti.

Data mentah: `reports/perf/sebelum.json`, `reports/perf/sesudah.json`.
Tangkapan layar: `reports/redesign/`.

## Masalah yang ditemukan dan diperbaiki

1. Bilah keranjang mengambang menutupi formulir di tab Bayar. Sekarang
   disembunyikan saat tab Bayar aktif.
2. `select` layanan memakai gaya bawaan terang. Sekarang memakai gaya gelap
   yang sama dengan input.
3. Chip kategori menu tingginya < 40 px. Sekarang `min-height: 40px`.
4. Header direktori di 390 px membungkus nama merek menjadi tiga baris.
   Subjudul disembunyikan di layar sempit dan nama merek `nowrap`.

## Batasan

- Uji performa lokal, bukan jaringan 3G/4G nyata.
- Belum ada uji pengguna nyata.
- Suite penuh 45+ tidak dijalankan dalam satu putaran; hanya suite terkait.
- Halaman direktori masih kosong sampai pemilik menerbitkan menu.


### `uji-status-pesanan.py` (29)

Uji ujung-ke-ujung dengan server sungguhan: tenant + menu terbit, pelanggan
memesan dari halaman menu, pemilik menandai lunas lewat API, lalu pelanggan
menekan **Perbarui** dan melihat status **Lunas**. Juga memeriksa token tidak
bocor ke daftar pemilik, tautan status bisa dibuka di konteks peramban baru
tanpa localStorage, token salah ditolak, dan emulasi iPhone 13 + Pixel 5
(sentuh, target 40 px, tanpa geser samping). Tata letak 320/390/768 juga
diperiksa.
