# Laporan Akhir — Warung Go Digital 2.0

Tanggal: 2026-12-09
Repo: `alif121727/warung-go-digital-1`
Situs: https://alif121727.github.io/warung-go-digital-1/

## 1. Kondisi awal

Proyek sudah berjalan: landing page, Panel Mitra (`app/`), aplikasi Pemilik
(`pemilik/`), panel Pengelola (`admin/`), halaman unduh, kebijakan privasi,
QR menu publik, server sinkron opsional, kemasan Capacitor, serta 28 berkas uji
Playwright. Video cerita dan video pembuka sudah ada.

Yang **belum** ada: dokumentasi audit, sistem desain tertulis, rencana uji,
video promosi mandiri, dan beberapa perbaikan keamanan/aksesibilitas.

## 2. Masalah yang ditemukan

| # | Temuan | Tingkat | Status |
|---|---|---|---|
| SEC-01 | `tautan` menu bisa `javascript:` (XSS tersimpan) | Tinggi | **Diperbaiki** |
| SEC-02 | Kunci server dibandingkan `!==` (bocor waktu) | Sedang | **Diperbaiki** |
| SEC-03 | `POST /api/pesanan` tanpa pembatas laju | Sedang | **Diperbaiki** |
| SEC-04 | `/api/status` tanpa kunci | Rendah | **Diperbaiki** |
| PERF-01 | Video pembuka diunduh saat parse; 16,11 MB, 2 permintaan gagal | Tinggi | **Diperbaiki** |
| A11Y-01 | Tombol lompat adegan 6 px | Tinggi | **Diperbaiki** |
| A11Y-02 | Tombol tong sampah tanpa nama | Sedang | **Diperbaiki** |
| A11Y-03 | Input berkas impor tanpa label | Sedang | **Diperbaiki** |
| UI-01 | Tab menu menutupi tombol aksi di 390 px | Tinggi | **Diperbaiki** |
| UX-01 | Halaman memuat ulang sendiri saat kunjungan pertama | Tinggi | **Diperbaiki** |
| UX-02 | Judul bilah atas terpotong jadi "Ringkas…" di HP | Sedang | **Diperbaiki** |
| FEAT-01 | Belum ada stok & peringatan stok menipis | Sedang | Belum |
| FEAT-02 | Belum ada kategori pengeluaran | Sedang | Belum |
| FEAT-03 | Pengelola belum punya peran terpisah + log audit | Sedang | Belum |
| SEC-05 | Token penerbitan GitHub tidak bisa dibatasi ke sesi | Sedang | Belum |
| SEC-06 | Belum ada CSP | Rendah | Belum |

Rincian: `docs/audit/`.

## 3. Yang dikerjakan

### Keamanan
- `tautanAman()` di `app/menu.js` + validasi di `sinkron/server.mjs`.
- `crypto.timingSafeEqual` untuk kunci.
- Pembatas 20 permintaan/10 menit per IP pada pesanan.
- `/api/status` meminta kunci baca/tulis.

### Performa
- `pembuka.js` memasang `src` video setelah `load`; dibatalkan bila dilewati.
- Transfer awal beranda **16,11 MB → 1,22 MB**; permintaan gagal **2 → 0**.

### Aksesibilitas
- Tombol lompat adegan: kotak 34×44 px, garis tetap 6 px lewat `::before`.
- `aria-label` tombol tong sampah dan input impor.
- Tautan "Buat akun" diberi padding 6 px (tinggi 31 px).

### Tampilan & interaksi
- **Kilatan hover diperbaiki**: cincin dan kilau kartu dulu berebut
  `::after`, sehingga gradasi putih muncul seketika (opacity 0→1 dalam satu
  bingkai). Cincin kini di `::before`, kilau di `::after` dengan fade 0,38 dtk,
  intensitas 28% → 14%. Rincian: `docs/audit/VISUAL_INTERACTION_AUDIT.md`.
- Sorotan kursor diredam (alpha 13% → 7%, radius 240 → 300 px).
- `.tile`, `.price`, `.inno__card` mendapat transisi 280 ms; efek hover mati
  di layar sentuh.
- Nomor bagian hantu 01–10 memberi irama editorial.
- Corong pemasaran di bagian Target: empat batang mengecil dari kunjungan
  sampai naik paket, dengan catatan "target kerja, bukan janji hasil".
