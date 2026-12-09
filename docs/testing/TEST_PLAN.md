# Rencana Pengujian

## Lingkungan

- Linux, Chromium `/usr/bin/chromium`, Playwright (Python sync).
- Server statis: `python3 -m http.server 12000` dari akar repo.
- Node.js hanya untuk `node --check` dan dekode QR (`jsqr`, `pngjs`).
- Python: `playwright`, `pillow`, `numpy`, `edge-tts` (video).

## Cara menjalankan

```bash
cd /workspace/project/warung-go-digital-1
bash jalankan.sh                 # server 12001
# atau untuk uji: python3 -m http.server 12000 &
python3 uji/uji-hitung.py
```

Uji yang membutuhkan data contoh memanggil `Store.muatContoh()` sendiri.
Uji aplikasi Pemilik/Pengelola melewati gerbang dengan `uji/bantu-masuk.py`.

## Matriks uji

| Berkas | Cakupan | Kriteria lulus |
|---|---|---|
| `uji-hitung.py` | Rumus uang: ringkas, item terlaris, per bulan, gabung tanggal, validasi laporan, tren, per metode | Semua angka harapan sama; keadaan kosong tidak menghasilkan `NaN` |
| `uji-masuk.py` | Gerbang, PBKDF2, sesi, kelola akun, migrasi akun lama | 40 uji lulus; tidak ada kata sandi di layar |
| `uji-landing.py` | Beranda: overflow 9 lebar, font, harga, formulir WA, QR | Tidak ada error; QR terdekode |
| `uji-animasi.py` | 13 aturan lapisan gerak | Tidak ada isi tersembunyi tanpa JS; tidak ada geser samping |
| `uji-menu-publik.py` | Menu publik, berkas terbit, QR, tautan aman | 16 uji lulus |
| `uji-pesanan.py` | Pesanan, status, batas 30 menit, antrean | 40 uji lulus |
| `uji-pembuka.py` | Lapisan pembuka, pilihan versi, lewati, Esc | 38 uji lulus |
| `uji-tema-gelap.py` | Empat halaman aplikasi gelap, kontras AA, QR putih | 19 uji lulus |
| `uji-kosong.py` | Empty state semua modul, tanpa `NaN` | 25 uji lulus |
| `uji-fungsional.py` | 8 modul × 11 lebar, CRUD dasar | 88 kombinasi bersih |
| `uji-google.py` | JSON-LD, canonical, meta, FAQ cocok | Semua cocok |
| `uji-dua-aplikasi.py` | Batas kunci penyimpanan Pemilik/Pengelola | Tidak ada kebocoran |
| `uji-sinkron.py` | Kunci baca/tulis, upsert, batas peran | Sesuai aturan |
| `uji-ios.py` | Panduan pasang iPhone/iPad | 7 lebar bersih |
| `uji-logo.py` | 118 uji logo (XML, palet, ukuran, viewBox) | 118 lulus |
| `uji-cerita.py` | Pemotongan video cerita, poster, panggung | Sesuai batas adegan |
| `uji-terbit-otomatis.py` | Pemicu `Store.padaUbah`, antrean 2,5 s | Satu kiriman per perubahan |
| `uji-qr.py` | QR dibuat & didekode ulang | Teks sama |
| `uji-native.py` | Tiruan Capacitor: unduh, bagikan, tombol kembali | Urutan benar |
| `uji-pembuka-apk.py` | Tautan folder di WebView | Kedua tombol membuka halaman |
| `uji-client-id.py` | Meta Google Client ID | Terbaca, tidak ditimpa |
| `uji-hp.py` | Tampilan ponsel | Target sentuh, tabel kartu |
| `uji-tata-letak.py` | Sidik jari tata letak | Posisi elemen sama |
| `uji-gerak-ringan.py` | Kurangi gerak | Tidak ada animasi, isi tampil |
| `uji-pwa.py` | Manifest, service worker | Terdaftar, offline |
| `uji-playstore.py` | Ukuran tangkapan 1080×1920 | Tepat |
| `uji-akar.py` | Situs disajikan dari akar domain | Rute & tautan benar |

## Uji manual (tidak bisa diotomatiskan penuh)

1. Pindai QR menu dengan kamera ponsel sungguhan.
2. Pasang APK di Android dan buka aplikasi Pemilik.
3. Pasang situs ke layar utama iPhone lewat Safari.
4. Dengar notifikasi pembayaran pada perangkat nyata.
5. Putar video promosi di VLC dan ponsel; periksa suara & subtitle.

## Di luar lingkup

- Beban banyak pengguna bersamaan (tidak ada backend produksi).
- Keamanan fisik perangkat.
- Kepatuhan hukum/perpajakan.
- Uji pada Safari/Firefox nyata (hanya Chromium yang tersedia).
