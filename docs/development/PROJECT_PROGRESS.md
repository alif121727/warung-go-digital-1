# Catatan Kemajuan Proyek

## Kondisi awal yang ditemukan

- Situs + tiga aplikasi (`app/`, `pemilik/`, `admin/`) sudah berjalan.
- 28 berkas uji Playwright sudah ada dan sebagian besar lulus.
- Video cerita & pembuka sudah ada.
- Belum ada dokumentasi audit, sistem desain, rencana uji, atau video promosi
  mandiri.
- Beberapa masalah keamanan dan aksesibilitas belum tertutup.
- Narasi video yang sedang disiapkan menyebut fitur yang belum ada.

## 2026-12-09 — sesi audit, perbaikan, dan produksi video

### 1. Audit

- Membaca struktur repo, alur data, gerbang masuk, server sinkron, kemasan
  APK/IPA.
- Menjalankan `scripts/quality-check/audit-web.py` pada 6 halaman × 7 lebar.
- Menemukan 15 temuan; 10 diperbaiki, 5 didokumentasikan sebagai pekerjaan
  berikutnya/eksternal.

### 2. Perbaikan keamanan

- `tautanAman()` untuk tautan pembayaran menu (XSS).
- `timingSafeEqual` pada server sinkron.
- Pembatas laju `POST /api/pesanan`.
- Kunci wajib pada `/api/status`.

### 3. Perbaikan aksesibilitas

- `aria-label` tombol tong sampah.
- `aria-label` input berkas impor.
- Area tekan tombol lompat adegan diperluas.

### 4. Perbaikan performa

- Video pembuka tidak lagi diunduh saat parse.
- Transfer awal beranda 16,11 MB → 2,43 MB; 0 permintaan gagal.

### 5. Perbaikan UI

- Bilah tab menu tidak lagi menutupi tombol aksi di 390 px.

### 6. Pengujian

- Menambah `uji/uji-hitung.py` (51 uji rumus uang).
- Memperbaiki uji yang bergantung urutan.
- Menjalankan seluruh rangkaian uji (hasil di `docs/testing/TEST_RESULTS.md`).

### 7. Video promosi

- Pipeline baru: `capture-shots.py` → `studio.html` → `music.py` →
  `build-video.py`.
- 8 adegan, 86 detik, 1920×1080, 30 fps, narasi Indonesia, musik orisinal.
- Potongan 16:9 ±18 detik dan vertikal 1080×1920.
- Memperbaiki 5 bug produksi (judul bertabrakan, tata letak vertikal, klaim
  stok, tab menu, FPS).

### 8. Dokumentasi

- `docs/audit/` (9 berkas), `docs/design/` (6), `docs/testing/` (4),
  `docs/development/`, `docs/release/`.
- `reports/IMPLEMENTATION_REPORT.md`, `reports/FINAL_REPORT.md`.
- `media/promotional-video/` (storyboard, naskah, subtitle, kredit, catatan).

## Status terhadap 13 syarat selesai

| # | Syarat | Status |
|---|---|---|
| 1 | Audit proyek | Selesai |
| 2 | Masalah kritis ditangani | Selesai untuk Tinggi; Sedang sebagian |
| 3 | Situs didesain ulang | Identitas yang ada dipertahankan & dirapikan; bukan desain ulang total |
| 4 | Aplikasi mobile diperbaiki | Perbaikan a11y/UX; stok, utang-piutang, ringkasan sudah |
| 5 | Panel pengelola diperbaiki | Audit & rekomendasi; peran belum |
| 6 | Fungsi inti tetap jalan | Ya, diuji |
| 7 | Responsif diuji | Ya, 320–1920 |
| 8 | Keamanan & integritas data | Ya untuk temuan Tinggi |
| 9 | Uji otomatis lulus | Lihat TEST_RESULTS |
| 10 | Video dirender | Ya |
| 11 | Dokumentasi diperbarui | Ya |
| 12 | Deployment disiapkan | Ya (GitHub Pages tetap) |
| 13 | Laporan akhir | Ya |

## 2026-12-09 — sesi 3: fondasi data & operasional

- Skema localStorage naik ke **versi 3**. Migrasi menambah `stokLog` dan
  `utang`; hasil migrasi disimpan, bukan hanya di memori.