- Tipografi: `text-wrap: balance/pretty`, judul dirapatkan, lebar 18ch.
- Navigasi aktif tunggal + tombol kembali ke atas (muncul setelah 600 px).
- Tab menu tidak lagi memakai margin negatif; tombol aksi `nowrap`.
- Dasbor video memakai bingkai 16:9 penuh (1080×675); potongan 9:16 memakai
  tangkapan aplikasi 390 px di dalam bingkai ponsel.
- `#judul` memakai label modul di bawah 620 px ("Dasbor"), judul penuh di layar lebar.

### Pengujian
- `uji/uji-hitung.py` — 51 uji rumus uang.
- `uji/uji-logo.py` tidak lagi bergantung pada `/workspace/repo`.

### Video
- Pipeline baru: tangkapan asli → studio HTML → bingkai → musik → MP4.
- 8 adegan, 86 detik, 1080p30, narasi Indonesia, musik orisinal.
- Dua potongan pendek (16:9 dan 9:16).
- Audio dinormalisasi ke −14 LUFS, true peak < −1,5 dBTP.

### Dokumentasi
- `docs/audit/` 9 berkas, `docs/design/` 6, `docs/testing/` 4,
  `docs/development/`, `docs/release/`.
- `reports/IMPLEMENTATION_REPORT.md`, laporan ini, `reports/audit-web.json`.

## 4. Tangkapan layar

Beranda (1440 px) setelah penyempurnaan visual:

![Beranda 1440](../docs/visual/landing-2026-12-09-hero.jpg)

Corong pemasaran (1440 px):

![Corong pemasaran](../docs/visual/landing-2026-12-09-funnel.jpg)

Bagian cara kerja (1440 px):

![Cara kerja](../docs/visual/landing-2026-12-09-cara.jpg)

Corong pemasaran (390 px):

![Corong pemasaran mobile](../docs/visual/landing-2026-12-09-funnel-mobile.jpg)

Beranda (1440 px, sebelum penyempurnaan):

![Beranda 1440](tangkapan/beranda-1440.jpg)

Beranda (390 px):

![Beranda 390](tangkapan/beranda-390.jpg)

Panel Mitra:

![Panel Mitra](tangkapan/panel-dasbor-1440.jpg)

Menu publik (QR):

![Menu publik](tangkapan/menu-390.jpg)

Halaman unduh:

![Halaman unduh](tangkapan/unduh-1440.jpg)

## 5. Hasil uji

- **±1.179 uji, 0 gagal** (rincian: `docs/testing/TEST_RESULTS.md`).
- Audit 6 halaman × 7 lebar: 0 galat konsol, 0 permintaan gagal,
  0 overflow, 0 target sentuh < 24 px di landing/aplikasi.
- LCP beranda 252 ms pada server lokal (audit terakhir).
- Uji khusus kilatan hover: opacity kilau 0 pada 16 ms, 0,41 pada 60 ms,
  0,99 pada 320 ms — tidak ada lompatan satu bingkai.

## 6. Perbandingan performa

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| Transfer awal beranda | 16,11 MB | **1,22 MB** |
| Permintaan gagal saat muat | 2 | **0** |
| Target sentuh < 24 px (landing) | 6 | **0** |
| LCP beranda (lokal) | 212 ms* | 380 ms** |

\* pengukuran lama setelah video terunduh; \** tanpa video pembuka karena
lapisan dilewati pada audit. Angka LCP tidak sebanding langsung; yang penting
adalah transfer awal turun 92%.

## 7. Video

| Berkas | Resolusi | Durasi | Ukuran |
|---|---|---|---|
| `warung-go-digital-promo.mp4` | 1920×1080 | 85,97 s | 13,21 MB |
| `warung-go-digital-promo-15s.mp4` | 1920×1080 | 17,93 s | 3,70 MB |
| `warung-go-digital-promo-9x16.mp4` | 1080×1920 | 17,93 s | 3,21 MB |

Lengkap dengan storyboard, naskah, subtitle, kredit musik, dan catatan
produksi di `media/promotional-video/`.

## 8. Artefak

```
docs/audit/           9 laporan
docs/design/          6 dokumen
docs/testing/         4 dokumen
docs/development/     catatan kemajuan
docs/release/         catatan rilis
reports/              audit-web.json, laporan, tangkapan layar
media/promotional-video/  video + dokumen
media/thumbnails/     sampul 16:9
scripts/video/        pipeline video
scripts/quality-check/ audit-web.py
uji/uji-hitung.py     uji rumus uang
```

