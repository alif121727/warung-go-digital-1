# Audit Sistem Login — Warung Go Digital

Tanggal: 2026-12-13
Ruang lingkup: `warung-go-digital/pemilik/`, `warung-go-digital/admin/`,
`warung-go-digital/bersama/masuk.js`, `warung-go-digital/bersama/masuk.css`,
APK Capacitor, dan `sinkron/server.mjs`.

## Ringkasan

Login Warung Go Digital adalah **gerbang lokal** yang berjalan di peramban/
WebView. Tidak ada layanan autentikasi server: akun, hash kata sandi, dan sesi
disimpan di `localStorage` perangkat. Arsitektur ini disengaja agar aplikasi
tetap bisa dipakai tanpa server, tetapi ia punya batas yang harus dinyatakan
jujur.

Audit ini menemukan tiga masalah keamanan yang bisa diperbaiki tanpa mengubah
arsitektur, dan dua batasan yang tidak bisa diselesaikan hanya dari kode
frontend.

## Kondisi yang sudah tersedia

- Gerbang menutup `pemilik/` dan `admin/` sebelum `jalan()` dijalankan.
- Login nama pengguna + kata sandi; kredensial bebas (1–40 / 1–128 karakter).
- Akun pertama bisa dibuat dari layar masuk.
- Hash PBKDF2-SHA256 + garam acak 16 bita; perbandingan waktu tetap.
- Sesi "Tetap masuk" 30 hari; tanpa centang 12 jam.
- Logout menghapus sesi lokal dan memuat ulang halaman.
- Pengelola dapat membuat/menghapus akun dan mengganti kata sandi sendiri.
- Akun lama dari kunci per peran dimigrasikan ke `wgd-akun-v1`.
- Data usaha tetap terpisah: `wgd-pemilik-v1` dan `wgd-admin-v1`.

## Temuan dan status

### AUTH-01 — Token Google dipercaya tanpa verifikasi (KRITIS, diperbaiki)

**Bukti lama:** `isiToken()` hanya memotong dan men-decode payload JWT. Callback
Google memakai `cariUsername(...) || akunPeran(peran)`, sehingga akun Google
mana pun yang tidak cocok akan jatuh ke **akun pertama seperan**. Siapa pun
yang bisa memanggil callback dengan token buatan dapat membuka akun pemilik
yang sudah ada.

**Perbaikan:**
- `verifikasiGoogle()` memanggil `https://oauth2.googleapis.com/tokeninfo`,
  lalu memeriksa `aud`, `iss`, `exp`, dan `email_verified`.
- Tidak ada lagi fallback ke `akunPeran(peran)`.
- Google hanya masuk ke akun yang sudah tertaut (`google.sub` atau
  `google.email`); bila belum ada, akun baru dibuat dengan nama pengguna unik.

**Status:** COMPLETED. Tidak ada uji jaringan Google otomatis karena repo
tidak memegang Client ID; alur diverifikasi secara statis dan tetap memakai
kata sandi sebagai jalur utama.

### AUTH-02 — Putaran PBKDF2 terlalu rendah (SEDANG, diperbaiki)

**Bukti lama:** `PBKDF2_ULANGAN = 150000` untuk akun baru.

**Perbaikan:**
- Akun baru memakai **310.000** putaran.
- Akun lama menyimpan `sandiIterasi`; saat login berhasil, hash 150.000
  dinaikkan diam-diam ke 310.000 tanpa mengubah kata sandi.
- `gantiSandi()` dan `setelNamaSandi()` selalu menulis jumlah putaran baru.

**Status:** COMPLETED. Diuji `uji-masuk.py` (uji akun lama).

### AUTH-03 — Tidak ada pembatasan percobaan masuk (SEDANG, diperbaiki)

**Bukti lama:** `masukNamaSandi()` langsung memeriksa hash tanpa menghitung
kegagalan.

**Perbaikan:**
- 5 kegagalan → jeda 30 detik.
- 10 kegagalan → jeda 5 menit.
- Hitungan dibersihkan setelah login berhasil.
- Pesan tetap generik: "Nama pengguna atau kata sandi tidak cocok."

**Status:** COMPLETED. Ini pembatas lokal, bukan pengganti rate limit server.

### AUTH-04 — Sesi tidak terikat ke akun/versi (SEDANG, diperbaiki)

**Bukti lama:** sesi hanya menyimpan `{peran, username, ingat, sejak,
kedaluwarsa}`; menghapus akun lalu membuat akun baru dengan nama pengguna
yang sama bisa membuat sesi lama tetap dianggap sah.

