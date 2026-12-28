# Catatan Rilis — Audit, Perbaikan, dan Video Promosi

Tanggal: 2026-12-09
Cabang kerja: `main` (perubahan belum di-push kecuali diminta)
Versi APK tidak berubah (`apk/package.json` tetap).

## Ringkasan

Rilis ini tidak menambah fitur besar, tetapi menutup temuan keamanan dan
aksesibilitas, memperbaiki performa pemuatan, menambah uji rumus uang, dan
menghasilkan video promosi 1080p.

## Perubahan

### Keamanan

- Tautan pembayaran menu hanya menerima `http`/`https`.
- Perbandingan kunci server sinkron waktu-tetap.
- Pembatas laju pesanan publik.
- `/api/status` meminta kunci.

### Performa

- Video pembuka diunduh setelah `load`; transfer awal 16,11 MB → 2,43 MB.
- Tidak ada lagi `ERR_ABORTED` pada pemuatan awal.

### Aksesibilitas

- Nama aksesibel tombol tong sampah.
- Label input berkas impor.
- Area tekan tombol lompat adegan diperluas.

### Tampilan

- Bilah tab menu tidak lagi menutupi tombol aksi di layar ≤560 px.

### Bahan Play Store

- `buat-aset-playstore.py` diperbarui: memakai Chromium sistem, membuat akun
  contoh lebih dulu (aplikasi kini bergerbang akun), menyembunyikan panduan
  awal, dan menggulir ke atas sebelum memotret.
- `playstore/feature-graphic-1024x500.png` memakai lambang baru dengan palet
  merek; labelnya kini selebar teks agar tidak terpotong.
- Lima tangkapan layar 1080×1920 dibuat ulang dari antarmuka terbaru.

### Pengujian

- `uji/uji-hitung.py` — 51 uji rumus uang.
- Perbaikan uji yang bergantung urutan.

### Media

- Video promosi utama ±86 detik, 1920×1080, 30 fps.
- Potongan 16:9 ±18 detik dan vertikal 1080×1920.
- Storyboard, naskah, subtitle, kredit musik, catatan produksi.

## 2026-12-12 — paket revisi proposal

- Paket layanan menjadi **Hemat Rp 10.000**, **Premium Rp 45.000**, dan
  **Platinum Rp 90.000**, semuanya untuk **30 hari**. Tidak ada paket gratis.
- Landing: kartu paket, tabel fitur, formulir, FAQ, JSON-LD, target, dan footer
  diselaraskan. Langganan bulanan Rp 15.000 dihapus.
- Panel Mitra: harga paket, pilihan paket, transaksi, dan laporan memakai
  paket baru; data lama `Gratis`/`Plus` dimigrasikan ke `Hemat`/`Platinum`.
- Uji baru `uji/uji-paket.py` **25/25**; total sesi **642 lulus, 0 gagal**.
- Cache service worker **wgd-v33**.

## Verifikasi

Lihat `docs/testing/TEST_RESULTS.md` dan `reports/audit-web.json`.
Ringkas: 0 galat konsol, 0 permintaan gagal, 0 overflow 320–1920 px,
25/25 uji paket, 51/51 uji hitung lulus, dan seluruh uji inti lulus.

## Catatan deploy

- GitHub Pages tetap menyajikan `warung-go-digital/`.
- `sw.js` `VERSI` dinaikkan bila aset berubah banyak.
- Jangan menimpa situs live sebelum build lokal lulus.
- Video promosi disimpan di `media/`, bukan di folder situs, jadi tidak
  menambah bobot situs.

## Diketahui belum

- Stok produk & peringatan stok menipis.
- Kategori pengeluaran.
- Peran pengelola terpisah + log audit.
- Token penerbitan GitHub belum bisa dibatasi ke sesi.

## Tambahan 2026-12-10 — operasional & multi-tenant

- Pemasok, pembelian, dan saran restock dari stok minimum.
- Log audit lokal untuk pemilik dan pengelola.
- Pelanggan tetap + poin loyalitas dari kasir (1 poin / Rp10.000).
- Fondasi API multi-tenant di `sinkron/server.mjs` dengan kunci dan berkas
  terpisah per tenant; jalur lama tetap.
- Developer Center internal di `warung-go-digital/dev/` dengan ekspor
  diagnostik aman (tanpa data pelanggan/kunci).
