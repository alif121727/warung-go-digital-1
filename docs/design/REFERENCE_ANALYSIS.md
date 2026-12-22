# Analisis Referensi Visual — Reel Instagram `DhPvDfqhxRI`

Tanggal: 2026-12-18
Status: **sebagian dapat diakses** (video diunduh pengguna, halaman Instagram sendiri terkunci login)

## Sumber

- Halaman: `https://www.instagram.com/reel/DhPvDfqhxRI/`
- Akun: `@gustcodeit`
- Berkas yang diberikan pengguna: `Komen SKILLS, gue kirim tutorial link repo Meng To ke DM lo.mp4`
- Metadata: 49,5 detik, 600×1066, 30 fps, 1.485 bingkai.
- Bingkai dianalisis: 0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30 detik.

Halaman Instagram hanya menampilkan login wall, jadi analisis memakai berkas video yang diberikan pengguna. Tidak ada bingkai yang ditebak.

## Isi yang terlihat

Situs yang didemokan bernama **Kopi Sela** (kafe). Alurnya:

1. **Hero sinematik** — foto kopi penuh layar, gelap hangat, judul serif besar *“Dari biji, turun ke hati.”*, subjudul pendek, satu tombol **“Jelajahi Menu”**.
2. **Navigasi minimal** — Beranda, Menu, Tentang, Kontak. Tanpa menu bertingkat.
3. **Bagian “Mengapa memilih Kopi Sela?”** — label kecil huruf kapital, lalu penjelasan pendek.
4. **“Pilih meja”** — pengalaman memilih tempat duduk:
   - intro **3D Floorplan**,
   - tombol **“Lewati”** untuk melewati tur,
   - **denah datar** sebagai alternatif,
   - kartu meja (mis. **Room 07**) dengan informasi praktis: **colokan listrik** ada/tidak,
   - label langkah **“01 DENAH”**, **“02 DENAH”**.
5. **Pembuat konten** memakai avatar kartun sebagai narator di atas rekaman situs (bagian dari reel, bukan bagian situs).

## Prinsip desain yang diambil

- **Satu pesan, satu aksi utama.** Hero hanya punya satu CTA.
- **Tipografi kontras.** Display grotesque/serif besar + teks kecil rapi; judul pendek.
- **Palet gelap hangat.** Hitam kehijauan dengan aksen amber; foto/gradasi sebagai cahaya.
- **Navigasi sedikit.** Empat tautan, sisanya digulir.
- **Pemilihan interaktif.** Pengunjung memilih sesuatu yang konkret (meja), bukan membaca daftar panjang.
- **Informasi praktis di kartu.** Yang dicari sebelum datang (colokan) ditampilkan langsung.
- **Progresif.** 3D adalah lapisan tambahan; ada denah datar dan tombol lewati. Tanpa 3D tetap bisa dipakai.
- **Mobile-first.** Rekaman 9:16; teks besar, tombol lebar, jarak lega.

## Yang TIDAK diambil

- Nama, logo, copy, foto, dan aset Kopi Sela.
- Kode repo Meng To / Skills.
- Adegan 3D, model meja, atau efek kamera.
- Klaim “colokan tersedia” — Warung Go Digital tidak punya data colokan/meja.

## Penerapan ke Warung Go Digital

| Prinsip referensi | Penerapan |
|---|---|
| Hero satu CTA | `jelajah.html`: judul “Warung lokal, lebih mudah ditemukan.”, CTA “Cari warung” + satu tautan sekunder |
| Navigasi minimal | Beranda, Jelajahi, Paket, Tentang, Masuk, Daftarkan |
| Pemilihan konkret | “Pilih warung”: kartu warung dengan pencarian & kategori |
| Informasi praktis | Jam buka/tutup, layanan (makan di tempat / bawa pulang / antar), alamat |
| Progresif | Data hanya dari `menu/index.json`; bila kosong, empty state jujur |
| Tanpa data palsu | Tidak ada rating, jarak, estimasi antar, atau stok karangan |
| Mobile-first | Diuji 320–1440 px, target sentuh ≥ 40 px |

## Keterbatasan

- Video hanya 600×1066 (bukan rekaman layar penuh), jadi detail tipografi dan spacing tidak bisa diukur tepat.
- Tidak ada akses ke situs aslinya, sehingga perilaku hover/scroll hanya dinilai dari rekaman.
- Referensi tetap dipakai sebagai arah rasa, bukan spesifikasi piksel.
