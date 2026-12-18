# QA Integrasi Akhir & Kesiapan Rilis — `48886cb`

Tanggal: 2026-12-18
Lingkungan: Chromium (Playwright) di `/usr/bin/chromium`, server
`http://localhost:12000`, Python 3.13.15, Node 22.
Baseline: `48886cb` — "Tambah laporan mingguan, panduan awal, kuitansi cetak,
dan font lokal".

## 1. Status akhir

**B. PASS WITH WARNINGS — RELEASE REVIEW REQUIRED**

Empat fitur pada `48886cb` lulus audit integrasi, seluruh 45 suite regresi
hijau, dan browser QA selesai di tiga halaman serta empat lebar layar. Dua
temuan nonkritis dan satu risiko keamanan lama (bukan regresi dari commit ini)
tetap terbuka; lihat bagian 7.

## 2. Baseline yang diverifikasi

| Hal | Hasil |
|---|---|
| Branch | `main` |
| HEAD | `48886cb88165e547ef3946c35ae566ab3e111ae5` |
| Working tree sebelum audit | bersih |
| Server uji | hidup di port 12000 (HTTP 200) |
| Commit belum di-push | ya (`origin/main` = `0eee57d`) |

Tidak ada reset, checkout paksa, atau perubahan pekerjaan pengguna.

## 3. File yang diperiksa

Implementasi:

- `warung-go-digital/bersama/data.js` — `awalMinggu`, `akhirMinggu`,
  `ringkasRentang`, `mingguTerakhir`, `ringkas`.
- `warung-go-digital/pemilik/app.js` — kartu laporan mingguan, `labelMinggu`,
  `bukaKuitansi`, `htmlStruk`, `htmlKuitansiHarian`, `bukaCetak`, panduan awal
  (`langkahPanduan`, `htmlPanduan`, `htmlPanduanTersembunyi`, `pasangPanduan`).
- `warung-go-digital/bersama/font-lokal.css`, `warung-go-digital/font/*.woff2`
  dan lisensi OFL.
- `warung-go-digital/sw.js` (`wgd-v41`), `apk/siapkan.mjs`.
- Kepala semua HTML yang memuat huruf: `index.html`, `unduh.html`,
  `privasi.html`, `logo.html`, `app/index.html`, `app/menu.html`,
  `pemilik/index.html`, `admin/index.html`.
- `warung-go-digital/bersama/inti.js` — `esc`, `hariIni`, `geserHari`.
- `sinkron/server.mjs` — jalur pesanan, autentikasi tenant, pembatas laju.

Dokumentasi: `AGENTS.md`, `README.md`, `docs/audit/IMPROVEMENT_ROADMAP.md`,
`docs/development/PROJECT_PROGRESS.md`, `docs/testing/TEST_RESULTS.md`,
`docs/design/TYPOGRAPHY.md`, `docs/audit/WEBSITE_AUDIT.md`,
`docs/audit/SECURITY_AUDIT.md`.

Tidak ada berkas penting yang hilang dan tidak ada perubahan di luar cakupan
empat fitur + dokumentasi + uji.

## 4. Temuan dan perbaikan

### T-1 · Daftar minggu tidak selalu memuat minggu berjalan · Sedang · Diperbaiki

**Bukti:** `mingguTerakhir()` memakai tanggal catatan terbaru sebagai acuan.
Setelah pemilik berhenti mencatat 3 minggu, pilihan pertama adalah minggu lama,
minggu berjalan tidak muncul, dan label "minggu ini" hilang.

**Akar masalah:** acuan daftar = catatan terbaru, bukan `max(catatan terbaru,
minggu berjalan)`.

**Perbaikan:** acuan dimulai dari minggu berjalan; catatan bertanggal lebih baru
tetap dipakai bila ada. Uji baru:

- `daftar: dimulai minggu berjalan`
- `daftar: minggu berjalan kosong`
- `ui: minggu ini tetap pilihan pertama`
- `ui: turun 100% dari minggu lalu`

### T-2 · Panah "▲" muncul saat minggu sebelumnya belum ada pendapatan · Rendah · Diperbaiki

**Bukti:** teks berbunyi "▲ minggu sebelumnya belum ada pendapatan" — panah naik
menyesatkan karena tidak ada pembanding.

**Perbaikan:** penanda netral `•`. Uji: `ui: pembanding kosong tanpa panah
menyesatkan`.

### T-3 · "Hari tercatat" menghitung catatan, bukan tanggal unik · Rendah · Diperbaiki

**Bukti:** dua catatan hasil impor pada tanggal yang sama membuat kartu menulis
"8 dari 7".

**Perbaikan:** `ringkasRentang()` menghitung tanggal unik dan menyesuaikan
rata-rata. Uji: `rentang: tanggal ganda = satu hari`.

### T-4 · `ringkasRentang` tanpa batas rentang · Rendah · Diperbaiki

