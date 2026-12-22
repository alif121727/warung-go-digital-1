# Menjalankan Server Sinkron di Produksi (Ringkas)

> **Panduan lengkap ada di [`PANDUAN-DEPLOY-PUBLIK.md`](PANDUAN-DEPLOY-PUBLIK.md).**
> Berkas ini hanya ringkasan cepat. Untuk langkah DNS, firewall, uji dari HP,
> cadangan, dan pemecahan masalah, buka panduan lengkap itu.

Panduan ini memakai **Docker Compose + Caddy** agar HTTPS otomatis. Server
Node tidak perlu dependensi.

## 1. Prasyarat

- VPS/VM dengan Docker + Docker Compose.
- Domain atau subdomain yang **A record**-nya sudah menunjuk ke IP server.
- Port **80** dan **443** terbuka. Port **8787 tidak perlu dibuka** ke publik.

## 2. Siapkan setelan

```bash
cd sinkron
cp .env.contoh .env
openssl rand -hex 32   # jalankan 3x untuk KUNCI_ADMIN/TULIS/BACA
```

Isi `.env`:

```env
DOMAIN=sinkron.domain-anda.id
KUNCI_ADMIN=<hasil acak>
KUNCI_TULIS=<hasil acak>
KUNCI_BACA=<hasil acak>
ASAL=https://alif121727.github.io
```

`.env` berisi rahasia. **Jangan commit**, jangan kirim lewat obrolan.

## 3. Jalankan

```bash
docker compose up -d --build
docker compose ps
curl https://sinkron.domain-anda.id/health
```

Balasan sehat:

```json
{"ok":true,"layanan":"warung-go-digital-sinkron","waktu":"..."}
```

Caddy mengurus sertifikat Let's Encrypt. Data tersimpan di volume Docker
`wgd_data` (di dalam container: `/app/data`), sertifikat di `caddy_data`.

## 4. Buat tenant pertama

Cara termudah: buka **Panel Pengelola → tab Tenant**, isi alamat server dan
`KUNCI_ADMIN`, lalu tekan **Buat tenant**. Kunci tulis/baca hanya muncul sekali.

Alternatif lewat curl:

```bash
curl -sS https://sinkron.domain-anda.id/api/v1/tenant \
  -H "content-type: application/json" \
  -H "x-kunci-admin: $KUNCI_ADMIN" \
  -d '{"id":"warung-bu-tini","nama":"Warung Bu Tini"}'
```

Balasan memuat `kunciTulis` dan `kunciBaca` **sekali saja**. Simpan di tempat
aman; server hanya menyimpan hash scrypt.

## 5. Hubungkan aplikasi

- **Pemilik** → tab Sinkron: alamat `https://sinkron.domain-anda.id`,
  ID tenant, kunci tulis.
- **Pengelola** → tab Sinkron: alamat sama, ID tenant, kunci baca.
- **Penerbitan Menu Otomatis** → pilih server, isi alamat, ID tenant, kunci
  tulis.

## 6. Cadangan

Data berupa berkas JSON. Cadangkan seluruh folder `data/`:

```bash
cd sinkron
mkdir -p cadangan
docker compose exec -T server tar czf - -C /app data \
  > "cadangan/data-$(date +%F-%H%M).tgz"
```

Simpan salinan di luar server (objek storage/komputer lain). Uji pemulihan:

```bash
docker compose stop server
docker compose run --rm -T server tar xzf - -C /app < cadangan/data-YYYY-MM-DD-HHMM.tgz
docker compose start server
curl https://sinkron.domain-anda.id/health
```

Jadwalkan dengan cron, misalnya tiap hari 02.00, dan hapus cadangan lama
setelah disalin keluar.

## 7. Memperbarui

```bash
git pull
cd sinkron
docker compose up -d --build
docker compose logs --tail=50 server
```

## 8. Keamanan yang sudah diterapkan

- Kunci tenant di-hash scrypt; kunci asli hanya ditampilkan saat dibuat.
- Kunci admin hanya untuk membuat/mendaftar tenant, tidak bisa membaca data.
- `TRUST_PROXY=1` hanya karena server berada di belakang Caddy. Jangan
  menyalakannya bila port 8787 terbuka langsung.
- Header `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`.
- Batas laju pesanan/tenant dan batas ukuran badan permintaan.
- `/health` tidak membocorkan data bisnis.

## 9. Batas yang belum ditangani

- **Satu server, satu berkas JSON per tenant.** Belum ada replika/HA.
- **Belum ada multi-outlet.**
- **Belum ada audit server tahan manipulasi.**
- Untuk banyak tenant, pindah ke PostgreSQL/Supabase dengan row-level
  security; struktur endpoint dapat dipertahankan.
