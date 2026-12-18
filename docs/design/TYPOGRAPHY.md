# Tipografi

## Keluarga huruf

| Peran | Huruf | Berkas |
|---|---|---|
| Display / judul | **Bricolage Grotesque** | `font/bricolage-grotesque-latin.woff2` |
| Aksen italic | **Instrument Serif** | `font/instrument-serif-latin.woff2` + `-italic` |
| Label, angka, kode | **JetBrains Mono** | `font/jetbrains-mono-latin.woff2` |
| Isi (aplikasi) | Inter | `font/inter-latin.woff2` |

Semua huruf disajikan sendiri lewat `bersama/font-lokal.css` (subset latin,
OFL 1.1; lisensi di `font/`). Tidak ada permintaan ke Google Fonts.

## Skala

| Peran | Ukuran | Berat | Catatan |
|---|---|---|---|
| H1 beranda | `clamp(2.6rem, 6vw, 5rem)` | 800 | Line-height ~1,02 |
| H1 aplikasi | 30 px | 800 | `-0.02em` |
| H2 bagian | `clamp(1.9rem, 3.4vw, 3rem)` | 700–800 | |
| H3 kartu | 18–23 px | 700 | |
| Isi | 15–17 px | 400 | Line-height 1,6 |
| Label mono | 10–12 px | 500–700 | `letter-spacing: .18em`, uppercase |
| Angka besar | 30–44 px | 800 | `tabular-nums` bila sejajar |

## Aturan

1. **Satu H1 per halaman.** H2 untuk bagian, H3 untuk kartu.
2. **Instrument Serif hanya untuk aksen**, bukan paragraf. Di beranda dipakai
   pada kata kunci judul (`em`).
3. **JetBrains Mono untuk label**, bukan isi panjang.
4. **Jangan memakai lebih dari tiga keluarga** dalam satu halaman.
5. **Angka uang** memakai `Intl.NumberFormat('id-ID')`; jangan menyusun
   pemisah ribuan manual.
6. **Jangan menulis teks dalam huruf kapital semua** kecuali label mono
   pendek.

## Ukuran minimum di HP

- Input wajib `font-size: 16px` agar iOS Safari tidak memperbesar halaman.
- Label minimum 11 px; isi minimum 14 px.

## Video promosi

- Judul: Bricolage Grotesque 800, 74–96 px (1920×1080).
- Aksen italic: Instrument Serif, amber.
- Label: JetBrains Mono, 15 px, `letter-spacing: .22em`.
- Angka: Bricolage Grotesque 800 dengan `toLocaleString('id-ID')`.
