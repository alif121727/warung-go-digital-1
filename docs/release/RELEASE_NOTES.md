# Catatan Rilis — Audit, Perbaikan, dan Video Promosi

Tanggal: 2026-12-09
Cabang kerja: `main` (perubahan belum di-push kecuali diminta)
Versi APK tidak berubah (`apk/package.json` tetap).

## Ringkasan

Rilis ini tidak menambah fitur besar, tetapi menutup temuan keamanan dan
aksesibilitas, memperbaiki performa pemuatan, menambah uji rumus uang, dan
menghasilkan video promosi 1080p.

## Perubahan

### Keamanan

- Tautan pembayaran menu hanya menerima `http`/`https`.
- Perbandingan kunci server sinkron waktu-tetap.
- Pembatas laju pesanan publik.
- `/api/status` meminta kunci.

### Performa

- Video pembuka diunduh setelah `load`; transfer awal 16,11 MB → 2,43 MB.
- Tidak ada lagi `ERR_ABORTED` pada pemuatan awal.

### Aksesibilitas

- Nama aksesibel tombol tong sampah.
- Label input berkas impor.
- Area tekan tombol lompat adegan diperluas.

### Tampilan

- Bilah tab menu tidak lagi menutupi tombol aksi di layar ≤560 px.

### Pengujian

- `uji/uji-hitung.py` — 51 uji rumus uang.
- Perbaikan uji yang bergantung urutan.

### Media

- Video promosi utama ±86 detik, 1920×1080, 30 fps.
- Potongan 16:9 ±18 detik dan vertikal 1080×1920.
- Storyboard, naskah, subtitle, kredit musik, catatan produksi.

## Verifikasi

Lihat `docs/testing/TEST_RESULTS.md` dan `reports/audit-web.json`.
Ringkas: 0 galat konsol, 0 permintaan gagal, 0 overflow 320–1920 px,
51/51 uji hitung lulus, dan seluruh uji inti lulus.

## Catatan deploy

- GitHub Pages tetap menyajikan `warung-go-digital/`.
- `sw.js` `VERSI` dinaikkan bila aset berubah banyak.
- Jangan menimpa situs live sebelum build lokal lulus.
- Video promosi disimpan di `media/`, bukan di folder situs, jadi tidak
  menambah bobot situs.

## Diketahui belum

- Stok produk & peringatan stok menipis.
- Kategori pengeluaran.
- Peran pengelola terpisah + log audit.
- Token penerbitan GitHub belum bisa dibatasi ke sesi.
