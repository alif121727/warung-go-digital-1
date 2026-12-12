# Panduan Komponen

## Tombol

```html
<button class="btn btn--wa">Pesan via WhatsApp</button>
<button class="btn btn--ink">Lihat Lokasi</button>
<button class="btn btn--ghost">Batal</button>
```

- Tinggi minimum 44 px (46 px di perangkat sentuh).
- Ikon 15–18 px, `flex: none`.
- Jangan memakai `<div>` sebagai tombol.
- Tombol ikon wajib punya `aria-label`.

## Kartu

```html
<div class="card">
  <div class="card__head"><h3>Judul</h3><button class="btn btn--ghost">Aksi</button></div>
  <p>Isi…</p>
</div>
```

- `--card` di atas `--bg`; `--card-2` hanya untuk kartu bersarang.
- Jangan menumpuk bayangan lebih dari satu lapis.

## Formulir

- Setiap input punya `<label for>` atau `aria-label`.
- Pesan galat di dekat input, bukan hanya toast.
- Input uang memakai pemisah ribuan saat mengetik dan menyimpan angka murni.
- Jangan memakai `placeholder` sebagai satu-satunya label.

## Modal

- `role="dialog"`, `aria-modal="true"`, fokus masuk ke kontrol pertama.
- `Esc` menutup; klik latar menutup kecuali formulir berisi perubahan.
- Tinggi maksimum `100dvh`; isi bisa digulir.

## Tabel

- `<th>` wajib untuk setiap kolom.
- `UI.tabelResponsif()` dipanggil di akhir render; di layar sempit tabel
  berubah menjadi kartu dengan `data-label`.
- Kolom aksi memakai `td.aksi` dan tidak boleh membungkus teks aneh.

## Empty state

```js
UI.kosong({ ikon: 'store', judul: 'Belum ada warung',
  pesan: 'Daftarkan warung pertama Anda.', aksi: 'Daftarkan' })
```

- Selalu beri satu tindakan yang jelas.
- Jangan menampilkan angka 0 tanpa konteks.

## Notifikasi

- `UI.toast` untuk konfirmasi ringan.
- `UI.konfirmasi` untuk tindakan merusak (hapus, kosongkan).
- Bunyi notifikasi hanya setelah interaksi pengguna (`Bunyi.bukaKunci`).

## Grafik

- Batang bertumpuk: paket vs langganan.
- Garis: tren pendapatan.
- Sumbu memakai label pendek (`Des`, `Jan`), bukan tanggal penuh.
- Nilai nol tetap digambar sebagai batang kosong, bukan hilang.

## Ikon

- `UI.icon(nama, kelas, ukuran)` — selalu ada `width`/`height`.
- Ikon dekoratif: `aria-hidden="true"`.
- Ikon yang berdiri sendiri sebagai tombol: `aria-label`.

## Kartu harga

- Tiga kartu, tengah disorot (`plan--utama`).
- Harga memakai `white-space: nowrap`.
- Daftar fitur memakai `list-style: none` + `::before "✓"` (jangan dua
  penanda sekaligus).

## Kasir cepat

- Produk memakai tombol kartu (`.kasir-item`) yang menampilkan nama, harga,
  dan status stok. Jangan memakai tabel untuk daftar produk di layar ponsel.
- Baris keranjang memakai `.kasir-row`: nama + harga satuan di kiri, kontrol
  jumlah dan hapus di kanan, subtotal paling kanan. Di layar sempit boleh
  membungkus, tetapi subtotal harus tetap terbaca.
- Ringkasan pembayaran memakai `.kv` yang sudah ada; jangan membuat gaya
  angka baru. Diskon dan uang diterima memakai `.inp` dengan pemisah ribuan.
- Struk memakai `.struk`; di jendela cetak, gaya ditulis sendiri (monospace,
  lebar 320px) agar tidak bergantung pada stylesheet aplikasi.

## Kategori pengeluaran

- Gunakan `<select class="inp">` dengan lima pilihan dari
  `Data.KATEGORI_PENGELUARAN`; jangan menulis daftar kategori baru di modul
  lain.
- Rincian bulanan memakai `.kat-baris` + `.kat-bar`; batang proporsi minimal
  4% agar kategori kecil tetap terlihat, dan lebarnya relatif terhadap
  kategori terbesar.
