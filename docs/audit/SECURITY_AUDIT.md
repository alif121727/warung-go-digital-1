# Audit Keamanan

Model ancaman singkat: situs statis tanpa basis data pusat. Data usaha tinggal
di `localStorage` perangkat. Satu-satunya permukaan bersama adalah server
sinkron opsional (`sinkron/server.mjs`) dan berkas menu terbit
(`menu/<id>.json`). Karena itu risiko terbesar bukan "penyusup database",
melainkan **data yang dibaca peramban pelanggan** (XSS) dan **penyalahgunaan
endpoint terbuka**.

## Temuan

### SEC-01 — XSS tersimpan pada tautan pembayaran · Tinggi · Diperbaiki

- **Bukti:** `app/menu.js` menaruh `t.tautan` ke `href` setelah `esc()`.
  `esc()` meng-escape HTML, bukan skema URL; `javascript:alert(1)` tetap sah.
- **Dampak:** siapa pun yang bisa menyunting berkas menu atau server bisa
  menjalankan skrip di origin situs saat pelanggan menekan tombol bayar.
- **Perbaikan:** `tautanAman(nilai)` hanya mengembalikan URL bila skemanya
  `http:`/`https:`; selain itu tombol tidak dirender sebagai tautan aktif.
  Server sinkron menyaring `tautan` dengan aturan yang sama sebelum menyimpan.
- **Verifikasi:** `uji/uji-menu-publik.py` memuat menu dengan `tautan`
  berbahaya dan memastikan tidak ada `href="javascript:`.

### SEC-02 — Perbandingan kunci tidak waktu-tetap · Tinggi · Diperbaiki

- **Bukti:** `sinkron/server.mjs` memakai `kunci !== KUNCI_TULIS`.
- **Dampak:** perbandingan string bisa membocorkan panjang/awalan kunci lewat
  perbedaan waktu.
- **Perbaikan:** `kunciCocok()` memakai `crypto.timingSafeEqual`; panjang
  disamakan lebih dulu agar tidak melempar.
- **Catatan:** kunci tetap dikirim di header `x-kunci`; jalankan server di
  balik HTTPS.

### SEC-03 — `POST /api/pesanan` tanpa batas laju · Tinggi · Diperbaiki

- **Bukti:** endpoint sengaja terbuka (pelanggan tidak punya kunci), penyimpanan
  dibatasi 400 pesanan.
- **Dampak:** pengiriman massal bisa mendorong pesanan asli keluar dari daftar.
- **Perbaikan:** pembatas token per IP (20 permintaan / 10 menit), batas ukuran
  badan, validasi bentuk, dan batas 60 item per pesanan.

### SEC-04 — `/api/status` membocorkan data · Sedang · Diperbaiki

- **Bukti:** `jumlahLaporan` dikembalikan tanpa kunci.
- **Perbaikan:** endpoint meminta kunci baca/tulis.

### SEC-05 — Gerbang masuk berjalan di peramban · Sedang · Diterima

- **Bukti:** `bersama/masuk.js` memeriksa PBKDF2 di klien; tidak ada server
  yang memverifikasi sesi.
- **Kenyataan:** ini penjaga pintu, bukan brankas. Siapa pun yang membuka
  DevTools dapat membaca/menulis `localStorage` perangkatnya sendiri.
- **Mengapa diterima:** tidak ada data pusat yang dilindungi gerbang ini.
  Data Pemilik dan Pengelola terpisah kuncinya. Batas ini ditulis terang-terangan
  di panel "Akun saya".
- **Yang tetap dijaga:** kata sandi tidak disimpan apa adanya (PBKDF2-SHA256,
  310.000 putaran untuk akun baru; akun lama 150.000 dinaikkan saat login),
  garam 16 bita, perbandingan waktu-tetap, pembatasan percobaan masuk,
  sesi terikat `akunId`/`versi`, tidak ada akun bawaan berkata-sandi tetap,
  dan akun pengelola terakhir tidak bisa dihapus.

### SEC-06 — Token penerbitan GitHub di `localStorage` · Sedang · Terbuka

- **Bukti:** `app/terbit.js` menyimpan token di `wgd-terbit-v1`.
- **Risiko:** token halus dengan izin `Contents: Read and write` bisa dibaca
  skrip lain di origin yang sama (mis. bila ada XSS baru) dan tidak punya
  kedaluwarsa di sisi aplikasi.
- **Saran:** opsi "simpan hanya untuk sesi ini" (`sessionStorage`), validasi
  cakupan token sebelum disimpan, dan tampilkan tanggal kedaluwarsa. Token
  sebaiknya dibatasi ke satu repositori.

### SEC-07 — CORS bawaan `*` · Rendah · Terbuka

- **Bukti:** `sinkron/server.mjs` memakai `ASAL` dari env, bawaan `*`.
- **Saran:** isi `ASAL=https://alif121727.github.io` saat produksi.

### SEC-08 — Impor berkas dipercaya setelah validasi bentuk · Rendah · Diterima

- `Data.bacaLaporan()` memeriksa penanda, memaksa angka non-negatif, memotong
  panjang teks, dan menolak tanggal tidak sah. Tidak ada eksekusi kode dari
  berkas. Risiko tersisa: laporan palsu yang tampak sah — memang tidak bisa
  dibedakan tanpa tanda tangan digital, dan itu di luar lingkup alat gratis ini.

