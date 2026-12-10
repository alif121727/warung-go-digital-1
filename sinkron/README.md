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
`GET /api/status` (kunci baca/tulis). Tetap dipakai tab Sinkron bila ID tenant
kosong.

## Multi-tenant v1

| Metode | Jalur | Kunci |
|---|---|---|
| `POST` | `/api/v1/tenant` | admin; buat tenant, balas kunci tulis/baca **sekali** |
| `GET` | `/api/v1/tenant` | admin; daftar tenant tanpa kunci |
| `POST` | `/api/v1/tenant/:id/laporan` | tulis tenant |
| `GET` | `/api/v1/tenant/:id/laporan` | baca tenant; balas `laporan[]` |
| `GET` | `/api/v1/tenant/:id/status` | baca/tulis tenant |

Data tiap tenant di `tenant-<id>.json` (folder yang sama dengan `DATA`).
Kunci tenant disimpan apa adanya pada server contoh ini; untuk produksi
simpan hash dan jalankan di HTTPS. Belum ada klaim siap produksi.