- Data korup disalin ke `<kunci>-rusak-<waktu>` sebelum aplikasi mulai kosong.
  Impor/hapus mencadangkan data ke `<kunci>-cadangan`; tombol **Cadangan
  terakhir** memulihkannya. Kuota penuh memberi pesan, bukan diam.
- Stok per item menu: stok minimum, harga beli, satuan, nilai inventaris,
  riwayat masuk/keluar/opname, peringatan menipis.
- Penjualan mengurangi stok; edit jumlah dan hapus catatan mengembalikan
  selisih. Ini mencegah stok melenceng saat catatan dikoreksi.
- Utang/piutang dengan jatuh tempo dan status lunas; pengingat lewat tempo.
- Ringkasan Usaha berbasis aturan: laba/pendapatan/pengeluaran bulan ini,
  stok menipis, produk terlaris, tagihan lewat tempo. Tanpa AI berbayar dan
  tanpa klaim ramalan.
- Kasir cepat (POS) di tab Catat: keranjang dari menu, diskon, tunai/kembalian,
  QRIS/transfer/e-wallet, struk cetak, dan stok otomatis. Tidak menambah tab.
- Kategori pengeluaran: belanja bahan, operasional, gaji, sewa, lainnya;
  rincian bulanan dengan batang proporsi di Riwayat.
- Uji baru `uji/uji-stok.py` **37/37**, `uji/uji-pos.py` **30/30**, dan
  `uji/uji-kategori.py` **19/19** lulus. Suite lama tetap hijau.
- Tangkapan: `docs/visual/pemilik-kasir-2026-12-09.jpg`,
  `docs/visual/pemilik-kategori-2026-12-09.jpg`,
  `docs/visual/pemilik-stok-2026-12-09.jpg`,
  `docs/visual/pemilik-ringkasan-2026-12-09.jpg`.

## Berikutnya

Lihat `docs/audit/IMPROVEMENT_ROADMAP.md`. Urutan yang disarankan:

1. Pemasok, pembelian, dan rekomendasi restock dari riwayat stok.
2. Peran pengelola + log audit.
3. Backend multi-tenant (Supabase/Firebase) sebelum klaim SaaS; isolasi data
   harus di server/database, bukan hanya tampilan.


## Penutupan (2026-12-09, sesi 2)

- Semua rangkaian uji dijalankan ulang: **±1.174 uji, 0 gagal**.
- `uji-logo.py` diperbaiki agar tidak bergantung `/workspace/repo` (118 lulus).
- Tombol lompat adegan dan "Buat akun" kini memenuhi target sentuh 24 px;
  audit landing/aplikasi bersih.
- Service worker tidak lagi memuat ulang halaman saat kunjungan pertama.
- Audio ketiga video dinormalisasi ke **−14 LUFS** (sebelumnya −10,8).
- Mockup dasbor video diperbesar ke rasio 16:9 agar grafik tidak terpotong.
- Video final: 85,97 s (12,96 MB), 15 s (3,66 MB), 9:16 (3,66 MB).
- Tangkapan layar hasil akhir ada di `reports/tangkapan/`.
- Laporan akhir: `reports/FINAL_REPORT.md`.

## 2026-12-10 — sesi 4: roadmap operasional 1–4

Empat butir peta jalan dikerjakan berurutan. Semua uji baru lulus; suite lama
tetap hijau.

### 1. Kategori pengeluaran & rincian belanja

- `catatan.kategoriPengeluaran` ∈ `Data.KATEGORI_PENGELUARAN`
  (Belanja bahan, Operasional, Gaji, Sewa, Lainnya).
- `Data.pengeluaranPerKategori()`; kartu "Pengeluaran bulan ini" di Riwayat
  dengan batang proporsi.
- Kasir mempertahankan kategori yang sudah dipilih.
- Uji: `uji/uji-kategori.py` **19/19**. Commit `6a3921b`.

### 2. Pemasok, pembelian, dan rekomendasi restock

- Skema naik ke **versi 4**: `pemasok`, `pembelian`, lalu `audit` dan
  `pelanggan` ikut di versi yang sama. Migrasi v3 → v4 disimpan.
- Pemasok: nama, WA, alamat, catatan; bisa diubah/dihapus tanpa menghapus
  riwayat pembelian.
