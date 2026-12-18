# Peta Jalan Perbaikan

Urutan berdasarkan risiko dan biaya. Yang sudah selesai dicoret dari daftar
aktif.

## Sudah selesai (2026-12-09)

1. ~~XSS pada tautan pembayaran menu~~ (`tautanAman`).
2. ~~Perbandingan kunci server tidak waktu-tetap~~ (`timingSafeEqual`).
3. ~~Pembatas laju `POST /api/pesanan`~~.
4. ~~`/api/status` tanpa kunci~~.
5. ~~Video pembuka mengunduh saat parse~~ (tunda setelah `load`).
6. ~~Bilah tab menu menutupi tombol aksi~~.
7. ~~Label aksesibel tombol tong sampah & input berkas~~.
8. ~~Area tekan tombol lompat adegan~~.
9. ~~Uji satuan rumus uang~~ (`uji/uji-hitung.py`, 51 uji).
10. ~~Dokumentasi audit, desain, pengujian, dan video~~.
11. ~~Stok produk + peringatan menipis~~ (`uji/uji-stok.py`, 30 uji).
12. ~~Cadangan otomatis, migrasi skema, deteksi data korup~~.
13. ~~Ringkasan usaha berbasis aturan~~ (tanpa AI berbayar).
14. ~~Utang & piutang sederhana~~ (pengingat jatuh tempo, bukan pembukuan otomatis).
15. ~~Kasir cepat (keranjang, diskon, kembalian, struk)~~ (`uji/uji-pos.py`).
16. ~~Kategori pengeluaran + rincian bulanan~~ (`uji/uji-kategori.py`).

## 0–2 minggu

| Prioritas | Pekerjaan | Alasan |
|---|---|---|
| P1 | Log audit panel pengelola | Siapa mengimpor/menghapus apa |
| P2 | Token penerbitan: opsi sesi + validasi cakupan | Mengurangi dampak bila ada XSS baru |
| P2 | `ASAL` eksplisit di server sinkron | CORS produksi |
| P2 | Uji satuan untuk `Data` admin | Saat ini `uji-hitung` fokus `Store` + fungsi `Data` murni |

## 2–6 minggu

| Prioritas | Pekerjaan |
|---|---|
| P2 | Peran `pendamping` vs `admin` + redaksi kolom sensitif |
| ~~P2~~ | ~~Ekspor CSV rekap semua mitra~~ — **Selesai** (tombol `CSV rekap` di tab Mitra; uji `uji/uji-rekap-csv.py` 26 uji) |
| ~~P3~~ | ~~Self-host font + preload font utama~~ — **Selesai** (`bersama/font-lokal.css`, `font/*.woff2`; uji `uji-font.py` 74 uji) |
| P3 | Poster video AVIF/WebP |
| ~~P3~~ | ~~Onboarding berpanduan untuk pemilik baru~~ — **Selesai** (kartu 4 langkah di tab Warung & Catat; uji `uji-panduan.py` 36 uji) |
| ~~P3~~ | ~~Kuitansi cetak di aplikasi Pemilik~~ — **Selesai** (tombol kuitansi per catatan; uji `uji-kuitansi.py` 49 uji) |

## 6–12 minggu

| Prioritas | Pekerjaan |
|---|---|
| P3 | Peta tertanam dengan pemuatan malas (atau tetap tautan) |
| ~~P3~~ | ~~Laporan mingguan eksplisit (Senin–Minggu)~~ — **Selesai** (kartu Laporan mingguan di tab Riwayat; uji `uji-mingguan.py` 46 uji) |
| P4 | Tanda tangan digital laporan (deteksi laporan palsu) |
| P4 | Backend nyata (Supabase/Firebase) bila jumlah mitra >100 |

## Yang sengaja tidak dikerjakan

- **Testimoni fiktif.** Tidak ada testimoni terverifikasi; membuatnya berarti
  mengarang bukti sosial.
