# Hasil Pengujian

Tanggal: 2026-12-18
Lingkungan: Chromium 143 (Playwright), server `http://localhost:12000`.
Semua uji dijalankan ulang setelah perbaikan terakhir.

| Rangkaian | Hasil | Catatan |
|---|---|---|
| `uji-hitung.py` | **51 / 51 lulus** | Rumus uang, kosong, tren, CSV |
| `uji-stok.py` | **37 / 37 lulus** | Migrasi, data korup, stok, edit/hapus, ringkasan, utang |
| `uji-pos.py` | **30 / 30 lulus** | Keranjang, diskon, tunai, QRIS, struk, stok |
| `uji-kategori.py` | **19 / 19 lulus** | Kategori, rincian bulanan, data kosong |
| `uji-masuk.py` | **80 / 80 lulus** | Gerbang, PBKDF2 310k + migrasi, throttle, sesi terikat akun, kredensial bebas, akun lama |
| `uji-landing.py` | **48 / 48 lulus** | 9 lebar, font, harga, WA, QR |
| `uji-animasi.py` | **197 / 197 lulus** | 13 aturan gerak + 5 uji kilatan hover |
| `uji-menu-publik.py` | **16 / 16 lulus** | Menu, berkas terbit, QR, tautan aman |
| `uji-pesanan.py` | **40 / 40 lulus** | Pesanan, status, 30 menit, antrean |
| `uji-pembuka.py` | **38 / 38 lulus** | Lapisan pembuka, versi, lewati |
| `uji-tema-gelap.py` | **19 / 19 lulus** | Kontras AA, QR putih |
| `uji-kosong.py` | **25 / 25 lulus** | Empty state, tanpa NaN |
| `uji-fungsional.py` | **33 / 33 lulus** | 8 modul, CRUD, menu publik |
| `uji-google.py` | **57 / 57 lulus** | JSON-LD, FAQ, canonical |
| `uji-dua-aplikasi.py` | **38 / 38 lulus** | Batas kunci penyimpanan |
| `uji-sinkron.py` | **23 / 23 lulus** | Kunci baca/tulis, upsert |
| `uji-ios.py` | **44 / 44 lulus** | Panduan iPhone/iPad |
| `uji-cerita.py` | **42 / 42 lulus** | Enam adegan video |
| `uji-terbit-otomatis.py` | **18 / 18 lulus** | Pemicu `Store.padaUbah`, jalur tenant |
| `uji-qr.py` | **9 / 9 lulus** | QR dibuat & didekode ulang |
| `uji-native.py` | **19 / 19 lulus** | Jembatan Capacitor |
| `uji-pembuka-apk.py` | **11 / 11 lulus** | Tautan folder di WebView |
| `uji-client-id.py` | **8 / 8 lulus** | Meta Google Client ID |
| `uji-hp.py` | **190 / 190 lulus** | 4 lebar ponsel + tablet |
| `uji-tata-letak.py` | **lulus** | Tidak ada overflow |
| `uji-gerak-ringan.py` | **8 / 8 lulus** | Kurangi gerak |
| `uji-pwa.py` | **22 / 22 lulus** | Manifest, SW, offline |
| `uji-playstore.py` | **27 / 27 lulus** | Tangkapan 1080×1920 |
| `uji-akar.py` | **13 / 13 lulus** | Sajian dari akar domain |
| `uji-logo.py` | **118 / 118 lulus** | XML, palet, ukuran, viewBox |
| `uji-rekap-csv.py` | **26 / 26 lulus** | CSV rekap semua mitra, 13 kolom, BOM |
| `uji-mingguan.py` | **46 / 46 lulus** | Kabisat, lintas bulan/tahun, tengah malam, tanggal ganda, minggu berjalan |
| `uji-panduan.py` | **36 / 36 lulus** | 4 langkah, reset setelah data dihapus, progres palsu, isolasi outlet |
| `uji-kuitansi.py` | **49 / 49 lulus** | Nama panjang, nominal besar, XSS, isolasi outlet, tanpa navigasi |
| `uji-font.py` | **74 / 74 lulus** | Huruf lokal, cache inti, buang cache lama, APK, ZIP, offline |
| `uji-qa-rilis.py` | **34 / 34 lulus** | Browser QA 3 halaman, 4 lebar, cetak, offline, a11y dasar |
| **Total** | **±1.739 asersi + 88 kombinasi tata letak, 0 gagal** | 45 suite |

