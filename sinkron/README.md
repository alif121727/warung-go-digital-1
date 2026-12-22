# Server Sinkron

Node tanpa dependensi. Jalankan:

```bash
KUNCI_TULIS=... KUNCI_BACA=... KUNCI_ADMIN=... node sinkron/server.mjs
```

Variabel lingkungan:

| Variabel | Guna |
|---|---|
| `PORT` | Port (bawaan 8787) |
| `DATA` | Berkas data jalur lama (bawaan `sinkron/data/laporan.json`) |
| `KUNCI_TULIS` / `KUNCI_BACA` | Kunci jalur lama `/api/laporan` |
| `KUNCI_ADMIN` | Wajib untuk membuat/mendaftar tenant v1 |

## Jalur lama

`POST /api/laporan` (kunci tulis), `GET /api/laporan` (kunci baca),
`GET /api/status` (kunci baca/tulis). `GET /health` tidak perlu kunci dan
hanya memeriksa kesehatan server. Tetap dipakai tab Sinkron bila ID tenant
kosong.

## Multi-tenant v1

| Metode | Jalur | Kunci |
|---|---|---|
| `POST` | `/api/v1/tenant` | admin; buat tenant, balas kunci tulis/baca **sekali** |
| `GET` | `/api/v1/tenant` | admin; daftar tenant + jumlah laporan/pesanan |
| `DELETE` | `/api/v1/tenant/:id` | admin; hapus tenant + berkasnya |
| `POST` | `/api/v1/tenant/:id/laporan` | tulis tenant |
| `GET` | `/api/v1/tenant/:id/laporan` | baca tenant; balas `laporan[]` |
| `GET` | `/api/v1/tenant/:id/status` | baca/tulis tenant |
| `POST` | `/api/v1/tenant/:id/menu-publik` | tulis/baca tenant; terbitkan menu |
| `GET` | `/api/v1/tenant/:id/menu` | publik; menu etalase + angka laris |
| `POST` | `/api/v1/tenant/:id/pesanan` | publik; pelanggan membuat pesanan |
| `GET` | `/api/v1/tenant/:id/pesanan?w=<id>` | baca/tulis tenant |
| `POST` | `/api/v1/tenant/:id/pesanan-ubah` | baca/tulis tenant |

Data tiap tenant di `tenant-<id>.json` (laporan), `tenant-<id>-menu.json`
(menu publik), dan `tenant-<id>-pesanan.json` (pesanan).
Panel Pengelola punya tab **Tenant** untuk memuat daftar, membuat tenant, menyalin kunci sekali, dan menghapus tenant. Kunci admin disimpan hanya di `sessionStorage` tab itu.

Kunci tenant disimpan sebagai hash scrypt; kunci asli hanya dikembalikan sekali
saat tenant dibuat. Registry lama dimigrasikan saat server dimuat. Tetap
jalankan di HTTPS dan lindungi berkas server. Belum ada klaim siap produksi.

## Produksi (Docker + HTTPS)

Panduan lengkap: `PANDUAN-DEPLOY-PUBLIK.md` (DNS, firewall, tenant,
uji dari HP, cadangan, troubleshooting). Ringkasan cepat: `PANDUAN-PRODUKSI.md`.

Ringkas:

```bash
cp .env.contoh .env    # isi domain + 3 kunci acak + ASAL
docker compose up -d --build
curl https://domain-anda.id/health
```

Jangan buka port 8787 ke publik; Caddy meneruskan dari 80/443.
