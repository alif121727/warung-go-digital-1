# Palet Warna

## Merek

| Nama | Nilai | Pemakaian |
|---|---|---|
| Tinta | `#14251f` | Latar hero, teks kuat di krem |
| Tinta 2 | `#1b3a31` | Permukaan gelap sekunder |
| Tinta 3 | `#245044` | Permukaan gelap tersier |
| Oren merek | `#f7871b` | Aksen utama, CTA, penanda |
| Oren terang | `#ffb457` | Ujung gradien, teks oren di latar gelap |
| Zamrud | `#0e9b72` | Status berhasil, fitur, ujung gradien |
| Zamrud terang | `#34d6a0` | Teks zamrud di latar gelap |
| Krem hangat | `#fdf8f0` | Latar situs publik |
| Krem 2 | `#f5ecdf` | Pita dan kartu sekunder publik |
| Kertas | `#fffdf9` | Kartu di situs publik |
| WhatsApp | `#1fbf76` | Hanya tombol WhatsApp |

Gradien merek: `linear-gradient(135deg, #ffa63f, #f7871b 55%, #e06d05)` untuk
CTA, dan `linear-gradient(135deg, #34d6a0, #0e9b72 60%, #087a5a)` untuk penanda
berhasil. Gradien selalu ditemani `background-color` solid senilai tengahnya,
supaya teks tetap punya latar terukur saat gradien tidak didukung.

## Tema aplikasi (gelap)

| Token | Nilai | Guna |
|---|---|---|
| `--bg` | `#071a17` | Latar aplikasi |
| `--card` | `#0e2822` | Kartu |
| `--card-2` | `#153a31` | Kartu di atas kartu |
| `--line` | `#245248` | Garis tegas |
| `--line-2` | `#1a3d35` | Garis halus |
| `--t1` | `#eefaf4` | Teks utama |
| `--t2` | `#a8c6ba` | Teks sekunder |
| `--t3` | `#83a498` | Teks pendukung |
| `--amber` | `#f7871b` | Aksen di latar gelap (bukan untuk teks kecil) |
| `--on-amber` | `#ffc47e` | Teks oren di latar gelap |
| `--on-leaf` | `#5fe0b0` | Teks zamrud di latar gelap |

## Status

| Status | Latar | Teks di latar gelap |
|---|---|---|
| Berhasil | `--leaf-dim` | `--on-leaf` |
| Menunggu | `--amber-dim` | `--on-amber` |
| Gagal | `--merah-dim` | `--on-merah` |
| Info | `--biru-dim` | `--on-biru` |
| Khusus | `--ungu-dim` | `--on-ungu` |

## Aturan kontras

- Teks kecil (≤18 px) minimal 4,5:1.
- Teks besar (≥24 px atau ≥19 px tebal) minimal 3:1.
- Jangan menaruh teks putih di atas `--amber`; amber terlalu terang. Gunakan
  tinta di atas amber.
- Jangan memakai `--merah` mentah sebagai latar teks putih; gunakan
  `--merah-pekat`.
- Latar bergradien wajib punya `background-color` senada. Uji kontras
  (`uji-tema-gelap.py`) menghitung warna latar solid, bukan gambar gradien.

## Yang sengaja tetap terang

- Kotak QR (`.qrbox`, `.qrstand__card`) — putih agar bisa dipindai.
- Nota cetak — dibuka di jendela baru dengan latar putih.

## Warna video promosi

Video memakai palet yang sama: latar `#07100b`–`#0d1a12`, amber `#f5a524`,
daun `#3ba55d`, mint `#6ee08c`, krem `#f6f0e2`. Tidak ada warna di luar palet
merek, kecuali putih pada kartu QR.

## Riwayat

- **2026-12-28** — Kuningan matte `#d2a35c` diganti oren merek `#f7871b`;
  hijau `#2f8f6b` diganti zamrud `#0e9b72`; krem `#f3f6f0` dihangatkan menjadi
  `#fdf8f0`. Hero, tombol, dan kartu memakai pendar dua warna (oren + zamrud).
  Desktop aplikasi memakai kanvas krem–mint dengan kartu putih 93%.
