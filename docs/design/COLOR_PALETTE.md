# Palet Warna

## Merek

| Nama | Nilai | Pemakaian |
|---|---|---|
| Tinta | `#0d1a12` | Latar hero, teks kuat di krem |
| Tinta 2 | `#16241b` | Permukaan gelap sekunder |
| Tinta 3 | `#1f3327` | Permukaan gelap tersier |
| Amber | `#f5a524` | Aksen utama, CTA, penanda |
| Amber terang | `#ffc65c` | Teks amber di latar gelap |
| Daun | `#3ba55d` | Status berhasil, fitur |
| Daun terang | `#6ee08c` | Teks daun di latar gelap |
| Krem | `#f6f0e2` | Latar situs publik |
| Kertas | `#fffdf7` | Kartu di situs publik |
| WhatsApp | `#25d366` | Hanya tombol WhatsApp |

## Tema aplikasi (gelap)

| Token | Nilai | Guna |
|---|---|---|
| `--bg` | `#0b1410` | Latar aplikasi |
| `--card` | `#14201a` | Kartu |
| `--card-2` | `#1b2a21` | Kartu di atas kartu |
| `--line` | `#27382e` | Garis tegas |
| `--line-2` | `#1f2d25` | Garis halus |
| `--t1` | `#eef4ef` | Teks utama |
| `--t2` | `#a9bdb0` | Teks sekunder |
| `--t3` | `#82978a` | Teks pendukung |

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

## Yang sengaja tetap terang

- Kotak QR (`.qrbox`, `.qrstand__card`) — putih agar bisa dipindai.
- Nota cetak — dibuka di jendela baru dengan latar putih.

## Warna video promosi

Video memakai palet yang sama: latar `#07100b`–`#0d1a12`, amber `#f5a524`,
daun `#3ba55d`, mint `#6ee08c`, krem `#f6f0e2`. Tidak ada warna di luar palet
merek, kecuali putih pada kartu QR.