- Pembelian: pilih menu + jumlah + harga beli + pemasok; stok bertambah dan
  `stokLog` mencatat masuk. Nilai pembelian **tidak** otomatis menjadi
  pengeluaran harian agar tidak dihitung dua kali.
- Saran restock dari `stok` vs `stokMin`, bukan ramalan penjualan.
- Uji: `uji/uji-pemasok.py` **25/25**.

### 3. Peran pengelola + log audit

- Peran sudah dipisah sejak gerbang masuk: Pemilik (`wgd-pemilik-v1`) dan
  Pengelola (`wgd-admin-v1`), akun di `wgd-akun-v1`.
- Log audit lokal di aplikasi Pemilik: simpan/hapus catatan, ubah stok,
  pembelian, pemasok, utang/piutang, pelanggan, cadangan, hapus semua.
  Maksimal 200 entri; pelaku diambil dari sesi.
- Log audit panel Pengelola: impor laporan dan hapus mitra.
- Bukan log server dan bukan pengganti audit backend. Siapa pun yang memegang
  perangkat dapat membacanya.
- Uji: `uji/uji-audit.py` **13/13**, `uji/uji-audit-admin.py` **11/11**.

### 4. Backend multi-tenant (fondasi)

- `sinkron/server.mjs` mendapat jalur v1:
  - `POST /api/v1/tenant` (kunci admin) membuat tenant + kunci tulis/baca acak;
    ID bisa dipilih (`id`), duplikat ditolak 409.
  - `GET /api/v1/tenant` (kunci admin) daftar tenant tanpa membocorkan kunci.
  - `POST /api/v1/tenant/:id/laporan` (kunci tulis tenant).
  - `GET /api/v1/tenant/:id/laporan` (kunci baca tenant).
  - `GET /api/v1/tenant/:id/status` (kunci baca atau tulis).
  - `POST /api/v1/tenant/:id/menu-publik` dan `GET /api/v1/tenant/:id/menu`
    (menu etalase; GET publik untuk pelanggan).
  - `POST /api/v1/tenant/:id/pesanan` (publik), `GET .../pesanan` dan
    `POST .../pesanan-ubah` (kunci baca/tulis).
- Data tiap tenant disimpan di `tenant-<id>.json` terpisah; kunci tenant A
  tidak bisa membaca/menulis tenant B.
- `KUNCI_ADMIN` wajib dipasang; tanpa itu pembuatan tenant ditolak 503.
- Jalur lama `/api/laporan` tetap hidup. `bersama/sinkron.js` dan kedua tab
  Sinkron punya isian **ID tenant (opsional)**.
- Uji: `uji/uji-multitenant.py` **42/42** (hash kunci, migrasi, menu, pesanan, health, hitung & hapus tenant), `uji/uji-tenant-admin.py` **16/16** (tab Tenant), `uji/uji-tenant-klien.py` **12/12** (pemilik kirim, pengelola tarik, pelanggan buka menu & pesan lewat tenant), `uji/uji-sinkron.py` **23/23**.

### Tambahan sesi ini

- **Pelanggan & loyalitas**: daftar pelanggan, kunjungan, total belanja, poin
  1 per Rp10.000 dari kasir. Bukan poin yang dikarang. Uji
  `uji/uji-pelanggan.py` **17/17**.
- **Developer Center** di `warung-go-digital/dev/` (noindex, tidak ditautkan
  dari navigasi publik): ringkasan data, audit terakhir, status service worker,
  ekspor diagnostik **tanpa** nama/WA pelanggan atau kunci. Uji
  `uji/uji-dev.py` **14/14**.
- Tangkapan: `docs/visual/pemilik-pemasok-2026-12-09.jpg`.
- Panduan onboarding tenant: `docs/development/SAAS_ONBOARDING.md`.
- Menu publik & pesanan kini punya jalur tenant v1; `Terbit` dan `Pesanan`
  memakai ID tenant bila diisi, tanpa mengubah jalur lama.

### Panel Tenant SaaS

- Tab **Tenant** di Panel Pengelola: muat daftar, buat tenant, salin kunci
  sekali, dan hapus tenant.
- `GET /api/v1/tenant` mengembalikan `jumlahLaporan` dan `jumlahPesanan`.
- `DELETE /api/v1/tenant/:id` khusus admin; menghapus registry + berkas
  laporan/menu/pesanan, sehingga kunci tenant langsung mati.
