# Audit Visual & Interaksi — 2026-12-09

Ruang lingkup: landing page `warung-go-digital/` (beranda), dengan pemeriksaan
ulang pada halaman unduh dan privasi. Fokus: kilatan cahaya saat kursor
menyentuh elemen, konsistensi hover, tata letak, dan kualitas visual.

Alat: Chromium 1200+ melalui Playwright, pembacaan `getComputedStyle` pada
pseudo-elemen, tangkapan layar pada 1440×900 dan 390×844.

## Ringkasan temuan

| # | Temuan | Tingkat | Status |
|---|---|---|---|
| FLASH-01 | Kilau kartu muncul seketika (opacity 0→1 dalam satu bingkai) | Tinggi | **Diperbaiki** |
| FLASH-02 | Cincin dan kilau berebut pseudo-elemen `::after` | Tinggi | **Diperbaiki** |
| FLASH-03 | Sorotan kursor 240 px terlalu pekat dan menyala di bagian terang | Sedang | **Diredam** |
| HOVER-01 | `.tile`, `.price`, `.inno__card` berubah tanpa transisi | Sedang | **Diperbaiki** |
| TOUCH-01 | Efek hover menempel setelah ketuk di layar sentuh | Sedang | **Diperbaiki** |
| NAV-01 | Dua tautan navigasi bisa aktif sekaligus | Rendah | **Diperbaiki** |
| UX-01 | Tidak ada tombol kembali ke atas pada halaman 17.000 px | Rendah | **Diperbaiki** |
| VIS-01 | Setiap bagian memakai pola kartu yang sama, tanpa irama | Sedang | **Diperbaiki** |

## FLASH-01 / FLASH-02 — akar masalah kilatan

**Gejala.** Saat kursor masuk ke kartu harga atau kartu fitur, permukaan kartu
sempat tampak lebih terang seketika, lalu meredup dan bergerak. Terasa seperti
kilatan kamera, bukan kilau kaca.

**Bukti.** Sebelum perbaikan, `.ax-glide::after` (kilau) dan `.ax-ringkas::after`
(cincin) menulis pseudo-elemen yang sama. Aturan cincin memberi `opacity: 0`
pada keadaan dasar; aturan hover menaikkannya ke `1`. Kilau hanya memakai
`::after` yang sama untuk gradasi putih 28%. Hasil pengukuran di Chromium:

```
base   ::after opacity 0
+16 ms ::after opacity 1     ← lompat dalam satu bingkai
+60 ms ::after opacity 1
```

Gradasi putih 28% selebar kartu muncul sekaligus. Itulah kilatannya.

**Perbaikan.**
- Cincin dipindah ke `::before`; kilau tetap di `::after`. Satu pseudo-elemen,
  satu pemilik.
- Kilau diberi `opacity: 0` + `transition: opacity .38s`; hover menaikkan
  opacity dan baru menjalankan sapuan 1,15 detik.
- Intensitas putih diturunkan 28% → 14%; cincin 2 px 85% → 1 px 55%.
- `.checks li` tidak lagi diberi cincin karena `::before`-nya sudah dipakai
  panah daftar.

**Verifikasi.** Pengukuran yang sama setelah perbaikan:

```
base   ::after opacity 0
+16 ms ::after opacity 0
+60 ms ::after opacity 0,41
+140 ms ::after opacity 0,81
+320 ms ::after opacity 0,99
```

Sapuan tetap berjalan (`background-position` 99,7% → 12,6% pada 700 ms), jadi
efeknya tidak dihapus — hanya tidak lagi melompat. Dijaga
`uji/uji-animasi.py`: "kilau mulai dari opacity 0", "opacity kilau punya
transisi", "cincin memakai ::before", "::after tidak lagi dipakai cincin".

## FLASH-03 — sorotan kursor

Sorotan 240 px dengan alpha 13% menyala begitu kursor menyentuh halaman dan
mengikuti kursor. Di bagian krem, pendar amber itu terbaca sebagai pantulan
lampu, bukan penanda. Sekarang: radius 300 px, alpha 7% → 2,5%, transisi 0,5
detik. Efek tetap ada di perangkat presisi, tetapi tidak lagi menyilaukan.
Di layar sentuh dan saat `prefers-reduced-motion`, elemen tidak dibuat.

## HOVER-01 / TOUCH-01 — konsistensi

- `.tile`, `.price`, `.inno__card` sebelumnya tidak punya `transition`, jadi
  perubahan `transform`, `border-color`, dan `box-shadow` terjadi seketika.
  Sekarang semuanya memakai 280 ms dengan kurva yang sama.
- Semua efek hover dibungkus `@media (hover: none)` untuk mematikan cincin,
  kilau, dan kemiringan di layar sentuh. Sebelumnya `:hover` bisa menempel
  setelah ketukan.

## NAV-01 / UX-01 — navigasi

- Penanda bagian aktif memakai `IntersectionObserver`. Versi pertama
  menyalakan setiap bagian yang menyentuh pita pengamat, sehingga dua garis
  aktif muncul sekaligus. Sekarang hanya satu, dipilih dari rasio irisan
  terbesar, dan hanya untuk tautan yang menunjuk `<section>` (bukan `#unduh-apk`
  yang berada di dalam bagian lain).
- Tombol kembali ke atas muncul setelah 600 px, berada di atas tombol WhatsApp,
  dan menghormati `prefers-reduced-motion`.

## VIS-01 — kualitas visual

Perubahan yang terlihat, bukan hanya warna:

1. **Nomor bagian hantu** (01–10) di sudut kepala bagian, memberi irama
   editorial dan membedakan bagian tanpa menambah blok baru.
2. **Corong pemasaran** di bagian Target: empat batang mengecil (kunjungan →
   mitra → mitra baru → naik paket) yang memvisualkan target yang sudah
   disebutkan di halaman, dengan catatan tegas "target kerja, bukan janji
   hasil".
3. **Tipografi**: `text-wrap: balance` untuk judul, `pretty` untuk paragraf,
   letter-spacing judul dirapatkan, dan lebar judul dibatasi 18ch agar tidak
   menjadi baris panjang.
4. **Umpan balik fokus** yang jelas untuk semua kontrol (`:focus-visible`).
5. Warna seleksi teks memakai amber merek.

Tangkapan layar: `docs/visual/landing-2026-12-09-hero.jpg`,
`landing-2026-12-09-cara.jpg`, `landing-2026-12-09-funnel.jpg`,
`landing-2026-12-09-funnel-mobile.jpg`.

## Pemeriksaan interaksi

Sapu kursor dilakukan pada `.btn--amber`, `.price`, `.price--feature`,
`.tile`, `.inno__card`, `.flow li`, `.maskot__card`, dan `.funnel__steps li`
di 1440×900:

- tinggi dokumen dan lebar dokumen tidak berubah setelah hover (tidak ada
  layout shift);
- `scrollWidth <= innerWidth + 1` pada semua keadaan;
- tidak ada galat konsol;
- tombol kembali ke atas muncul di 3000 px dan mengembalikan `scrollY` ke 0.

## Batasan

- Pengukuran kilau memakai pembacaan gaya terhitung, bukan perekaman 240 fps.
  Lompatan satu bingkai terlihat dari nilai opacity pada 16 ms; setelah
  perbaikan nilainya tetap 0 pada 16 ms.
- Uji ini tidak mengukur persepsi subjektif. Penilaian akhir tetap dari
  tangkapan layar dan pemutaran manual.