- Skema localStorage **v4**; `sw.js` cache **wgd-v33**.
- Uji: **642 lulus, 0 gagal** pada sesi ini.
- **Multi-outlet** tersedia di aplikasi Pemilik; backend produksi belum
  dideploy. Menu/pesanan lewat tenant v1 sudah per outlet.

## 2026-12-12 — multi-outlet & video paket baru

- **Multi-outlet** di aplikasi Pemilik: outlet tambahan di `db.outlets[]`,
  pemilih outlet di bilah atas, catatan/menu/stok terpisah per outlet.
- Laporan membawa `indukId` dan `outletId`; admin menampilkan induk usaha.
- Server tenant menyimpan laporan per `warung.id` dan menu per outlet
  (`GET /api/v1/tenant/<id>/menu?id=<warungId>`).
- Uji baru `uji/uji-multi-outlet.py` **26/26**; regresi terkait lulus
  (`uji-stok` 37, `uji-hp` 190, `uji-multitenant` 42, `uji-pesanan` 40).
- Video promosi dirender ulang dengan paket Hemat/Premium/Platinum:
  utama **85,95 dtk**, pendek **17,93 dtk**, vertikal **1080×1920**.
- Cache service worker **wgd-v34**.


## 16. Sesi masuk APK & kunci tanda tangan (2026-12-12)

- Opsi **"Tetap masuk di perangkat ini (30 hari)"** pada layar masuk; bila
  dilepas, sesi 12 jam. Kata sandi tidak pernah disimpan.
- **Kredensial bebas:** nama pengguna 1–40 karakter dan kata sandi 1–128
  karakter, tanpa aturan campur huruf/angka. PBKDF2-SHA256 tetap dipakai;
  akun pertama bisa dibuat langsung dari layar masuk.
- Nama pengguna terakhir diisi otomatis; kolom kata sandi selalu kosong.
- Alur kerja APK menyimpan `~/.android/debug.keystore` lewat `actions/cache`
  saat kunci rilis belum diisi, supaya tanda tangan tidak berubah tiap build.
- Untuk rilis nyata, isi `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASS`,
  `ANDROID_KEY_ALIAS`, dan `ANDROID_KEY_PASS` dari `apk/buat-kunci.sh`.
- `uji/uji-masuk.py` **76/76** lulus; `uji-hp` 190/190 dan `uji-tema-gelap` 19/19 tetap hijau.
- Cache service worker **wgd-v39**.


## 17. Rilis 1.4.3 — login bebas & APK baru (2026-12-13)

- Versi aplikasi dinaikkan ke **1.4.3** agar workflow membuat rilis baru dan
  tidak melewati lampiran APK karena rilis lama sudah punya aset.
- APK `v1.4.3`: **4.541.636 byte (4,33 MB)**, SHA-256
  `5dca73a203fcbfef4f66a2368d952b1d678ddaa3f4fde4c9eb10b8e86fb72da0`.
- IPA `ios-v1.4.3`: **854.067 byte (0,81 MB)**, SHA-256
  `38bc3542965622cd6f194dbb50b0135566cec3ee14bc4eaeeb691dcb45999b66`.
- APK memuat login kredensial bebas, akun pertama dari layar masuk, dan sesi
  30 hari; sudah diperiksa langsung dari `assets/public/bersama/masuk.js`.
- Cache service worker **wgd-v39**.


## 18. Rilis 1.4.4 — penguatan login (2026-12-13)

- Token Google diverifikasi ke `oauth2.googleapis.com/tokeninfo`; tidak ada
  lagi fallback ke akun pertama seperan.
- PBKDF2 akun baru **310.000 putaran**; akun lama 150.000 dinaikkan otomatis
  saat login berhasil.
- Pembatasan percobaan: 5 gagal → 30 detik, 10 gagal → 5 menit.
- Sesi terikat `akunId` + `versi`; akun yang dihapus atau kata sandinya diganti
  tidak bisa memakai sesi lama.
- APK `v1.4.4`: **4.543.396 byte (4,33 MB)**, SHA-256
  `a6aec8be6e22b0bb3005025276e0d3015bc927f4372e229f5ad7111b20facefc`.
- IPA `ios-v1.4.4`: **855.424 byte (0,81 MB)**, SHA-256
  `01ecff58fbbbe5db7ffdede650c11a5bf3fda87df5f7f7c16ae59d0c580b2a5e`.