- Kunci admin hanya di `sessionStorage`; tombol **Lupakan kunci** menghapusnya.
- Uji: `uji/uji-tenant-admin.py` **16/16**; `uji/uji-multitenant.py` **42/42**.

### Paket produksi server

- `sinkron/Dockerfile`, `docker-compose.yml`, dan `Caddyfile` menyiapkan
  server + HTTPS otomatis. Data di volume Docker `wgd_data`, bukan di image.
- `sinkron/PANDUAN-DEPLOY-PUBLIK.md` memuat panduan lengkap: DNS, Docker,
  `.env`, tenant pertama, menghubungkan aplikasi, uji dari HP, firewall,
  cadangan/pemulihan, pembaruan, alternatif hosting, dan troubleshooting.
  `sinkron/PANDUAN-PRODUKSI.md` tetap ada sebagai ringkasan cepat.
- `sinkron/backup.sh` membuat arsip `data-*.tgz` dan menghapus arsip >14 hari.
- `server.mjs`: `/health`, header keamanan, `TRUST_PROXY` opt-in, batas waktu
  header/permintaan, dan penutupan rapi saat SIGTERM/SIGINT.
- Diuji lokal: image terbangun, container `healthy`, volume dapat ditulis,
  Caddy membalas HTTPS di `localhost`, tenant dapat dibuat lewat Caddy, dan
  header HSTS/nosniff/frame aktif. Belum dideploy ke host/domain nyata.

### Batas yang masih ada

- **Multi-outlet sudah** dikerjakan: outlet tambahan, catatan/menu/stok
  terpisah, laporan `indukId`/`outletId`, dan server tenant menyimpan laporan
  per `warung.id`. Uji `uji/uji-multi-outlet.py` 26/26.
- **Backend produksi belum** dideploy. Paket Docker/Caddy sudah tersedia dan
  diuji lokal, tetapi host, domain, DNS, dan sertifikat tetap milik pengguna.
  Supabase/Firebase tetap pilihan bila ingin tanpa mengelola server.
- Jalur tenant v1 mencakup laporan, menu, dan pesanan. Data jalur lama yang
  sudah ada belum dimigrasikan otomatis ke tenant.
- Log audit masih lokal, bukan audit server yang tahan manipulasi.


## 2026-12-12 — paket revisi proposal

- Paket Hemat Rp 10.000, Premium Rp 45.000, Platinum Rp 90.000 per 30 hari.
- Paket gratis dan langganan Rp 15.000 dihapus dari landing dan aplikasi.
- Uji `uji/uji-paket.py` 25/25; total 642 lulus.


## 2026-12-12 — multi-outlet

- Aplikasi Pemilik punya `db.outlets[]`; outlet utama tetap `db.warung`.
- Pemilih outlet di bilah atas (`wgd-pemilik-outlet-v1`), hanya tampil bila
  ada lebih dari satu outlet.
- Catatan menyimpan `outletId`; menu dan stok mengikuti outlet aktif.
- Laporan membawa `indukId` dan `outletId`; admin menampilkan induk usaha.
- Server tenant menyimpan laporan per `warung.id` dan menu per outlet
  (`/menu?id=<warungId>`).
- Uji baru `uji/uji-multi-outlet.py` 26/26.

## 2026-12-18 — sesi 7: ekspor CSV rekap semua mitra

- Panel Pengelola, tab **Mitra**, kini punya tombol **CSV rekap**. Isinya satu
  baris per mitra (bukan per catatan), terurut dari pendapatan terbesar, dengan
  13 kolom termasuk status kirim hari ini dan tanggal kirim terakhir.
- Ekspor selalu memuat **semua** mitra; kata kunci pencarian hanya menyaring
  tampilan, tidak memotong berkas. Alasannya: rekap dipakai untuk laporan ke
  pihak luar.
- Sel CSV dibungkus kutip ganda bila memuat koma/tanda kutip/baris baru, dan
  berkas diberi BOM serta `\r\n` agar Excel membaca huruf beraksen dengan
  benar. CSV per mitra di jendela detail memakai aturan yang sama.