**Perbaikan:**
- Sesi menyimpan `akunId` dan `versi`.
- `sesiAktif()` menolak sesi bila akun sudah tidak ada, `akunId` berbeda, atau
  `sesiVersi` berubah.
- Mengganti kata sandi menaikkan `sesiVersi`; sesi yang sedang dipakai
  diperbarui, sesi lain (bila ada) menjadi tidak sah.

**Status:** COMPLETED.

### AUTH-05 — Tidak ada autentikasi lintas perangkat (TINGGI, BLOCKED)

**Bukti:** `wgd-akun-v1` hanya ada di `localStorage`. Web
(`https://alif121727.github.io`) dan APK (`https://localhost`) adalah origin
berbeda. `sinkron/server.mjs` belum punya endpoint akun/login; yang ada hanya
tenant, laporan, menu, dan pesanan.

**Dampak:** akun yang dibuat di APK tidak bisa dipakai di web, dan sebaliknya.
Menghapus data situs atau memasang ulang APK juga menghapus akun lokal.

**Status:** BLOCKED. Butuh backend akun (Supabase/Firebase atau endpoint
`/api/v1/auth/*` di server sinkron) beserta verifikasi sesi di server. Jangan
mengklaim fitur ini sudah ada sebelum endpoint dan uji lintas perangkat dibuat.

### AUTH-06 — Pemulihan kata sandi belum tersedia (SEDANG, BLOCKED)

**Bukti:** layar "Lupa kata sandi" hanya menjelaskan bahwa pemulihan lewat
surel belum tersedia. Tidak ada layanan surel di proyek.

**Status:** BLOCKED. Jangan membuat layar "tautan sudah dikirim" palsu. Jalur
yang benar saat ini: pengelola membuat akun baru atau pengguna mengganti kata
sandi dari panel "Akun saya" selama masih bisa masuk.

### AUTH-07 — Sesi lokal bukan brankas (SEDANG, batasan diterima)

**Bukti:** sesi dan hash berada di `localStorage`; perangkat yang dikuasai
penyerang dapat membaca/mengubahnya.

**Status:** ACCEPTED LIMITATION. Ini penjaga pintu, bukan brankas. Ditulis
terang-terangan di panel "Akun saya" dan tetap menjadi alasan utama backend
akun diperlukan untuk skenario multi-perangkat.

### AUTH-08 — Peran masih dua (RENDAH, roadmap)

**Bukti:** `AWALAN = { pemilik, pengelola }`; belum ada kasir, staf, atau
manajer cabang dengan izin terpisah.

**Status:** NOT STARTED. Masuk roadmap Tahap 10/12; jangan menambahkan peran
setengah jadi tanpa aturan otorisasi di server.

## Uji yang dijalankan

| Suite | Hasil | Cakupan |
|---|---|---|
| `uji/uji-masuk.py` | **80 / 80 lulus** | Gerbang, hash, migrasi 150k→310k, sesi, throttle, akun lama, peran |
| `uji/uji-dua-aplikasi.py` | **38 / 38 lulus** | Batas kunci data Pemilik vs Pengelola |
| `uji/uji-hp.py` | **190 / 190 lulus** | 320–768 px, target sentuh, overflow |
| `uji/uji-tema-gelap.py` | **19 / 19 lulus** | Kontras dan latar gelap |

## Cara menguji manual

1. Buka `pemilik/` di jendela privat.
2. Buat akun dengan nama pengguna dan kata sandi bebas.
3. Tutup tab, buka lagi: aplikasi harus tetap masuk.
4. Klik "Keluar", lalu buka `pemilik/` langsung: gerbang harus muncul.
5. Masukkan kata sandi salah 5 kali: muncul pesan "Terlalu banyak percobaan".
6. Tunggu 30 detik, masuk dengan kata sandi benar: harus berhasil.
7. Buka "Akun saya" → ganti kata sandi → keluar → masuk dengan kata sandi baru.
8. Ulangi pemeriksaan gerbang untuk `admin/`; sesi Pemilik tidak boleh membuka
   Pengelola.

## Risiko tersisa

- **Cross-device auth** belum ada (BLOCKED).
- **Server-side revocation** belum ada; logout hanya lokal.
- **Google login** membutuhkan koneksi ke tokeninfo dan Client ID; tanpa itu
  tombol tidak muncul.
- **Rate limit lokal** bisa dilewati dengan menghapus `localStorage`; ini
  konsekuensi arsitektur tanpa server.
- **Pemulihan akun** belum ada.
