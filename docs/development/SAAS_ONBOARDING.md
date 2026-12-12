# Onboarding SaaS Multi-Tenant (Fondasi)

Status: **fondasi lokal**, belum produksi. Jangan memasarkan sebagai SaaS
multi-tenant siap produksi sebelum daftar periksa di bawah selesai.

## 1. Siapkan server

```bash
KUNCI_ADMIN=$(openssl rand -hex 24) \
KUNCI_TULIS=$(openssl rand -hex 24) \
KUNCI_BACA=$(openssl rand -hex 24) \
node sinkron/server.mjs
```

`KUNCI_TULIS`/`KUNCI_BACA` hanya untuk jalur lama. `KUNCI_ADMIN` diperlukan
untuk membuat tenant.

## 2. Buat tenant

Cara termudah lewat **Panel Pengelola → tab Tenant**: isi alamat server dan
`KUNCI_ADMIN`, tekan **Muat daftar**, lalu **Buat tenant**. Panel menampilkan
kunci tulis/baca sekali; salin saat itu juga. Kunci admin hanya disimpan di
`sessionStorage` tab tersebut dan bisa dilupakan lewat **Lupakan kunci**.

Alternatif curl:

```bash
curl -sS http://localhost:8787/api/v1/tenant \
  -H "content-type: application/json" \
  -H "x-kunci-admin: $KUNCI_ADMIN" \
  -d '{"id":"warung-bu-tini","nama":"Warung Bu Tini"}'
```

Balasan memuat `kunciTulis` dan `kunciBaca`. **Kunci hanya ditampilkan pada
pembuatan**; simpan di tempat aman. Server menyimpan hash scrypt, bukan kunci
asli, dan memigrasikan registry lama saat dimuat. Berkas server tetap harus
dilindungi dan dijalankan di HTTPS.

## 3. Hubungkan aplikasi

**Pemilik** → tab Sinkron:

| Isian | Nilai |
|---|---|
| Alamat server | `http://localhost:8787` (nanti HTTPS) |
| ID tenant | `warung-bu-tini` |
| Kunci | `kunciTulis` |

**Pengelola** → tab Sinkron:

| Isian | Nilai |
|---|---|
| Alamat server | sama |
| ID tenant | `warung-bu-tini` |
| Kunci | `kunciBaca` |

Di panel **Penerbitan Menu Otomatis** (tombol di jendela QR), pilih
**Server sinkron**, isi alamat server, ID tenant, dan kunci tulis. Berkas menu
yang dihasilkan memuat `tenant`, sehingga halaman pelanggan membaca
`/api/v1/tenant/<id>/menu` dan mengirim pesanan ke
`/api/v1/tenant/<id>/pesanan`. Kosongkan ID tenant untuk memakai jalur lama
`/api/laporan` dan `/api/menu`. Jangan mencampur tenant dan jalur lama untuk
warung yang sama.

## 4. Periksa isolasi

- Pemilik hanya bisa menulis tenant-nya; kunci tulis tenant A ditolak 401 di
  tenant B.
- Pengelola hanya membaca tenant yang kuncinya dipegang.
- Data tersimpan di `tenant-<id>.json`; berkas tenant lain tidak boleh
  terbaca lewat API.

Uji otomatis: `python3 uji/uji-multitenant.py` dan
`python3 uji/uji-tenant-klien.py`.

## 5. Daftar periksa sebelum produksi

- [ ] HTTPS + domain, di belakang reverse proxy.
- [x] Kunci tenant di-hash (scrypt), bukan teks biasa.
- [x] Menu publik dan pesanan terisolasi per tenant.
- [ ] `KUNCI_ADMIN` disimpan di secret manager, bukan riwayat shell.
- [ ] Backup harian + uji pemulihan.
- [ ] Pembatasan laju di depan server (reverse proxy/WAF).
- [ ] Log akses server dan audit perubahan data.
- [ ] Kebijakan retensi & penghapusan data pelanggan.
- [ ] Uji beban dan uji pemulihan bencana.
- [ ] Pilihan backend: server Node ini, Supabase, atau Firebase — jangan
      mencampur dua sumber kebenaran.

## 6. Batas yang masih terbuka

- Satu usaha = satu tenant; tenant bisa punya beberapa outlet (`db.outlets[]`).
  Laporan disimpan per `warung.id`, dan menu publik dibaca per outlet.
- Jalur tenant v1 sudah mencakup laporan, menu publik, dan pesanan.
- Data jalur lama yang sudah ada belum dimigrasikan otomatis ke tenant;
  impor ulang atau pindahkan berkasnya dengan sengaja.
- Audit aplikasi masih lokal, bukan audit server.
- Belum ada akun pusat, penagihan, atau panel onboarding otomatis.

Untuk menambah multi-outlet, ubah model data menjadi `tenant → outlet →
catatan`, lalu buat laporan per outlet dan agregat tenant. Jangan hanya
menambahkan daftar outlet di UI tanpa memisahkan data.