## 9. Commit

Commit utama: **`c0cdd4f`** — "Audit, perbaikan, dan video promosi Warung Go
Digital 2.0". Perubahan dikelompokkan: keamanan, aksesibilitas/performa,
pengujian, dokumentasi, video.

## 10. Keterbatasan & berikutnya

1. **Stok produk sudah ada** (stok, minimum, nilai inventaris, riwayat,
   rekonsiliasi penjualan). Yang belum: kategori pengeluaran, utang-piutang,
   pemasok, dan peran pengelola; semuanya fitur baru di roadmap.
2. **Belum diuji di perangkat Android/iPhone, Safari, atau Firefox nyata.**
   Lingkungan hanya menyediakan Chromium.
3. **Narasi video memakai Edge TTS.** Untuk iklan berbayar, ganti suara manusia.
4. **Tidak ada footage warung sungguhan.** Adegan masalah memakai ilustrasi.
5. **Situs live belum diubah.** Perubahan ada di repo; push/deploy menunggu
   persetujuan pemilik.
6. **Tautan inline di halaman unduh/privasi** masih di bawah 24 px; ini
   dikecualikan WCAG 2.5.8 untuk tautan di dalam kalimat.

## 11. Kesimpulan

Fungsi inti tetap berjalan, temuan keamanan Tinggi ditutup, pemuatan awal
turun 92%, aksesibilitas target sentuh bersih, dan video promosi 1080p selesai
dengan audio ternormalisasi. Pekerjaan yang tersisa adalah fitur baru dan
pengujian perangkat nyata — bukan cacat yang menghalangi rilis.


## 12. Pembaruan 2026-12-09 — fondasi data & inventaris

- `Data.buatPenyimpanan` naik ke skema versi 3, menyimpan hasil migrasi,
  menyalin data korup ke `-rusak-*`, mencadangkan data sebelum impor/hapus,
  dan memberi tahu antarmuka saat kuota penuh.
- Aplikasi Pemilik mendapat kasir cepat, kategori pengeluaran, stok per item menu, dan catatan utang/piutang: stok minimum, harga beli,
  satuan, nilai inventaris, riwayat masuk/keluar/opname, serta rekonsiliasi
  otomatis saat catatan penjualan diedit atau dihapus.
- Kartu **Ringkasan Usaha** menampilkan laba/pendapatan/pengeluaran bulan
  berjalan, stok menipis, dan produk terlaris dari data nyata. Saran memakai
  aturan, bukan model bahasa; label "dari catatan" mencegah klaim ramalan.
- Uji baru `uji/uji-stok.py` **37/37**, `uji/uji-pos.py` **30/30**, dan
  `uji/uji-kategori.py` **19/19** lulus. Suite lama tetap hijau:
  dua aplikasi 38/38, hitung 51/51, kosong 25/25, HP 190/190, tema gelap
  19/19, masuk 76/76.
- Tangkapan layar: `docs/visual/pemilik-kasir-2026-12-09.jpg`,
  `docs/visual/pemilik-kategori-2026-12-09.jpg`,
  `docs/visual/pemilik-stok-2026-12-09.jpg`, dan
  `docs/visual/pemilik-ringkasan-2026-12-09.jpg`.

## 13. Pembaruan 2026-12-10 — operasional, audit, dan multi-tenant

Empat butir peta jalan dikerjakan berurutan.

| Butir | Hasil | Uji |
|---|---|---|
| Kategori pengeluaran | Rincian belanja bulanan + batang proporsi | 19/19 |
| Pemasok & pembelian | Pemasok, pembelian, stok masuk, saran restock | 25/25 |
| Peran & audit | Log audit lokal pemilik + pengelola | 13/13, 11/11 |
| Backend multi-tenant | API v1, kunci & berkas per tenant, klien sinkron | 19/19, 7/7 |
| Tambahan | Pelanggan/poin, Developer Center | 17/17, 14/14 |

- Skema data **v4**; cache service worker **wgd-v33**.
- Total uji sesi ini **642 lulus, 0 gagal**.
- Commit: `22f9d33` (fitur), `62ab907` (perbaikan jalur tenant),
  `904516f` (batas laju), `19d3a3e` (hash kunci tenant), dan commit lanjutan
  untuk isolasi menu/pesanan tenant.
