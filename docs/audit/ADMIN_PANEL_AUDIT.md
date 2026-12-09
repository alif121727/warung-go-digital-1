# Audit Panel Pengelola

Panel: `admin/` (`index.html`, `app.js`, `bersama/data.js`).
Kunci penyimpanan: `wgd-admin-v1`. Gerbang: `bersama/masuk.js`.

## Fungsi yang ada

- Impor berkas laporan pemilik (satu atau banyak berkas).
- Rekap per mitra: omzet hari ini, bulan ini, total, transaksi, lokasi.
- Tren pendapatan gabungan 7/14/30 hari.
- Daftar mitra + pencarian nama/pemilik/alamat + peta Google Maps.
- Detail mitra: profil, catatan harian, item terlaris, ekspor.
- Penarikan otomatis dari server sinkron (bila diatur).

## Integritas data

`Data.bacaLaporan()` adalah gerbang masuk semua berkas:

- Menolak JSON rusak, penanda `wgd` salah, warung tanpa id, catatan bukan array.
- Memaksa `omzet`/`pengeluaran` ≥ 0, `jumlahTransaksi` bilangan bulat ≥ 0,
  memotong nama item 60 huruf dan catatan 240 huruf.
- Tanggal tidak sah dibuang.
- `gabungCatatan()` menimpa tanggal yang sama, sehingga impor berulang tidak
  menggandakan omzet.

Perhitungan rekap memakai `Data.ringkas()` dan `Data.perHari()`. Uji satuan
rumus ada di `uji/uji-hitung.py` (mencakup `Store`, bukan `Data` admin; lihat
catatan di bawah).

## Temuan

| Kode | Tingkat | Temuan | Status |
|---|---|---|---|
| ADM-01 | Sedang | Satu peran "pengelola" bisa melihat seluruh detail keuangan semua mitra | Terbuka |
| ADM-02 | Sedang | Tidak ada log audit tindakan pengelola (impor/hapus) | Terbuka |
| ADM-03 | Rendah | Tidak ada pemisahan tampilan "pendamping" vs "admin" | Terbuka |
| ADM-04 | Rendah | Ekspor hanya JSON; belum ada CSV rekap semua mitra | Terbuka |
| ADM-05 | Info | Gerbang masuk klien-sisi; data admin hanya di perangkat pengelola | Diterima |

### ADM-01 — Least privilege

Saat ini pengelola melihat omzet, pengeluaran, dan catatan harian setiap
mitra. Untuk organisasi kecil ini memadai, tetapi bertentangan dengan prinsip
least privilege bila kelak ada banyak pendamping lapangan. Usulan:

1. Peran `pendamping` (hanya melihat status kirim + omzet agregat) dan
   `admin` (melihat rincian).
2. Redaksi otomatis kolom pengeluaran/catatan untuk `pendamping`.
3. Pembatasan mitra per akun (`mitraIds`).

Implementasi ini menuntut perubahan model akun dan UI; belum dikerjakan agar
tidak merusak alur yang sudah dipakai.

### ADM-02 — Log audit

Panel Mitra punya `Store.log`; panel pengelola belum mencatat siapa mengimpor
apa dan kapan. Tambahkan entri `{waktu, akun, aksi, mitra, jumlahCatatan}`
saat impor/hapus, lalu tampilkan di tab "Aktivitas".

## Uji yang relevan

- `uji/uji-dua-aplikasi.py` — batas peran dan kunci penyimpanan.
- `uji/uji-masuk.py` (40 uji) — gerbang, sesi, kelola akun.
- `uji/uji-sinkron.py` — kunci baca vs tulis, upsert per tanggal.
- `uji/uji-fungsional.py` — modul Panel Mitra.

## Kesimpulan

Panel pengelola stabil untuk skala kecil (puluhan mitra) dan tahan terhadap
berkas laporan cacat. Yang kurang bukan fungsi, melainkan tata kelola:
pemisahan peran dan jejak audit. Keduanya didokumentasikan sebagai pekerjaan
berikutnya, bukan diklaim sudah ada.
