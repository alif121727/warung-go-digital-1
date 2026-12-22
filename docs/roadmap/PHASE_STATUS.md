# Status Fase Redesign — 2026-12-18

Baseline `936d34e`. Status keseluruhan: **PARTIAL**.

| Fase | Isi | Status | Bukti |
|---|---|---|---|
| A. Audit & fondasi | audit repo, token jarak/gerak/lapisan, dokumentasi sistem desain | **SELESAI** | `docs/design/DESIGN_SYSTEM.md` |
| B. Design system | token baru, aturan komponen, empat berkas gaya | **SEBAGIAN** | token ada; belum satu pustaka lintas aplikasi |
| C. Landing & navigasi | tautan Jelajahi, CTA direktori, halaman `jelajah.html` | **SEBAGIAN** | `uji-jelajah.py` 29/29; hero landing belum dirombak |
| D. Panel Mitra/Pemilik | lencana layanan & harga belum diverifikasi di kartu pesanan | **SEBAGIAN** | `uji-harga-pesanan.py` 19/19 |
| E. Pengalaman pelanggan | cari, saring, keranjang bertahan, checkout, layanan, status pesanan bertoken | **SEBAGIAN** | `uji-shopper.py` 29/29, `uji-status-pesanan.py` 13/13 |
| F. Panel Pengelola/Intelligence | tidak diubah | **BELUM** | — |
| G. Performa & aksesibilitas | pengukuran sebelum/sesudah, target sentuh, kontras | **SEBAGIAN** | `docs/testing/REDESIGN_QA.md` |
| H. Pengujian & dokumentasi | 29 suite, 1.330+ asersi, 0 gagal | **SELESAI** | `docs/testing/REDESIGN_QA.md` |
| I. Rilis & deployment | belum commit/push/deploy | **BELUM** | instruksi eksplisit belum ada |

## Yang belum dikerjakan

- Redesign visual mendalam panel Pengelola/Intelligence.
- Halaman status pesanan pelanggan (butuh kontrak endpoint baru).
- Checkout marketplace (ongkir, alamat, pembayaran digital).
- Skeleton loading standar.
- Uji pengguna nyata dan uji jaringan lambat.

## Catatan

- Semua perubahan masih di working tree, belum di-commit.
- Data contoh tidak ditambahkan ke `menu/index.json`; direktori tetap kosong
  sampai ada warung yang benar-benar menerbitkan menu.