## Yang diperiksa dan bersih

- Tidak ada kunci API, kata sandi, atau token yang ditulis di kode sumber.
- Tidak ada `eval`, `new Function`, atau `document.write` pada kode aplikasi.
- Semua `innerHTML` yang menyisipkan data pengguna memakai `esc()`/`Inti.esc()`.
- Tautan `target="_blank"` memakai `rel="noopener"`.
- Formulir memakai `type` yang tepat; tidak ada data sensitif di URL.
- `robots.txt` menutup panel dalam.
- Service worker tidak menyimpan respons API ber-kunci di cache publik.

## Rekomendasi berurutan

1. Batasi token penerbitan ke satu repositori + opsi sesi saja (SEC-06).
2. Isi `ASAL` eksplisit saat server sinkron dipakai (SEC-07).
3. Bila kelak ada backend nyata, pindahkan verifikasi sesi ke server dan
   gunakan cookie `HttpOnly` + `SameSite`.
4. Tambahkan Content-Security-Policy di hosting. Huruf kini disajikan sendiri,
   jadi CSP cukup mengizinkan `'self'` untuk font; `wa.me` dan
   `maps.google.com` tetap perlu diizinkan eksplisit untuk tautan/peta.

## Sesi 4 — multi-tenant & audit lokal (2026-12-10)

### Ditutup

- **Isolasi tenant di server**: kunci tulis/baca per tenant; data di
  `tenant-<id>.json`; kunci tenant A ditolak 401 pada tenant B. Diuji
  `uji/uji-multitenant.py` 19/19.
- **Pembuatan tenant hanya dengan kunci admin** (`KUNCI_ADMIN`), dibatasi
  20 permintaan/menit per IP; ID disanitasi; duplikat 409. Bila kunci admin
  kosong, endpoint menjawab 503.
- **Daftar tenant tidak membocorkan kunci**; hanya id, nama, waktu.
- **Klien tenant** mengirim header kunci yang benar dan membaca bentuk
  `laporan[]` yang lolos `Data.bacaLaporan`; diuji `uji/uji-tenant-klien.py`
  7/7.
- **Developer Center** tidak mengekspor nama, WA, atau kunci; hanya hitungan
  dan status. Halaman `noindex` + `Disallow: /dev/`.
- **Audit lokal** mencatat aksi sensitif di perangkat pemilik/pengelola.

### Sisa risiko (jangan diklaim tertutup)

- ~~Kunci tenant disimpan apa adanya~~. Sekarang disimpan sebagai hash scrypt
  (`scrypt$N$r$p$salt$hash`); kunci asli hanya dikembalikan sekali saat tenant
  dibuat. Registry lama dimigrasikan otomatis saat server dimuat. Tetap perlu
  HTTPS dan perlindungan berkas server.
- **Menu publik dan pesanan tenant** memakai berkas terpisah
  (`tenant-<id>-menu.json`, `tenant-<id>-pesanan.json`). Kunci tenant A ditolak
  401 saat membaca/mengubah data tenant B. `POST pesanan` tetap terbuka untuk
  pelanggan, dengan validasi bentuk, batas 60 item, dan pembatasan laju.
- **Server produksi**: `/health` tanpa data bisnis, header `nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, batas waktu
  header/permintaan, dan `TRUST_PROXY` opt-in agar `X-Forwarded-For` tidak
  bisa dipalsukan saat server dibuka langsung. Contoh deploy memakai Caddy
  untuk HTTPS dan volume data terpisah; `.env` diabaikan git.
- **Panel Tenant**: kunci admin hanya disimpan di `sessionStorage` dan bisa
  dilupakan. `DELETE /api/v1/tenant/:id` khusus admin; kunci tenant yang
  dihapus langsung tidak berlaku. Panel tidak pernah menampilkan kunci tenant
  lagi setelah modal awal.
- **Belum ada HTTPS/domain produksi**; server contoh berjalan di HTTP lokal.
- **Audit masih lokal** dan bisa diubah pemegang perangkat. Bukan audit
  server tahan manipulasi.
- **Belum ada backend produksi** (Supabase/Firebase/hosting). Fondasi ini
  belum boleh disebut SaaS multi-tenant siap produksi.
- **Multi-outlet** memakai satu ID per outlet; laporan tetap dipisah per
  `warung.id`, sehingga kunci tenant tidak membuka data tenant lain.


### SEC-09 — JWT Google dipercaya setelah decode saja · Kritis · Diperbaiki

- **Bukti:** `bersama/masuk.js` versi lama hanya men-decode payload JWT dan
  memakai `cariUsername(...) || akunPeran(peran)`. Akun Google yang tidak cocok
  bisa jatuh ke akun pertama seperan.
- **Dampak:** siapa pun yang bisa memanggil callback Google dengan token
  buatan dapat membuka akun pemilik yang sudah ada.
- **Perbaikan:** `verifikasiGoogle()` memeriksa token ke
  `oauth2.googleapis.com/tokeninfo` (`aud`, `iss`, `exp`,
  `email_verified`), tidak ada fallback ke akun pertama, dan hanya akun yang
  sudah tertaut `google.sub`/`google.email` yang boleh masuk.
- **Verifikasi:** audit statis + `uji/uji-masuk.py`; uji jaringan Google tidak
  dijalankan karena repo tidak memegang Client ID.