- APK diperiksa memuat `masuk.js` dengan penanda 310000, `verifikasiGoogle`,
  `Terlalu banyak percobaan`, `sesiVersi`, dan `sandiIterasi`.
- Cache service worker **wgd-v39**.
- **Masih BLOCKED:** akun lintas perangkat dan pemulihan kata sandi lewat
  surel. Keduanya butuh backend akun/layanan surel; jangan diklaim selesai.


## 19. Rilis 1.4.5 — dasbor analitik Pemilik & Pengelola (2026-12-18)

- Aplikasi Pemilik mendapat tab **Dasbor**: omzet/laba hari ini, tren
  pendapatan 7/14/30 hari, donat pengeluaran per kategori, menu terlaris,
  saran berbasis aturan, serta status penyimpanan/sinkron/cadangan.
- Dasbor Pengelola (tab Ringkasan) memakai kartu kaca, grafik area halus,
  donat kontribusi omzet, peringkat mitra, dan feed aktivitas.
- Tema gelap dan palet hitam-hijau-amber-krem tetap dipakai; kotak QR tetap
  putih agar dapat dipindai.
- Tab bawah Pemilik menjadi 8 (Dasbor, Catat, Pesanan, Menu, Riwayat, Kirim,
  Warung, Sinkron); tab Catat dan kasir tidak dihapus.
- APK `v1.4.5`: **4.773.762 byte (4,55 MB)**, SHA-256
  `3bb8e7f4825506d5acf9cda8f87ba5b8b81403acf01ca1a2df180f6989ebfb9b`.
- IPA `ios-v1.4.5`: **1.082.045 byte (1,03 MB)**, SHA-256
  `c3957293c4229cdd157a03bb7b71feeab5199e0d736f47d2fd646e0d419200cd`.
- Cache service worker **wgd-v47**.


## 20. Rilis 1.4.6 — target dan aktivitas di Dasbor Pemilik (2026-12-18)

- Kartu **Target bulan ini**: target omzet bisa diatur, progres tampil sebagai
  bilah dan persentase; disimpan di `warung.targetBulanan` dan tidak mengubah
  laporan.
- Panel **Catatan terbaru** menampilkan empat catatan terakhir beserta omzet,
  jumlah transaksi, dan pengeluaran.
- Tombol **Cadangkan** dan **Atur sinkron** tersedia di kartu status sistem.
- APK `v1.4.6`: **4.774.902 byte (4,55 MB)**, SHA-256
  `3882385583999d6061b22cdfbb47d53e28fb37c9d71ee5acd5d3448e60772615`.
- iPhone sengaja tidak diubah pada rilis ini; tautan IPA tetap `ios-v1.4.5`.
- Cache service worker **wgd-v48**.

## 21. Tampilan web desktop — sidebar dan kartu kaca (2026-12-18)

- Layar >=1080 px pada `pemilik/` dan `admin/` memakai sidebar kiri, bilah atas
  dengan pencarian cepat, kanvas biru-hijau, dan kartu kaca terang seperti
  panel admin acuan.
- HP dan APK tetap memakai tema gelap dan tabbar bawah; tidak ada perubahan
  perilaku di layar sempit.
- Sidebar memakai `data-side-tab` agar tidak bentrok dengan `data-tab` milik
  tabbar. Pencarian cepat memakai `Inti.cariCepat(TAB, pindah)`.
- Cache service worker dinaikkan ke `wgd-v49`.
- `uji-dasbor.py` diperluas menjadi **53 uji** (sidebar, pencarian, tabbar
  tersembunyi di desktop).

## 22. Tampilan situs publik — kerangka dasbor (2026-12-18)

- Landing `warung-go-digital/index.html` kini memakai kerangka dasbor seperti
  panel admin acuan: sidebar kiri gelap (10 tautan, akun, CTA), bilah atas gelap
  dengan pencarian bagian situs, kanvas putih-hijau, dan kartu kaca.
- Hero memakai jendela dasbor (sidebar mini, metrik, grafik) menggantikan mockup
  ponsel; metrik mobile tetap tiga kolom.
- Bagian `#inovasi`, `#maskot`, `#target`, dan `#cerita` mengikuti kanvas terang;
  yang tetap gelap hanya sidebar, footer, dan kartu aksen "Warung Go".
- Sidebar dan pencarian hanya muncul >=1080 px. Di bawah itu topbar lama
  (logo + burger + panel menu) tetap dipakai, tanpa geser samping.
