# Panduan Deploy Server Sinkron ke Internet

Panduan ini memasang `sinkron/server.mjs` di VPS agar bisa diakses dari HP
pelanggan, bukan hanya dari komputer lokal. Hasil akhirnya:

```text
https://sinkron.domain-anda.id/health
```

Server ini dibutuhkan untuk:

- pesanan pelanggan sampai ke HP pemilik,
- notifikasi pembayaran berbunyi,
- tautan status pesanan bisa dibuka di HP lain,
- laporan harian pemilik masuk ke Panel Pengelola tanpa kirim berkas manual.

Perkiraan waktu: **20–30 menit** setelah domain aktif. Biaya: VPS + domain
(tidak wajib memakai layanan berbayar lain).

> **Penting:** server ini menyimpan data usaha. Jangan taruh di hosting statis
> atau serverless yang penyimpanannya sementara. Data akan hilang setiap
> deploy ulang bila tidak memakai volume/disk permanen.

---

## Daftar isi

1. [Pilih cara deploy](#1-pilih-cara-deploy)
2. [Prasyarat](#2-prasyarat)
3. [Siapkan domain](#3-siapkan-domain)
4. [Pasang Docker](#4-pasang-docker)
5. [Ambil kode server](#5-ambil-kode-server)
6. [Buat berkas .env](#6-buat-berkas-env)
7. [Jalankan server](#7-jalankan-server)
8. [Buat tenant pertama](#8-buat-tenant-pertama)
9. [Hubungkan aplikasi](#9-hubungkan-aplikasi)
10. [Uji dari HP](#10-uji-dari-hp)
11. [Firewall dan keamanan](#11-firewall-dan-keamanan)
12. [Cadangan dan pemulihan](#12-cadangan-dan-pemulihan)
13. [Memperbarui server](#13-memperbarui-server)
14. [Pindah domain atau server](#14-pindah-domain-atau-server)
15. [Alternatif hosting](#15-alternatif-hosting)
16. [Masalah yang sering muncul](#16-masalah-yang-sering-muncul)
17. [Checklist go-live](#17-checklist-go-live)
18. [Batas yang belum ditangani](#18-batas-yang-belum-ditangani)

---

## 1. Pilih cara deploy

| Cara | Cocok untuk | Catatan |
|---|---|---|
| **VPS + Docker + Caddy** (disarankan) | Produksi kecil, satu server | HTTPS otomatis, data di volume Docker |
| Railway / Render / Fly.io | Tidak ingin mengurus VPS | **Wajib** pasang volume permanen di `/app/data`; paket gratis biasanya tidur |
| VPS tanpa Docker | Sudah punya Node + Caddy/Nginx | Perlu urus systemd dan sertifikat sendiri |
| GitHub Pages / Netlify / Vercel | Hanya situs statis | **Tidak bisa** menjalankan `server.mjs` |

Panduan utama memakai **VPS + Docker Compose + Caddy**. Bagian 15 membahas
alternatif.

---

## 2. Prasyarat

- VPS/VM dengan **Ubuntu 22.04 atau 24.04**, RAM minimal 1 GB.
- Domain atau subdomain, misalnya `sinkron.domain-anda.id`.
- Akses SSH ke VPS.
- Port **22, 80, 443** terbuka. Port **8787 tidak perlu** dibuka ke publik.
- Repositori situs ini sudah ada di VPS, atau bisa di-clone dari GitHub.

Kalau memakai Cloudflare: atur record DNS ke mode **DNS only** (awan abu-abu)
saat pertama kali, agar Caddy bisa mengambil sertifikat Let's Encrypt lewat
HTTP. Proxy oranye bisa dipakai setelah sertifikat berhasil, tetapi bukan
bagian panduan ini.

---

## 3. Siapkan domain

Di panel DNS domain Anda, buat record:

| Jenis | Nama | Nilai | TTL |
|---|---|---|---|
| A | `sinkron` | `IP_VPS_ANDA` | 300 |

Artinya alamat lengkapnya `sinkron.domain-anda.id`.

Cek dari komputer Anda:

```bash
dig +short sinkron.domain-anda.id
```

Harus keluar IP VPS. Bila kosong, tunggu 1–10 menit lalu cek lagi. Jangan
lanjut sebelum DNS benar; Caddy akan gagal mengambil sertifikat.

---

## 4. Pasang Docker

Masuk ke VPS:

```bash
ssh pengguna@IP_VPS_ANDA
```

Pasang Docker resmi (Ubuntu):

```bash
sudo apt update
sudo apt install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"
```

Setelah `usermod`, **keluar lalu masuk lagi** ke SSH agar izin Docker berlaku.
Cek:

```bash
docker --version
docker compose version
```

Kalau muncul "permission denied" saat memakai `docker`, berarti grup belum
berlaku; keluar-masuk SSH lagi.

---

## 5. Ambil kode server

```bash
cd /opt
sudo git clone https://github.com/alif121727/warung-go-digital-1.git
sudo chown -R "$USER":"$USER" /opt/warung-go-digital-1
cd /opt/warung-go-digital-1/sinkron
```

Yang benar-benar dibutuhkan server hanya:

```text
sinkron/
├── server.mjs
├── Dockerfile
├── docker-compose.yml
├── Caddyfile
├── .env.contoh
└── backup.sh
```

Tidak perlu mengunggah folder `warung-go-digital/` ke VPS; situs statis tetap
boleh berada di GitHub Pages/Netlify.

Kalau repo privat, gunakan SSH key atau deploy key. **Jangan** menempel token
GitHub ke URL clone di dalam skrip yang tersimpan.

---

## 6. Buat berkas .env

```bash
cp .env.contoh .env
openssl rand -hex 32   # jalankan 3x: admin, tulis, baca
chmod 600 .env
```

Isi `.env`:

```env
DOMAIN=sinkron.domain-anda.id
KUNCI_ADMIN=<hasil acak 1>
KUNCI_TULIS=<hasil acak 2>
KUNCI_BACA=<hasil acak 3>
ASAL=https://alif121727.github.io
```

Arti tiap nilai:

| Variabel | Guna |
|---|---|
| `DOMAIN` | Nama host tanpa `https://`, tanpa garis miring di akhir |
| `KUNCI_ADMIN` | Membuat/menghapus tenant. Hanya untuk pengelola |
| `KUNCI_TULIS` | Dikirim aplikasi Pemilik/Panel Mitra untuk mengirim data |
| `KUNCI_BACA` | Dipakai Panel Pengelola untuk membaca data |
| `ASAL` | Origin browser yang diizinkan (CORS), mis. `https://alif121727.github.io` |

**Tentang `ASAL`:**

- Server hanya mengirim **satu** nilai `Access-Control-Allow-Origin`.
- Untuk situs web saja, isi origin persis, tanpa garis miring:
  `ASAL=https://alif121727.github.io`.
- Untuk situs **dan** APK, APK berjalan di origin `https://localhost`. Karena
  server belum mendukung daftar origin, pakai `ASAL=*` bila keduanya dipakai.
  Ini bukan pengganti kunci: data tetap dilindungi `KUNCI_TULIS`/`KUNCI_BACA`.
- Jangan menulis `ASAL=https://situs-anda.id/` (ada garis miring); browser akan
  menolak karena origin tidak pernah berakhir dengan `/`.

`.env` berisi rahasia. Jangan commit, jangan kirim lewat WhatsApp, jangan
tempel di kode publik. Berkas ini sudah masuk `.gitignore`.

**Jangan biarkan kunci kosong.** Bila `KUNCI_TULIS` dan `KUNCI_BACA` kosong,
jalur lama `/api/laporan` menjadi terbuka untuk siapa saja. Isi ketiga kunci
sebelum server diarahkan ke internet.

---

## 7. Jalankan server

```bash
docker compose up -d --build
docker compose ps
```

Tunggu 20–60 detik agar Caddy mengambil sertifikat. Cek log:

```bash
docker compose logs --tail=50 caddy
docker compose logs --tail=50 server
```

Cek kesehatan:

```bash
curl -fsS https://sinkron.domain-anda.id/health
```

Balasan sehat:

```json
{"ok":true,"layanan":"warung-go-digital-sinkron","waktu":"..."}
```

Bila `curl` gagal, lihat bagian [Masalah yang sering muncul](#16-masalah-yang-sering-muncul).
Jangan lanjut ke tenant sebelum `/health` berhasil.

Data tersimpan di volume Docker `wgd_data` (di dalam container: `/app/data`).
Sertifikat Caddy di volume `caddy_data`. Jangan menjalankan
`docker compose down -v`: tanda `-v` menghapus volume data.

---

## 8. Buat tenant pertama

### Cara A — lewat Panel Pengelola (disarankan)

1. Buka `https://alif121727.github.io/warung-go-digital-1/admin/`.
2. Masuk dengan akun pengelola. Bila belum ada akun, buat akun lebih dulu.
3. Buka tab **Tenant**.
4. Isi **Alamat server**: `https://sinkron.domain-anda.id`.
5. Isi **Kunci admin (KUNCI_ADMIN)**.
6. Isi nama tenant, misalnya `Warung Bu Tini`. ID boleh dikosongkan.
7. Tekan **Buat tenant**.
8. Salin **ID tenant**, **kunci tulis**, dan **kunci baca** yang muncul.
   Kunci hanya ditampilkan **sekali**.

### Cara B — lewat curl

```bash
curl -sS https://sinkron.domain-anda.id/api/v1/tenant \
  -H "content-type: application/json" \
  -H "x-kunci-admin: KUNCI_ADMIN_ANDA" \
  -d '{"id":"warung-bu-tini","nama":"Warung Bu Tini"}'
```

Balasan memuat `kunciTulis` dan `kunciBaca`. Simpan di tempat aman; server
hanya menyimpan hash scrypt, jadi kunci asli tidak bisa ditampilkan lagi.

| Kunci | Berikan kepada | Jangan diberikan kepada |
|---|---|---|
| `KUNCI_ADMIN` | Pengelola saja | Pemilik, pelanggan, publik |
| `KUNCI_TULIS` | Aplikasi Pemilik/Panel Mitra | Pengelola lain yang tidak perlu |
| `KUNCI_BACA` | Panel Pengelola | Pemilik, pelanggan |

Belum ada fitur rotasi kunci per tenant. Bila kunci bocor, hapus tenant lalu
buat ulang; **data tenant lama ikut terhapus**, jadi cadangkan dulu.

---

## 9. Hubungkan aplikasi

### 9a. Aplikasi Pemilik — kirim laporan harian

1. Buka `https://alif121727.github.io/warung-go-digital-1/pemilik/`.
2. Masuk, lalu buka tab **Sinkron**.
3. Isi:
   - **Alamat server** → `https://sinkron.domain-anda.id`
   - **Kunci kirim (KUNCI_TULIS dari pengelola)** → kunci tulis tenant
   - **ID tenant (opsional)** → ID tenant
4. Tekan **Uji sambungan**. Harus muncul pesan berhasil.
5. Tekan **Simpan**.

Setelah itu catatan harian terkirim sendiri setiap ada perubahan. Jangan
memasukkan `KUNCI_ADMIN` di aplikasi Pemilik.

### 9b. Panel Pengelola — tarik laporan

1. Buka `admin/` → tab **Sinkron**.
2. Isi alamat server, **kunci baca**, dan ID tenant.
3. Simpan, lalu tarik laporan.

### 9c. Panel Mitra — terbitkan menu dan terima pesanan

Ini bagian yang membuat pesanan pelanggan sampai ke server.

1. Buka `https://alif121727.github.io/warung-go-digital-1/app/`.
2. Pilih warung, lalu buka jendela **QR / Terbitkan menu**.
3. Pilih **Penerbitan otomatis**.
4. Pilih metode **Server sinkron**.
5. Isi:
   - **Alamat server sinkron** → `https://sinkron.domain-anda.id`
   - **ID tenant** → ID tenant
   - **Kunci tulis server** → kunci tulis tenant
6. Tekan **Uji sambungan**, lalu **Simpan**.
7. Tekan **Terbitkan menu**.

Setelah pengaturan server disimpan, **tautan/QR menu yang dibuat Panel
Mitra ikut membawa `server` dan `tenant`**. Jadi HP pelanggan otomatis tahu
harus mengirim pesanan ke mana, tanpa perlu mengatur apa pun. Ini penting
karena metode **Server sinkron** tidak menulis berkas menu statis.

Bila memakai metode GitHub (unduh lalu unggah manual), berkas menu juga
boleh memuat dua bidang yang sama sebagai cadangan:

```json
{
  "server": "https://sinkron.domain-anda.id",
  "tenant": "warung-bu-tini"
}
```

Tanpa dua bidang itu (dan tanpa parameter `server` di tautan QR), halaman
menu tetap terbuka tetapi pesanan hanya tersimpan di HP pelanggan dan tidak
sampai ke pemilik.

### 9d. Halaman menu pelanggan

QR harus mengarah ke halaman menu situs, misalnya:

```text
https://alif121727.github.io/warung-go-digital-1/app/menu.html?w=<id-warung>&server=https%3A%2F%2Fsinkron.domain-anda.id&tenant=<id-tenant>
```

Bukan ke alamat server sinkron. Server hanya tempat data pesanan. Tautan
lengkap dengan `server` dan `tenant` dibuat otomatis oleh Panel Mitra setelah
penerbitan server diatur; jangan mengetik ulang kecuali perlu.

---

## 10. Uji dari HP

Lakukan berurutan. Kalau satu langkah gagal, jangan lanjut.

1. **Buka health di browser HP**:
   `https://sinkron.domain-anda.id/health`
   Harus muncul JSON `"ok":true`.
2. **Buka menu lewat QR** di HP pelanggan. Menu harus tampil.
3. **Pesan satu item**, isi nama, lalu kirim.
4. **Buka aplikasi Pemilik** di HP lain, tab **Pesanan**. Pesanan baru harus
   muncul dan bunyi notifikasi berbunyi.
5. **Buka tautan status** dari kartu **Pesanan saya** di HP pelanggan.
   Halaman status harus menampilkan total dan status.
6. **Coba tautan status di HP ketiga** (kirim lewat WhatsApp). Harus tetap
   terbuka tanpa data perangkat pelanggan.
7. **Tandai lunas** dari aplikasi Pemilik. Pelanggan menekan **Perbarui** dan
   status berubah menjadi **Lunas**.

Bila pesanan tidak masuk, periksa:

- menu yang dipakai benar-benar memuat `server` dan `tenant`;
- `ASAL` mengizinkan origin situs/APK;
- `KUNCI_TULIS` benar;
- server hidup (`/health`);
- jam HP dan server tidak jauh berbeda.

---

## 11. Firewall dan keamanan

Pasang firewall dasar:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

Jangan membuka `8787`. Di `docker-compose.yml`, port itu hanya `expose`,
bukan `ports`, sehingga tidak bisa diakses dari internet.

Hal yang harus dijaga:

- Selalu HTTPS. Jangan memakai `http://` untuk server publik; halaman situs
  HTTPS akan memblokir permintaan campuran (mixed content).
- Kunci acak minimal 32 bita (`openssl rand -hex 32` menghasilkan 64 karakter).
- `.env` hanya di server, izin `600`, tidak masuk git.
- `KUNCI_ADMIN` hanya di sesi Panel Pengelola; jangan disimpan di aplikasi
  Pemilik.
- `TRUST_PROXY=1` hanya karena server di belakang Caddy. Jangan menyalakannya
  bila port 8787 terbuka langsung.
- Cadangan berisi data usaha; enkripsi sebelum disimpan di cloud.
- Batas laju disimpan di memori proses. Restart server mereset hitungan.
- Satu server, satu berkas JSON per tenant. Jangan menjalankan dua replika
  dengan volume berbeda untuk tenant yang sama.

---

## 12. Cadangan dan pemulihan

### Cadangan manual

Dari folder `sinkron/`:

```bash
./backup.sh
# atau tentukan folder tujuan:
./backup.sh /var/backups/wgd
```

Hasilnya `data-YYYY-MM-DD-HHMM.tgz` berisi seluruh folder `data/`. Skrip
menghapus cadangan lokal yang lebih tua dari 14 hari.

### Jadwalkan tiap hari

```bash
sudo crontab -e
```

Tambahkan (sesuaikan jalur):

```cron
0 2 * * * cd /opt/warung-go-digital-1/sinkron && ./backup.sh /var/backups/wgd >> /var/log/wgd-backup.log 2>&1
```

Salin cadangan ke komputer lain atau object storage. Jangan hanya
mengandalkan berkas di VPS yang sama.

### Uji pemulihan

Jangan menunggu musibah untuk mencoba restore. Di server uji:

```bash
cd /opt/warung-go-digital-1/sinkron
docker compose stop server
docker compose run --rm -T server tar xzf - -C /app < /var/backups/wgd/data-2026-01-01-0200.tgz
docker compose start server
curl -fsS https://sinkron.domain-anda.id/health
```

Setelah restore, buka aplikasi dan pastikan laporan/pesanan lama muncul.

**Jangan jalankan `docker compose down -v`.** Perintah itu menghapus volume
`wgd_data` beserta semua data. `docker compose down` tanpa `-v` aman.

---

## 13. Memperbarui server

```bash
cd /opt/warung-go-digital-1
git pull
cd sinkron
docker compose up -d --build
docker compose logs --tail=50 server
curl -fsS https://sinkron.domain-anda.id/health
```

Data tetap ada karena berada di volume `wgd_data`. Downtime biasanya hanya
beberapa detik saat container diganti.

Sebelum update besar:

1. jalankan `./backup.sh`;
2. catat versi/commit yang sedang berjalan (`git rev-parse --short HEAD`);
3. baru update.

---

## 14. Pindah domain atau server

### Ganti domain

1. Buat DNS record baru ke IP server.
2. Ubah `DOMAIN` di `.env`.
3. `docker compose up -d` (Caddy mengambil sertifikat baru).
4. Perbarui alamat server di aplikasi Pemilik, Panel Pengelola, dan
   Penerbitan Menu.
5. Terbitkan ulang menu agar `server` di berkas menu ikut berubah.
6. Tautan status lama akan menunjuk alamat lama; minta pelanggan membuka
   tautan baru dari kartu pesanan.

### Pindah VPS

1. Cadangkan data di server lama (`./backup.sh`).
2. Siapkan VPS baru, clone repo, buat `.env` dengan kunci **yang sama**.
3. Salin cadangan ke VPS baru dan restore.
4. Ubah DNS ke IP baru.
5. Jalankan `docker compose up -d --build`, cek `/health`.
6. Perbarui alamat server di aplikasi bila domain berubah.

Kunci tenant tersimpan sebagai hash di `tenant.json`; selama folder `data/`
ikut dipindahkan, kunci lama tetap berlaku.

---

## 15. Alternatif hosting

### Railway / Render / Fly.io

Ketiganya bisa menjalankan Dockerfile ini, tetapi wajib memakai **volume
permanen**:

- Build dari repo, Dockerfile di `sinkron/Dockerfile`.
- Set env: `PORT=8787`, `DATA=/app/data/laporan.json`, `KUNCI_ADMIN`,
  `KUNCI_TULIS`, `KUNCI_BACA`, `ASAL`.
- Mount volume permanen ke `/app/data`.
- Buka port HTTP container; platform memberi HTTPS otomatis.
- Jangan memakai paket gratis yang tidur atau menghapus disk saat redeploy
  untuk data produksi.

Tanpa volume permanen, data hilang setiap deploy. Ini bukan bug server,
melainkan cara kerja filesystem container.

### VPS tanpa Docker

Prasyarat: Node.js 22 dan Caddy/Nginx.

```bash
cd /opt/warung-go-digital-1
PORT=8787 DATA=/opt/warung-go-digital-1/sinkron/data/laporan.json \
KUNCI_ADMIN=... KUNCI_TULIS=... KUNCI_BACA=... ASAL=https://situs-anda.id \
node sinkron/server.mjs
```

Agar berjalan terus, buat unit systemd `/etc/systemd/system/wgd-sinkron.service`:

```ini
[Unit]
Description=Warung Go Digital - server sinkron
After=network.target

[Service]
WorkingDirectory=/opt/warung-go-digital-1
EnvironmentFile=/opt/warung-go-digital-1/sinkron/.env
Environment=PORT=8787
Environment=DATA=/opt/warung-go-digital-1/sinkron/data/laporan.json
ExecStart=/usr/bin/node sinkron/server.mjs
Restart=always
User=www-data

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now wgd-sinkron
sudo systemctl status wgd-sinkron
```

Lalu pasang reverse proxy Caddy/Nginx dari domain ke `127.0.0.1:8787` dan
pastikan HTTPS aktif. Set `TRUST_PROXY=1` hanya bila memang di belakang proxy.

### Yang tidak cocok

- GitHub Pages, Netlify, Vercel statis: tidak menjalankan Node.
- Serverless function dengan filesystem sementara: data hilang.
- Beberapa replika tanpa volume bersama: tenant bisa terbaca berbeda-beda.

---

## 16. Masalah yang sering muncul

| Gejala | Penyebab umum | Tindakan |
|---|---|---|
| `curl` ke `/health` gagal | DNS belum mengarah ke VPS | `dig +short domain`; tunggu propagasi |
| Caddy gagal ambil sertifikat | Port 80 tertutup / Cloudflare proxy | Buka 80, matikan proxy sementara |
| `502 Bad Gateway` | Container server mati | `docker compose logs server`; cek `docker compose ps` |
| `KUNCI_ADMIN belum dipasang` | `.env` tidak terbaca | Cek `docker compose config`; restart |
| CORS error di browser | `ASAL` tidak cocok dengan origin | Samakan origin persis, atau `ASAL=*` untuk web + APK |
| `401 Kunci sinkron salah` | Kunci tulis/baca tertukar | Pemilik pakai `KUNCI_TULIS`, pengelola `KUNCI_BACA` |
| `403` saat buka pesanan | Tenant/ID warung tidak cocok | Pastikan tenant dan `w` sama |
| Pesanan tidak masuk | Menu JSON tidak memuat `server`/`tenant` | Terbitkan ulang lewat metode server |
| Status “Pesanan tidak ditemukan” | Token salah, tenant salah, atau pesanan sudah dibuang | Buka tautan dari kartu pesanan; batas 400 pesanan |
| Data hilang setelah deploy | Volume tidak dipasang / `down -v` | Pasang volume; jangan pakai `-v` |
| Notifikasi tidak bunyi | Aplikasi Pemilik tertutup | Buka aplikasi/PWA; web tidak bisa bunyi saat tertutup |
| Waktu “lewat 30 menit” aneh | Jam server/HP tidak sinkron | Aktifkan NTP di server dan HP |

Perintah diagnosa cepat:

```bash
cd /opt/warung-go-digital-1/sinkron
docker compose ps
docker compose logs --tail=100 server
docker compose logs --tail=100 caddy
docker compose config
curl -i https://sinkron.domain-anda.id/health
```

---

## 17. Checklist go-live

- [ ] DNS `sinkron.domain-anda.id` menunjuk ke VPS.
- [ ] `https://.../health` mengembalikan `ok:true`.
- [ ] Sertifikat HTTPS valid (ikon gembok, bukan peringatan).
- [ ] `KUNCI_ADMIN`, `KUNCI_TULIS`, `KUNCI_BACA` sudah diisi dan disimpan aman.
- [ ] `.env` tidak masuk git dan izinnya `600`.
- [ ] Tenant pertama dibuat; kunci tulis/baca disalin.
- [ ] Aplikasi Pemilik berhasil **Uji sambungan**.
- [ ] Panel Pengelola bisa menarik laporan.
- [ ] Menu diterbitkan lewat server dan memuat `server` + `tenant`.
- [ ] Pesanan dari HP pelanggan muncul di aplikasi Pemilik.
- [ ] Notifikasi pembayaran berbunyi saat aplikasi terbuka.
- [ ] Tautan status terbuka di HP kedua.
- [ ] Cadangan harian berjalan dan pernah diuji restore.
- [ ] Firewall hanya membuka 22/80/443.
- [ ] Tidak ada kunci/rahasia di repo, tangkapan layar, atau obrolan.

---

## 18. Batas yang belum ditangani

- **Satu server, satu berkas JSON per tenant.** Belum ada replika/HA.
- **Belum ada database.** Untuk banyak tenant, pindah ke PostgreSQL/Supabase
  dengan row-level security; struktur endpoint bisa dipertahankan.
- **Belum ada rotasi kunci.** Kunci bocor = hapus tenant (data ikut hilang).
- **Batas laju di memori.** Restart mereset hitungan; bukan rate limit global.
- **Pesanan dibatasi 400 terakhir**, laporan 5.000 terakhir. Data lama dibuang.
- **Notifikasi hanya saat aplikasi terbuka.** Web tidak bisa membunyikan suara
  saat benar-benar tertutup.
- **Belum ada audit server tahan manipulasi.** Audit lokal aplikasi bukan bukti
  server.
- **Pembayaran belum diverifikasi otomatis.** Pemilik tetap menandai lunas
  secara manual.

---

## Ringkasan perintah

```bash
# Di VPS
sudo apt update && sudo apt install -y ca-certificates curl
# pasang Docker (lihat bagian 4)
cd /opt
sudo git clone https://github.com/alif121727/warung-go-digital-1.git
cd warung-go-digital-1/sinkron
cp .env.contoh .env
openssl rand -hex 32   # 3x
nano .env              # isi DOMAIN + 3 kunci + ASAL
chmod 600 .env
docker compose up -d --build
curl -fsS https://sinkron.domain-anda.id/health
```

Setelah itu: buat tenant di Panel Pengelola, hubungkan Pemilik + Panel Mitra,
terbitkan menu, lalu uji pesanan dan tautan status dari dua HP berbeda.