**Perbaikan:** mengembalikan ringkasan kosong bila `mulai`/`selesai` tidak sah.
Uji: `rentang tanpa batas → kosong`.

### T-5 · Nama panjang dapat meluber di kertas cetak · Sedang · Diperbaiki

**Bukti:** nama produk tanpa spasi 120 karakter dan nama pelanggan panjang
berpotensi melebihi lebar 340 px dokumen cetak.

**Perbaikan:** `overflow-wrap: anywhere`, `min-width: 0` pada kolom teks,
nominal `white-space: nowrap`, dan `@page { margin: 6mm }`. Uji:
`ekstrem: tanpa geser samping`.

### T-6 · Struk lama tanpa `item[]` dapat melempar galat · Rendah · Diperbaiki

**Perbaikan:** `htmlStruk()` memakai `Array.isArray(sale.item) ? sale.item : []`
dan metode bawaan `Tunai`. Nama pelanggan ikut tercetak bila ada. Uji:
`ekstrem: nama pelanggan tercetak`, `nol: tanpa NaN/undefined`.

### Tidak ditemukan: XSS pada kuitansi

Semua isi pengguna (nama warung, nama item, nama pelanggan, catatan, kategori)
melewati `Inti.esc()`. Uji baru menyuntikkan `<img onerror>`, `<svg onload>`,
dan `</script><script>`: tidak ada elemen disuntik, tidak ada eksekusi, teks
tampil harfiah.

## 5. Hasil pengujian

Semua dijalankan sungguhan dengan Chromium; tidak ada mock atau skip.

| Suite | Hasil |
|---|---|
| uji-mingguan | 46 / 46 |
| uji-panduan | 36 / 36 |
| uji-kuitansi | 49 / 49 |
| uji-font | 74 / 74 |
| uji-qa-rilis (baru) | 34 / 34 |
| uji-landing | 48 / 48 |
| uji-animasi | 197 / 197 |
| uji-hp | 190 / 190 |
| uji-masuk | 80 / 80 |
| uji-logo | 118 / 118 |
| uji-google | 57 / 57 |
| uji-pembuka | 38 / 38 |
| uji-cerita | 42 / 42 |
| uji-pesanan | 40 / 40 |
| uji-dua-aplikasi | 38 / 38 |
| uji-stok | 37 / 37 |
| uji-pos | 30 / 30 |
| uji-rekap-csv | 26 / 26 |
| uji-multi-outlet | 26 / 26 |
| uji-paket | 25 / 25 |
| uji-pemasok | 25 / 25 |
| uji-kosong | 25 / 25 |
| uji-sinkron | 23 / 23 |
| uji-pwa | 22 / 22 |
| uji-kategori | 19 / 19 |
| uji-tema-gelap | 19 / 19 |
| uji-native | 19 / 19 |
| uji-terbit-otomatis | 18 / 18 |
| uji-pelanggan | 17 / 17 |
| uji-menu-publik | 16 / 16 |
| uji-tenant-admin | 16 / 16 |
| uji-dev | 14 / 14 |
| uji-akar | 13 / 13 |
| uji-audit | 13 / 13 |
| uji-tenant-klien | 12 / 12 |
| uji-audit-admin | 11 / 11 |
| uji-pembuka-apk | 11 / 11 |
| uji-client-id | 8 / 8 |
| uji-gerak-ringan | 8 / 8 |
| uji-playstore | 27 / 27 |
| uji-hitung | 51 / 51 |
| uji-qr | 2 / 2 (menu & ulasan) |
| uji-tata-letak | 11 lebar × 8 modul, 0 overflow |

**Total: 1.739 asersi + 88 kombinasi tata letak, 0 gagal, 45 suite.**

## 6. Browser QA

Skrip: `uji/uji-qa-rilis.py` (34 uji). Tangkapan layar di
`reports/qa-48886cb/`.

| Halaman | Desktop 1440 | Tablet 768 | Ponsel 390 | Kecil 320 |
|---|---|---|---|---|
| Landing | ✓ | ✓ | ✓ | ✓ |
| Pemilik | ✓ | ✓ | ✓ | ✓ |
| Pengelola | ✓ | — | — | — |

Diperiksa dan lulus:

- Tidak ada galat konsol maupun respons HTTP ≥ 400 pada ketiga halaman.
- Tidak ada geser samping di semua lebar (320–1440).
- Satu H1 di landing; semua gambar ber-`alt`; semua tombol punya nama;
  semua input punya label.
- Tujuh tab aplikasi Pemilik terbuka tanpa galat.
- Kartu laporan mingguan tampil, minggu berjalan bertanda "minggu ini".
- Panduan awal tampil 3/4 pada data contoh dan hilang saat semua langkah
  selesai (diuji terpisah di `uji-panduan`).
