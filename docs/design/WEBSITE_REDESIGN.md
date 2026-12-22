# Redesign Website — Catatan Perubahan

Tanggal: 2026-12-18
Baseline: `936d34e`
Status: **PARTIAL** — fondasi direktori, pencarian menu, dan harga server selesai;
redesign mendalam panel Pengelola/Intelligence belum dikerjakan.

## Yang berubah

### 1. Halaman direktori publik `jelajah.html`

Halaman baru untuk calon pelanggan, mengikuti prinsip referensi: hero gelap
hangat, judul besar, satu CTA, lalu pemilihan yang konkret.

- Hero: “Warung lokal, *lebih mudah* ditemukan.” + CTA “Cari warung” dan
  “Daftarkan warung Anda”.
- Pencarian nama/kategori/alamat, chip kategori, hitungan hasil.
- Kartu warung: nama, kategori, alamat, jam buka/tutup (bila diisi), layanan,
  tautan menu. Tanpa rating, jarak, estimasi antar, atau stok karangan.
- Empty state jujur bila belum ada warung menerbitkan menu.
- Sumber data: `menu/index.json` (manifest). Isinya **kosong** di repositori;
  pemilik/pengelola menambah entri hanya setelah menu benar-benar terbit.
- Tema gelap, tanpa animasi berat, `prefers-reduced-motion` dihormati.

### 2. Navigasi landing

- Tautan **Jelajahi** di navigasi desktop, menu seluler, dan footer.
- CTA sekunder hero berubah dari “Lihat 3 paket” menjadi **“Jelajahi Warung”**;
  paket tetap ada di navigasi dan bagian `#layanan`.
- Tidak ada bagian landing yang dihapus atau diubah tata letaknya.

### 3. Pengalaman pelanggan `app/menu.html`

- **Pencarian menu** dan **chip kategori**; hasil kosong menawarkan
  “Bersihkan saringan”.
- **Keranjang bertahan** di `localStorage` (`wgd-keranjang-v1`) per warung,
  dibersihkan setelah pesanan dikirim; nama menu yang sudah tidak ada dibuang.
- **Cara ambil pesanan**: makan di tempat / bawa pulang / antar (antar hanya
  muncul bila warung mencantumkannya).
- **Bilah keranjang** disembunyikan di tab Bayar agar tidak menutupi formulir.
- Total dari server dipakai bila tersedia; bila berbeda, pelanggan melihat
  “Total dikonfirmasi server”.
- `select` gaya gelap, target sentuh chip ≥ 40 px.

### 4. Harga pesanan dihitung server (C-03)

- `POST /api/pesanan` dan `POST /api/v1/tenant/:id/pesanan` mengambil harga dari
  daftar menu warung bila tersedia.
- Nama menu yang tidak ada **ditolak 400**; harga kiriman klien diabaikan.
- Bila server belum punya menu sama sekali, pesanan tetap diterima tetapi
  ditandai `hargaSumber: "klien"` dan pemilik melihat lencana
  **“Harga belum diverifikasi server”**.
- `layanan` disimpan dan ditampilkan di kartu pesanan pemilik.
- Status `lunas`/`batal` tetap hanya bisa diubah pemilik.

### 5. Penerbitan menu

- `app/app.js` dan `app/terbit.js` menulis `layanan` (bawaan
  `['makan','bungkus']`) ke berkas menu.
- Server menyaring `layanan` ke nilai sah dan menyimpannya.

### 6. PWA

- `sw.js` naik ke `wgd-v42`; `jelajah.html/css/js` dan `menu/index.json`
  masuk cache inti.

## Yang dipertahankan

- Seluruh halaman dan modul lama: landing, unduh, privasi, Panel Mitra,
  Pemilik, Pengelola, menu publik, sinkron, APK.
- Harga paket Rp 10.000 / 45.000 / 90.000, isi paket, dan nomor WhatsApp.
- Laporan mingguan, panduan 4 langkah, kuitansi/struk, font lokal.
- Logo, maskot, video cerita/pembuka, dan lapisan gerak `ax-`/`fx-`.
- Aturan keamanan: kunci baca tidak menulis, isolasi tenant, status pesanan
  hanya pemilik, `localStorage` bukan sumber kebenaran lintas perangkat.

## Yang belum dikerjakan

| Hal | Alasan |
|---|---|
| Redesign mendalam panel Pengelola & Intelligence | Belum ada kebutuhan visual baru yang terverifikasi; panel sudah punya rekap, audit, tenant, dan CSV |
| Halaman status pesanan pelanggan | Butuh endpoint publik baru + token pesanan; belum ada desain kontrak |
| Checkout marketplace penuh (ongkir, alamat, pembayaran digital) | Butuh backend pembayaran dan keputusan bisnis |
| Skeleton loading standar | Komponen lama memakai teks “Memuat…”; belum perlu |
| Denah/meja interaktif seperti referensi | Warung Go Digital tidak punya data meja/denah; membuatnya berarti data palsu |

## Berkas

Baru: `jelajah.html`, `jelajah.css`, `jelajah.js`, `menu/index.json`,
`uji/uji-jelajah.py`, `uji/uji-shopper.py`, `uji/uji-harga-pesanan.py`,
`scripts/ukur-perf.py`, `scripts/tangkap-redesign.py`.

Diubah: `index.html`, `app/menu.html`, `app/menu.js`, `app/app.js`,
`app/terbit.js`, `app/styles.css`, `bersama/pesanan.js`, `pemilik/app.js`,
`sinkron/server.mjs`, `sw.js`, `styles.css`, `sitemap.xml`.