- Cache service worker naik ke **wgd-v40**.
- Uji baru `uji/uji-rekap-csv.py` **26/26**. Regresi: `uji-audit-admin` 11,
  `uji-pwa` 22, `uji-landing` 48, `uji-fungsional` 33, `uji-masuk` 80,
  `uji-logo` 118, `uji-tema-gelap` 19, `uji-paket` 25, `uji-hitung` 51,
  `uji-dua-aplikasi` 38 — semuanya lulus.

## 2026-12-18 — sesi 8: empat butir peta jalan

- **Laporan mingguan** di tab Riwayat: minggu Senin–Minggu, 8 minggu terakhir,
  pendapatan/laba/pengeluaran/transaksi, jumlah hari tercatat, dan pembanding
  minggu sebelumnya. Helper `awalMinggu`, `akhirMinggu`, `ringkasRentang`,
  `mingguTerakhir` ada di `bersama/data.js`. Uji `uji-mingguan.py` 27/27.
- **Panduan awal** untuk pemilik baru: empat langkah (data warung, menu,
  penjualan pertama, kirim laporan), kemajuan dihitung dari data, bisa
  disembunyikan dan ditampilkan lagi. Uji `uji-panduan.py` 23/23.
- **Kuitansi cetak**: tombol kuitansi di setiap baris Riwayat membuka ringkasan
  hari itu; cetak harian atau cetak per penjualan kasir memakai satu fungsi
  cetak yang sama dengan struk kasir. Uji `uji-kuitansi.py` 28/28.
- **Huruf disajikan sendiri**: Google Fonts dihapus dari `index.html`,
  `unduh.html`, `privasi.html`, `logo.html`, `app/index.html`, `app/menu.html`,
  dan tidak pernah dipakai `pemilik/`/`admin/`. Lima WOFF2 latin (~196 KB) ada
  di `font/`, dimuat lewat `bersama/font-lokal.css`, dipreload, dan masuk cache
  inti (`wgd-v41`). `apk/siapkan.mjs` ikut menyalin `font/`. Uji
  `uji-font.py` 49/49, termasuk pemuatan offline.
- Regresi yang dijalankan ulang: landing 48, animasi 197, HP 190, tema gelap 19,
  PWA 22, masuk 80, dua-aplikasi 38, fungsional 33, pos 30, kosong 25,
  kategori 19, stok 37, pemasok 25, pelanggan 17, audit 13, multi-outlet 26,
  menu-publik 16, terbit-otomatis 18, rekap-csv 26, sinkron 23, native 19,
  pembuka-apk 11, qr, cerita 42, pesanan 40, tenant-admin 16, tenant-klien 12,
  dev 14, google 57, pembuka 38, paket 25, hitung 51, akar 13, logo 118,
  ios 44, client-id 8, gerak-ringan 8 — semuanya lulus.

## 2026-12-18 — sesi 9: QA integrasi & kesiapan rilis

Baseline `48886cb`. Audit integrasi empat fitur sesi 8, regresi penuh, dan
browser QA. Laporan: `docs/testing/FINAL_INTEGRATION_QA_48886CB.md`.

- **Perbaikan:** daftar minggu kini selalu dimulai dari minggu berjalan
  (sebelumnya dari catatan terbaru, sehingga minggu ini hilang setelah pemilik
  lama tidak mencatat). Pembanding kosong tidak lagi memakai panah "▲".
  `hariTercatat` menghitung tanggal unik. `ringkasRentang` menolak rentang
  tidak sah. Gaya cetak tahan nama panjang (`overflow-wrap`, `@page`), dan
  `htmlStruk` tahan penjualan lama tanpa `item[]`; nama pelanggan ikut tercetak.
- **Uji diperluas:** mingguan 27 → 46, panduan 23 → 36, kuitansi 28 → 49,
  font 49 → 74. Suite baru `uji/uji-qa-rilis.py` 34/34 (tiga halaman, empat
  lebar, cetak, offline, a11y dasar) dengan tangkapan layar di
  `reports/qa-48886cb/`.
- **Regresi:** seluruh 45 suite lulus, 1.739 asersi + 88 kombinasi tata letak,
  0 gagal.
- **Temuan terbuka:** harga pesanan masih dari klien (O-1, bukan regresi);
  cetak fisik 58/80 mm belum diuji (O-4); CSP belum ada (O-5).
- **Status:** B. PASS WITH WARNINGS — RELEASE REVIEW REQUIRED. Tidak ada push
  atau deploy.