## Audit web

`scripts/quality-check/audit-web.py` — 6 halaman × 7 lebar.

| Halaman | Status | Galat konsol | Alt kosong | Label kurang | H1 | Overflow | LCP |
|---|---|---|---|---|---|---|---|
| landing | 200 | 0 | 0 | 0 | 1 | bersih | 380 ms |
| unduh | 200 | 0 | 0 | 0 | 1 | bersih | 251 ms |
| privasi | 200 | 0 | 0 | 0 | 1 | bersih | 93 ms |
| panel-mitra | 200 | 0 | 0 | 0 | 1 | bersih | 178 ms |
| pemilik | 200 | 0 | 0 | 0 | 1 | bersih | 111 ms |
| pengelola | 200 | 0 | 0 | 0 | 1 | bersih | 99 ms |

- Transfer awal beranda: **1,22 MB** (sebelum perbaikan 16,11 MB).
- Permintaan gagal: **0**.
- Tautan internal diperiksa: 6, rusak: 0.
- Target sentuh < 24 px: **0** di landing & aplikasi. Tersisa tautan inline
  di `unduh.html`/`privasi.html` (dikecualikan WCAG 2.5.8 untuk tautan di
  dalam kalimat).

## Video

| Berkas | Resolusi | Durasi | fps | Ukuran | Loudness | True peak |
|---|---|---|---|---|---|---|
| `warung-go-digital-promo.mp4` | 1920×1080 | 85,97 s | 30 | 13,21 MB | −14,0 LUFS | −4,8 dBTP |
| `warung-go-digital-promo-15s.mp4` | 1920×1080 | 17,93 s | 30 | 3,70 MB | −13,9 LUFS | −4,6 dBTP |
| `warung-go-digital-promo-9x16.mp4` | 1080×1920 | 17,93 s | 30 | 3,21 MB | −13,9 LUFS | −4,6 dBTP |

- Codec: H.264 High, `yuv420p`, AAC 192 kb/s 48 kHz, `faststart`.
- Sampel bingkai tiap adegan: bukan bingkai kosong.
- Subtitle & naskah dihasilkan; 8 adegan.

## Yang tidak diuji

- Perangkat Android/iPhone sungguhan (tidak tersedia).
- Safari/Firefox nyata.
- Beban banyak pengguna (tidak ada backend produksi).
- Pemindaian kamera QR secara fisik (QR didekode ulang secara program).

## Sesi 4 — roadmap 1–4 (2026-12-10)

| Suite | Hasil | Cakupan |
|---|---|---|
| `uji-hp.py` | 190/190 | HP 320–430 + tablet, overflow, target sentuh |
| `uji-pos.py` | 30/30 | Kasir, stok, diskon, struk |
| `uji-stok.py` | 37/37 | Stok, opname, migrasi v4 |
| `uji-hitung.py` | 51/51 | Rumus uang |
| `uji-kosong.py` | 25/25 | Data kosong, tanpa NaN |
| `uji-tema-gelap.py` | 19/19 | Kontras & latar gelap |
| `uji-pemasok.py` | 25/25 | Pemasok, pembelian, restock, migrasi |
| `uji-kategori.py` | 19/19 | Kategori pengeluaran |
| `uji-audit.py` | 13/13 | Audit pemilik |
| `uji-audit-admin.py` | 11/11 | Audit pengelola |
| `uji-pelanggan.py` | 17/17 | Pelanggan & poin |
| `uji-dev.py` | 14/14 | Developer Center & ekspor aman |
| `uji-multitenant.py` | 42/42 | Isolasi tenant, hash, menu, pesanan, health, hitung & hapus |
| `uji-tenant-klien.py` | 12/12 | Pemilik kirim, pengelola tarik, menu & pesanan |
| `uji-tenant-admin.py` | 16/16 | Tab Tenant: muat, buat, salin kunci, hapus |
| `uji-paket.py` | 25/25 | Hemat/Premium/Platinum, tabel, formulir, app |
| `uji-sinkron.py` | 23/23 | Sinkron lama tetap jalan |
| `uji-masuk.py` | 80/80 | Gerbang masuk, throttle, migrasi hash, peran |

