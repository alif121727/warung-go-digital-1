# Audit Performa

Alat: Chromium via Playwright, `content-length` respons, Navigation Timing,
dan `largest-contentful-paint`. Bukan Lighthouse; angka bersifat lokal
(server `python3 -m http.server`, tanpa jaringan 4G), jadi gunakan untuk
membandingkan **sebelum/sesudah**, bukan sebagai skor absolut.

## Hasil terukur (2026-12-09)

| Halaman | Transfer awal | LCP | Galat konsol | Permintaan gagal |
|---|---|---|---|---|
| Beranda | 2,43 MB | 212 ms | 0 | 0 |
| Unduh | 0,53 MB | 79 ms | 0 | 0 |
| Privasi | 0,23 MB | 29 ms | 0 | 0 |
| Panel Mitra | 0,90 MB | 30 ms | 0 | 0 |
| Pemilik | 0,17 MB | 68 ms | 0 | 0 |
| Pengelola | 0,14 MB | 50 ms | 0 | 0 |

Sebelum perbaikan, beranda menarik **16,11 MB** dan memunculkan dua
`ERR_ABORTED` untuk `video/pembuka-hd.mp4`. Penyebabnya: elemen video mulai
mengunduh saat halaman dibangun, bersamaan dengan CSS/font/JS.

## Perbaikan yang dikerjakan

### 1. Video pembuka ditunda

`index.html` tidak lagi menaruh `src` pada `<video id="pembukaVideo">`.
`bersama/pembuka.js` memilih versi (ringan/HD) dan memasang `src` setelah
`load` + 350 ms; bila pengunjung menekan "Lewati" lebih dulu, unduhan
dibatalkan. `preload="none"` dipertahankan agar peramban tidak menebak.

Dampak: transfer awal turun dari 16,11 MB ke 2,43 MB; tidak ada lagi
permintaan yang dibatalkan.

### 2. Dua versi video menurut koneksi

- `pembuka.mp4` 3,7 MB, CRF 28, 480 kb/s.
- `pembuka-hd.mp4` 7,0 MB, CRF 20, 900 kb/s.

`pembuka.js` memilih versi ringan bila `saveData`, `effectiveType` 2g/3g,
`downlink` < 1,5 Mb/s, atau Network Information API tidak ada. Bila HD gagal,
versi ringan dicoba.

### 3. Video cerita tidak masuk cache inti

Service worker hanya menyimpan poster. Enam mp4 (±3,7 MB) baru masuk cache
aset saat benar-benar diputar. Ini menjaga instalasi PWA tetap ringan.

### 4. Strategi cache

- `sw.js` selalu dicek ke jaringan (`updateViaCache: 'none'`).
- HTML/CSS/JS/JSON: jaringan-dulu; cache hanya saat offline.
- Gambar/ikon: stale-while-revalidate.

## Sisa pekerjaan performa

| Peluang | Perkiraan dampak | Catatan |
|---|---|---|
| Self-host font | Menghapus 2 koneksi pihak ketiga | Perlu mengunduh WOFF2 + lisensi |
| Poster video AVIF/WebP | Poster saat ini JPG | Kecil, tetapi mudah |
| `content-visibility: auto` pada bagian bawah | Mengurangi biaya layout awal | Uji tata letak ulang |
| Batasi `pembuka.mp4` hanya bila layar ≥720p | Menghemat kuota HP kecil | Perlu uji pengalaman |
| Preload font utama | Mengurangi FOUT | Risiko render-blocking |

## Kesimpulan

Jalur render awal sudah bersih: tidak ada video besar, tidak ada permintaan
gagal, dan LCP lokal di bawah 250 ms. Bobot total situs tetap besar karena
video memang isi utama, tetapi sekarang diunduh sesuai kebutuhan dan koneksi.