- Kuitansi terbuka; jendela cetak berisi ringkasan, tanpa tombol/nav.
- Mode offline: aplikasi Pemilik tetap terbuka setelah service worker aktif.
- Huruf termuat dari origin sendiri.

Tangkapan layar: `landing-desktop.png`, `landing-mobile.png`,
`pemilik-panduan.png`, `pemilik-riwayat.png`, `pemilik-kuitansi.png`,
`pemilik-cetak.png`, `pemilik-mobile.png`, `admin.png`.

## 7. Temuan terbuka dan risiko

| ID | Tingkat | Temuan | Dampak | Rekomendasi |
|---|---|---|---|---|
| O-1 | Sedang | `POST /api/pesanan` memakai `harga`/`total` kiriman pelanggan; server tidak menghitung ulang dari menu terbit | Pelanggan dapat mengirim total lebih rendah; pemilik tetap memverifikasi pembayaran manual, jadi tidak ada uang bergerak otomatis | Hitung ulang harga dari menu tenant/berkas terbit, tolak pesanan bila menu tidak ada. Perlu keputusan produk karena pesanan dari warung yang belum menerbitkan menu akan ditolak |
| O-2 | Rendah | Server uji lokal (`python -m http.server`) mengirim WOFF2 sebagai `application/octet-stream` | Tidak ada; Chromium tetap memuat. GitHub Pages mengirim `font/woff2` | Tidak perlu tindakan; catat sebagai batas lingkungan uji |
| O-3 | Rendah | Kunci `wgd-pemilik-panduan-v1` berlaku per perangkat, bukan per akun/tenant | Dua akun di satu perangkat berbagi status sembunyikan | Konsisten dengan data usaha yang juga per perangkat; ubah hanya bila data dipartisi per akun |
| O-4 | Rendah | Cetak diuji sebagai dokumen Chromium, bukan printer thermal 58/80 mm | Tata letak fisik belum terukur | Uji cetak nyata sebelum menjual fitur kuitansi sebagai siap cetak |
| O-5 | Info | Belum ada CSP di hosting (SEC-06) | Risiko XSS di masa depan lebih besar | Tambahkan CSP `font-src 'self'`, `connect-src` sesuai kebutuhan |
| O-6 | Info | Tidak ada kode refund di repo; Refund V2 tidak aktif | Tidak berlaku | Tidak ada tindakan |
| O-7 | Info | Tidak ada Cloudflare D1/staging guard di repo ini | Tidak berlaku | Tidak ada tindakan |

Catatan O-1: temuan ini **bukan regresi `48886cb`** dan tidak memengaruhi empat
fitur yang diaudit. Perilaku endpoint terbuka sudah didokumentasikan di
`AGENTS.md`, dengan verifikasi pembayaran manual sebagai penjaga. Status rilis
tetap B, bukan C, selama pembayaran otomatis tidak diaktifkan.

## 8. Keterbatasan pengujian

- Uji cetak mengganti `window.print()` dengan penghitung; dialog cetak asli dan
  printer fisik tidak dijalankan.
- Pembaruan service worker diuji dengan membuat cache versi lama lalu
  membiarkan aktivasi membuangnya; bukan dengan memasang skrip SW lama
  sungguhan.
- MIME WOFF2 diuji di server lokal; header produksi GitHub Pages tidak diukur
  langsung dari sesi ini.
- Lighthouse/WebPageTest tidak dijalankan; metrik memakai Chromium lokal.

## 9. Perubahan berkas

Kode:

- `warung-go-digital/bersama/data.js`
- `warung-go-digital/pemilik/app.js`

Uji:

- `uji/uji-mingguan.py` (27 → 46)
- `uji/uji-panduan.py` (23 → 36)
- `uji/uji-kuitansi.py` (28 → 49)
- `uji/uji-font.py` (49 → 74)
- `uji/uji-qa-rilis.py` (baru, 34)

Dokumentasi dan bukti:

- `docs/testing/FINAL_INTEGRATION_QA_48886CB.md` (laporan ini)
- `docs/testing/TEST_RESULTS.md`
- `docs/development/PROJECT_PROGRESS.md`
- `AGENTS.md`
- `README.md`
- `reports/qa-48886cb/*.png`

## 10. Kesimpulan

Empat fitur terbaru dapat diterima masuk antrean rilis: perhitungan minggu
tahan terhadap kabisat, pergantian bulan/tahun, tengah malam, dan minggu tanpa
catatan; panduan tidak memberi kemajuan palsu dan pulih setelah data dihapus;
kuitansi memakai satu jalur cetak, aman terhadap XSS, dan terisolasi per
outlet; huruf disajikan sendiri, masuk cache inti, terbawa ke APK/ZIP, dan
tetap tersedia offline.

Keputusan rilis tetap memerlukan peninjauan pemilik karena O-1 (harga pesanan
dari klien) dan O-4 (cetak fisik belum diuji). Tidak ada push, deploy, migrasi,
atau perubahan production dalam tugas ini.