- **Total sesi ini: 642 uji**, 0 gagal.
- Uji baru menulis datanya sendiri; tidak bergantung data contoh.
- Semua suite memakai Chromium `/usr/bin/chromium` melalui Playwright dan
  server statis `http://localhost:12000/warung-go-digital/`.

## Sesi 5 — multi-outlet (2026-12-12)

| Suite | Hasil | Cakupan |
|---|---|---|
| `uji-multi-outlet.py` | 26/26 | Pemilih outlet, isolasi catatan/menu, laporan `indukId`/`outletId`, dua outlet di server tenant |
| `uji-fungsional.py` | 33/33 | Semua modul Panel Mitra + menu publik |
| `uji-stok.py` | 37/37 | Stok, migrasi v4, cadangan |
| `uji-pemasok.py` | 25/25 | Pemasok & pembelian |
| `uji-pelanggan.py` | 17/17 | Pelanggan & poin |
| `uji-hp.py` | 190/190 | HP 320–768 px |
| `uji-multitenant.py` | 42/42 | Isolasi tenant & menu |
| `uji-tenant-klien.py` | 12/12 | Menu & pesanan tenant |

- **Total sesi ini: 382 uji**, 0 gagal.
- Video promosi dirender ulang dengan paket Hemat/Premium/Platinum:
  utama 85,95 dtk 1920×1080; pendek 17,93 dtk; vertikal 1080×1920.


## Sesi 6 — audit & penguatan login (2026-12-13)

| Suite | Hasil | Cakupan |
|---|---|---|
| `uji-masuk.py` | **80/80** | PBKDF2 310k, migrasi 150k→310k, throttle 5/10 percobaan, sesi terikat `akunId`+`versi`, Google tidak lagi jatuh ke akun pertama |
| `uji-dua-aplikasi.py` | **38/38** | Batas kunci Pemilik vs Pengelola |
| `uji-hp.py` | **190/190** | HP 320–768 px |
| `uji-tema-gelap.py` | **19/19** | Kontras AA |

- Laporan audit: `docs/audit/AUTH_AUDIT.md`.
- **Tidak diklaim selesai:** autentikasi lintas perangkat dan pemulihan kata
  sandi lewat surel. Keduanya BLOCKED karena belum ada backend akun/layanan
  surel; jangan menampilkan fitur palsu.


## Sesi 7 — ekspor CSV rekap semua mitra (2026-12-18)

Panel Pengelola kini punya tombol **CSV rekap** di tab Mitra. Isinya satu
baris per mitra (bukan per catatan), terurut dari pendapatan terbesar, dan
memuat 13 kolom: kode, nama, pemilik, jenis, lokasi, WhatsApp, hari tercatat,
total pendapatan/pengeluaran/laba, total transaksi, status kirim hari ini, dan
tanggal kirim terakhir.

| Suite | Hasil | Cakupan |
|---|---|---|
| `uji-rekap-csv.py` | **26/26** | Tombol unduh, satu baris per mitra, urutan, angka ringkasan, nama berkoma/tanda kutip tetap utuh, pencarian tidak memotong ekspor, BOM Excel, CSV per mitra, tanpa galat JS, tanpa geser samping |
| `uji-audit-admin.py` | **11/11** | Regresi tab Mitra, impor, hapus mitra, log audit |
| `uji-pwa.py` | **22/22** | Cache `wgd-v40`, offline panel & menu |
| `uji-landing.py` | **48/48** | Regresi landing + QR |
| `uji-fungsional.py` | **33/33** | Regresi 8 modul Panel Mitra |
| `uji-masuk.py` | **80/80** | Regresi gerbang masuk |
| `uji-logo.py` | **118/118** | Regresi logo |
| `uji-tema-gelap.py` | **19/19** | Kontras AA |
| `uji-paket.py` | **25/25** | Paket Hemat/Premium/Platinum |
| `uji-hitung.py` | **51/51** | Rumus uang |
| `uji-dua-aplikasi.py` | **38/38** | Batas kunci penyimpanan |

Catatan teknis: sel CSV dibungkus kutip ganda bila memuat koma, tanda kutip,
atau baris baru (`selCsv` di `admin/app.js`), dan berkas diberi BOM agar Excel
membaca huruf beraksen dengan benar. Ekspor rekap **selalu** memuat semua mitra
— pencarian di layar tidak memotong isi berkas. CSV per mitra memakai
pembungkusan dan BOM yang sama.