- Kunci tenant kini hash scrypt; menu publik dan pesanan punya jalur tenant
  sendiri (`/api/v1/tenant/<id>/menu`, `/pesanan`).
- Paket produksi `sinkron/Dockerfile` + `docker-compose.yml` + `Caddyfile`
  diuji lokal: image terbangun, container `healthy`, volume data dapat ditulis,
  Caddy membalas HTTPS, dan tenant dapat dibuat lewat Caddy. Host/domain nyata
  belum dipasang.
- Panel Pengelola punya tab **Tenant** untuk memuat, membuat, menyalin kunci
  sekali, dan menghapus tenant; `DELETE /api/v1/tenant/:id` khusus admin.
- **Sudah selesai:** multi-outlet (aplikasi Pemilik + server tenant).
- **Belum selesai dan tidak diklaim selesai:** backend produksi
  (Supabase/Firebase/hosting + HTTPS) dan audit server tahan manipulasi.
  Menu/pesanan lewat jalur tenant v1 sudah ada. Kunci tenant sudah di-hash,
  tetapi server contoh belum layak produksi tanpa HTTPS, backup, dan
  pemantauan.


## 14. Pembaruan 2026-12-12 — paket revisi proposal

- Sumber: `Proposal_PKM-K_Warung_Go_Digital_Revisi.docx`.
- Tiga paket berbayar: **Hemat Rp 10.000 / 30 hari**, **Premium Rp 45.000 /
  30 hari**, **Platinum Rp 90.000 / 30 hari**. Paket gratis dan langganan
  bulanan Rp 15.000 dihapus dari situs.
- Landing (`index.html`) mencakup kartu paket, tabel fitur, formulir, FAQ,
  JSON-LD, target, dan footer yang konsisten dengan proposal.
- Panel Mitra memakai harga dan nama paket baru; data lama dimigrasikan
  (`Gratis` → `Hemat`, `Plus` → `Platinum`).
- Uji `uji/uji-paket.py` **25/25**; total **642 lulus, 0 gagal**.
- Cache service worker **wgd-v33**. Commit menyusul di branch
  `warung-go-digital-2-0`.


## 15. Pembaruan 2026-12-12 — multi-outlet & video promosi

- **Multi-outlet**: `db.outlets[]`, pemilih outlet di bilah atas, catatan/
  menu/stok terpisah per outlet. Outlet utama tetap `db.warung` agar data lama
  tetap terbaca.
- Laporan membawa `indukId`/`outletId`; admin menampilkan induk usaha.
- Server tenant menyimpan laporan per `warung.id` dan menu per outlet.
- Uji baru `uji/uji-multi-outlet.py` **26/26**; regresi `uji-stok` 37,
  `uji-hp` 190, `uji-multitenant` 42, `uji-pesanan` 40, `uji-dua-aplikasi` 38.
- Video promosi dirender ulang: utama **85,95 dtk 1920×1080 30 fps**,
  pendek **17,93 dtk**, vertikal **1080×1920**. Frame paket menunjukkan
  Hemat/Premium/Platinum.
- Cache service worker **wgd-v34**.


## 16. Pembaruan 2026-12-12 — sesi masuk APK & kunci tanda tangan

- Layar masuk menambah opsi **"Tetap masuk di perangkat ini (30 hari)"**,
  tercentang secara bawaan. Bila dilepas, sesi kembali 12 jam. Kata sandi
  tetap tidak pernah disimpan; hanya nama pengguna terakhir yang diisi ulang.
- **Kredensial bebas:** nama pengguna 1–40 karakter dan kata sandi 1–128
  karakter, tanpa aturan campur huruf/angka. PBKDF2-SHA256 tetap dipakai;
  akun pertama bisa dibuat langsung dari layar masuk.
- Penyebab akun "hilang" saat memasang APK baru ditemukan: build debug di CI
  membuat `debug.keystore` baru tiap runner, sehingga tanda tangan berubah dan
  Android memaksa hapus-pasang — `localStorage` termasuk `wgd-akun-v1` ikut
  terhapus. Alur kerja sekarang menyimpan kunci debug lewat `actions/cache`.
- Solusi permanen tetap: isi empat rahasia `ANDROID_*` dari `apk/buat-kunci.sh`
  agar APK bertanda tangan rilis yang stabil.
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
