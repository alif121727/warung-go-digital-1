# Audit UX/UI

## Arah desain yang berlaku

- Situs publik: krem terang, hero gelap atmosferik, aksen amber/leaf.
- Aplikasi (`app/`, `pemilik/`, `admin/`, `menu.html`): gelap, `color-scheme: dark`.
- Font: Bricolage Grotesque (display), Instrument Serif (aksen italic),
  JetBrains Mono (label).
- Token warna/radius/bayangan di `:root` (`styles.css`, `app/styles.css`,
  `bersama/gaya.css`).

Konsistensi ini sudah ada sebelum audit dan **dipertahankan**; audit tidak
mengganti identitas visual, hanya memperbaiki titik yang merusak pengalaman.

## Temuan dan perbaikan

### UX-01 — Tombol aksi tertutup bilah tab (menu publik) · Sedang · Diperbaiki

- **Bukti:** tangkapan 390×844, `app/menu.html`.
- **Sebab:** tombol membungkus dua baris pada layar sempit, lalu `.tabbar`
  ditarik `-34px` ke atas.
- **Perbaikan:** tombol dipaksa sebaris (`flex: 1 1 0; min-width: 0;
  white-space: nowrap; font-size: 12.5px`), bilah tab tidak lagi ditarik ke
  atas (`margin: 14px auto 0`).
- **Verifikasi:** tangkapan ulang 390×844; `uji-menu-publik.py` lulus.

### UX-02 — Kepala Panel Mitra terlalu padat · Rendah · Diperbaiki (video QA)

Saat menyiapkan tangkapan untuk video, kartu KPI absolut menutupi konten
tangkapan layar dan lower-third. Di aplikasi asli hal ini tidak terjadi, tetapi
menunjukkan bahwa kartu KPI mudah bertabrakan bila wadah berubah. Tidak ada
perubahan aplikasi; komposisi video yang disesuaikan (KPI dipindah ke kepala).

### UX-03 — Tidak ada keadaan kosong yang membingungkan · Bersih

Setiap modul memakai `UI.kosong` dengan ajakan tindakan. Kondisi awal aplikasi
kosong dan tidak menampilkan `NaN`/`undefined` (diuji `uji-kosong.py`, 25 uji).

### UX-04 — Target sentuh · Diperbaiki

- Tombol lompat adegan 6 px: area tekan diperluas dengan pseudo-elemen
  (`inset: -11px -3px`) tanpa mengubah bentuk garis.
- Tombol ikon bilah atas, burger, nav, dan tombol "Pesan" sudah ≥40 px di
  perangkat sentuh (`@media (pointer: coarse)`).

### UX-05 — Label aksesibel · Diperbaiki

- Tombol tong sampah: `aria-label="Kosongkan semua data"`.
- Input berkas impor: `aria-label` di Panel Mitra dan Pengelola.

## Hierarki & komposisi

- Beranda: hero → cerita 6 adegan → masalah → paket → fitur → proses → maskot
  → dua aplikasi → FAQ → kontak. Satu H1, H2 per bagian.
- Panel Mitra: sidebar tetap di desktop, drawer di HP; bilah atas ringkas
  (~75 px); kartu statistik 4 kolom yang melipat menjadi 2/1.
- Menu publik: kepala warung → dua aksi → tab Menu/Nilai/Bayar → daftar item
  → tombol pesan mengambang.

## Sisa pekerjaan UX

1. **Stok produk** belum ada; pemilik tidak bisa melihat "tinggal 3".
2. **Kategori pengeluaran** belum memisahkan bahan baku/listrik/gaji.
3. **Pencarian global** di Panel Mitra masih terbatas pada modul aktif.
4. **Onboarding** pemilik baru masih berupa empty state, belum tur berpanduan.
5. **Peta** masih berupa tautan keluar ke Google Maps, bukan peta tertanam
   (peta tertanam menambah berat dan permintaan pihak ketiga).