- **Klaim kenaikan penjualan.** Tidak ada data sebelum/sesudah yang sah.
- **AR/VR.** Tidak menambah manfaat bagi pengunjung warung dan menambah berat.
- **Peta tertanam sekarang.** Menambah permintaan pihak ketiga dan bobot;
  tautan ke Google Maps sudah memadai.

## Ukuran keberhasilan

- `uji/uji-hitung.py` tetap 100% lulus setiap ada perubahan rumus.
- Transfer awal beranda ≤ 2,5 MB.
- Tidak ada `ERR_ABORTED` pada pemuatan awal.
- Tidak ada overflow horizontal 320–1920 px.
- Semua temuan Tinggi di audit tertutup sebelum rilis berikutnya.

## Selesai sesi 4 (2026-12-10)

- ~~Kategori pengeluaran + rincian bulanan~~.
- ~~Pemasok, pembelian, rekomendasi restock~~.
- ~~Log audit pemilik & pengelola~~ (lokal, bukan audit server).
- ~~Fondasi backend multi-tenant~~ (API v1 + isolasi kunci/berkas).
- ~~Pelanggan tetap & poin loyalitas~~.
- ~~Developer Center + ekspor diagnostik aman~~.

Sisa yang masih terbuka:

| Prioritas | Pekerjaan | Catatan |
|---|---|---|
| P1 | Multi-outlet | **Selesai** — `db.outlets[]`, catatan/menu/stok per outlet, laporan `indukId`/`outletId`, server per `warung.id`; uji 26/26 |
| P1 | Backend produksi | Deploy server multi-tenant ke hosting + HTTPS, atau Supabase/Firebase |
| P2 | Menu & pesanan lewat tenant v1 | **Selesai** — `/api/v1/tenant/:id/menu*` dan `pesanan*`; uji `uji-multitenant`/`uji-tenant-klien` |
| P2 | Ekspor CSV rekap semua mitra | **Selesai** — tombol `CSV rekap` di tab Mitra panel Pengelola; 13 kolom, dibungkus kutip, BOM untuk Excel; uji `uji-rekap-csv.py` 26/26 |
| P2 | Audit server tahan manipulasi | Audit sekarang lokal |
| P2 | `ASAL` eksplisit di server sinkron | **Selesai** — `ASAL` env (bawaan `*`); set ke asal situs saat produksi |

## Selesai sesi 5 (2026-12-18)

- ~~Self-host font + preload~~ — Google Fonts dihapus dari semua halaman; lima
  berkas WOFF2 latin (Bricolage Grotesque, Instrument Serif, Inter, JetBrains
  Mono) disajikan dari `font/`, lisensi OFL disertakan, dan masuk cache inti
  service worker (`wgd-v41`). Aplikasi Pemilik/Pengelola kini juga memakai
  Inter (sebelumnya deklarasinya ada tetapi berkasnya tidak pernah dimuat).
- ~~Panduan awal pemilik baru~~ — empat langkah dengan kemajuan otomatis.
- ~~Kuitansi cetak~~ — satu jalur cetak untuk struk kasir dan kuitansi harian.
- ~~Laporan mingguan~~ — Senin–Minggu, 8 minggu terakhir, pembanding minggu
  sebelumnya.

## Selesai sesi 9 (2026-12-18) — QA integrasi `48886cb`

- Empat fitur sesi 5 diaudit ulang: daftar minggu kini dimulai dari minggu
  berjalan, `hariTercatat` menghitung tanggal unik, pembanding kosong memakai
  penanda netral, gaya cetak tahan nama panjang, dan `htmlStruk` tahan data
  lama tanpa `item[]`.
- Uji diperluas (mingguan 46, panduan 36, kuitansi 49, font 74) dan suite baru
  `uji-qa-rilis.py` 34/34.
- Seluruh 45 suite regresi lulus. Laporan:
  `docs/testing/FINAL_INTEGRATION_QA_48886CB.md`.
- Sisa terbuka: harga pesanan dari klien (O-1), cetak fisik belum diuji (O-4),
  CSP belum ada (O-5).
