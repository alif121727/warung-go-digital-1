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
| 4 | Aplikasi mobile diperbaiki | Perbaikan a11y/UX; stok belum |
| 5 | Panel pengelola diperbaiki | Audit & rekomendasi; peran belum |
| 6 | Fungsi inti tetap jalan | Ya, diuji |
| 7 | Responsif diuji | Ya, 320–1920 |
| 8 | Keamanan & integritas data | Ya untuk temuan Tinggi |
| 9 | Uji otomatis lulus | Lihat TEST_RESULTS |
| 10 | Video dirender | Ya |
| 11 | Dokumentasi diperbarui | Ya |
| 12 | Deployment disiapkan | Ya (GitHub Pages tetap) |
| 13 | Laporan akhir | Ya |

## Berikutnya

Lihat `docs/audit/IMPROVEMENT_ROADMAP.md`.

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