- Hero ditumpuk pada 1080–1280 px agar dasbor tidak terjepit oleh sidebar.
- `uji-landing.py` diperluas menjadi **55 uji** (sidebar, pencarian, kartu
  dasbor). Cache service worker dinaikkan ke `wgd-v50`.
- APK/IPA tidak berubah pada rilis tampilan ini.

## 23. Video pembuka dihapus (2026-12-18)

- Lapisan video intro di beranda dihapus; pengunjung langsung melihat hero.
- Berkas `bersama/pembuka.css`, `bersama/pembuka.js`, `video/pembuka.mp4`,
  `video/pembuka-hd.mp4`, `video/pembuka.jpg`, `video-sumber-pembuka.mp4`,
  `buat-video-pembuka.py`, dan `uji/uji-pembuka.py` dihapus.
- Penahanan video cerita selama intro di `bersama/cerita.js` ikut dihapus;
  video cerita kembali diputar hanya saat adegannya terlihat.
- Cache service worker dinaikkan ke `wgd-v51`; daftar cache inti tidak lagi
  memuat aset pembuka.
- `uji/uji-animasi.py`, `uji/uji-cerita.py`, dan `uji/uji-gerak-ringan.py`
  disesuaikan karena tidak ada lagi lapisan yang perlu dilewati.

## 24. Logo baru & rilis 1.5.1 (2026-12-28)

### Lambang

- Lambang baru: tenda warung bergerigi, papan jendela putih, panah oren menembus
  atap, konter hitam. Menggantikan lambang "jendela QR" sebelumnya.
- Palet tetap: oren `#f7871b`, oren terang `#ffc061`, hitam `#111111`, putih.
- Gagasan, geometri, aturan pakai, dan cara regenerasi di `docs/design/LOGO.md`.

### Aset

- `buat-logo.py` menggambar ulang semua SVG/PNG: lambang, bilah, mono satu
  warna (`currentColor`), versi putih, tumpuk, dan lockup horizontal.
- `ikon/` diperbarui: `ikon-192`, `ikon-512`, `ikon-maskable-512`,
  `apple-touch-icon`, plus `lambang-android-512.png` (lambang transparan).
- Ikon Android adaptif, ikon bulat, dan splash memakai lambang transparan itu
  dengan latar oren merek; warna lama kuning `#f5a524` dan hijau `#0d1a12`
  diganti `#f7871b` dan `#071a17`.
- Header situs publik, aplikasi Pemilik, Panel Pengelola, dan layar pembuka APK
  memakai lambang yang sama. Lambang di HTML disalin otomatis oleh
  `sinkron_lambang_html()` (penanda `<!--LAMBANG:MULAI-->`).
- Layar pembuka APK kini menampilkan ikon aplikasi asli, bukan lambang putih.

### Versi

- `1.4.6` → `1.5.0`: logo baru di seluruh kanal. Rilis APK/IPA dibuat CI.
- `1.5.1`: perbaikan ikon Android (lambang penuh + warna merek).
- APK 1.5.1: 4.664.848 byte (4,45 MB), SHA-256
  `9b9f90d173526545bf8acaa78bf6ce42efac69f18c00950c36174ee0b8f6b13a`.
- IPA 1.5.1: 1.016.431 byte (0,97 MB), SHA-256
  `5cf30b3ba5d82bf56963ec1161ca0047e9b93e1606418d9a7aa65e49774b65cb`.

### Bahan Play Store

- `buat-aset-playstore.py` diperbarui: memakai Chromium sistem, membuat akun
  contoh lebih dulu (aplikasi kini bergerbang akun), menyembunyikan panduan
  awal, dan menggulir ke atas sebelum memotret.
- `playstore/feature-graphic-1024x500.png` memakai lambang baru dengan palet
  merek; labelnya kini selebar teks agar tidak terpotong.
- Lima tangkapan layar 1080×1920 dibuat ulang dari antarmuka terbaru.

### Pengujian

- `uji-logo.py` diperluas menjadi 119 pemeriksaan: berkas SVG/PNG, palet,
  rasio panah, mono satu warna, dan lambang bilah.
- `uji-landing.py` membaca versi dari `apk/package.json`, jadi tautan unduhan
  tidak perlu disunting tiap rilis.
- Uji lain tetap hijau: landing 55, HP 190, PWA 22, tema gelap 24, audit 13,
  native 19, QA rilis 34.
