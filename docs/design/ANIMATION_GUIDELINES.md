# Panduan Animasi

Ada tiga lapisan gerak:

| Lapisan | Berkas | Kelas |
|---|---|---|
| Situs publik | `bersama/animasi.css`, `bersama/animasi.js` | `ax-*` |
| Futuristik | `styles.css` | `fx-*`, `maskot*` |
| Video promosi | `media/promotional-video/studio.js` | dihitung dari `t` |

## Tiga belas aturan `ax-`

1. **Pakai `translate`/`scale`, jangan `transform`, untuk kemunculan.**
   Banyak kartu memakai `transform` untuk sorotnya; dua aturan yang menulis
   properti sama saling menghapus.
2. **Kemunculan memakai `animation`, bukan `transition`.** Kartu sudah memakai
   `transition` untuk sorot hover; `animation` adalah mesin terpisah.
3. **Jangan menulis `ax-reveal` di HTML.** Kelas itu dipasang `animasi.js`
   bersama `ax-in`; tanpa JS isi halaman akan tak terlihat.
4. **Jangan animasikan `transform` pada `.fab`.** Tombol WhatsApp disembunyikan
   dengan `transform: translateY(120%)`.
5. **Kurangi gerak harus benar-benar mengurangi.** Matikan `animation`, paksa
   `opacity`/`translate` ke keadaan akhir; jangan sembunyikan isi.
6. **Animasi `<details>` memakai `[open]`.**
7. **Parallax memakai `translate`; kedalaman 3D memakai `translate: x y z`.**
   `transform` hanya pada wadah panggung.
8. **Claymorphism tidak menimpa `background`.** Hanya menambah bayangan dalam.
9. **Kanvas waktu nyata wajib berhenti** saat tab tidak aktif atau kurangi
   gerak. Satu kanvas `position: fixed` di `<body>`.
10. **Sorotan teks tidak menyentuh elemen bergradasi.**
11. **Efek gerak berlaku di seluruh halaman**, bukan hanya hero.
12. **Parallax jangan dipasang pada elemen yang punya animasi kemunculan.**
13. **Ubah efek harus disertai sidik jari tata letak** (posisi elemen sebelum
    dan sesudah harus sama).

## Durasi & easing

| Gerak | Durasi | Easing |
|---|---|---|
| Kemunculan | 600–800 ms | `cubic-bezier(.22,.61,.36,1)` |
| Hover | 150–250 ms | `ease` |
| Modal | 220 ms | `ease-out` |
| Perpindahan adegan cerita | 500 ms | `ease` |

## Standar hover (wajib)

- Durasi 180–300 ms untuk perubahan warna, bayangan, dan posisi. Kartu memakai
  280 ms.
- **Satu pseudo-elemen, satu pemilik.** Cincin memakai `::before`, kilau
  memakai `::after`. Dua aturan yang menulis pseudo-elemen sama akan saling
  menghapus, dan opacity-nya bisa melompat 0→1 dalam satu bingkai — itulah
  kilatan cahaya yang pernah dilaporkan.
- Efek yang muncul dari opacity 0 **wajib** punya `transition: opacity`.
  Jangan menyalakan opacity langsung di `:hover`.
- Intensitas kilau putih maksimal 14%. Cincin maksimal 1 px.
- `@media (hover: none)` mematikan cincin, kilau, dan kemiringan agar tidak
  menempel setelah ketukan.
- Hover tidak boleh mengubah ukuran/posisi elemen lain. Uji dengan mengukur
  `scrollWidth`, `scrollHeight`, dan kotak elemen sebelum/sesudah.

## Video promosi

Semua gerak dihitung dari satu nilai `t` (detik) di `studio.js`. Tidak ada
`requestAnimationFrame` atau transisi CSS, sehingga setiap bingkai bisa
direproduksi persis. Prinsipnya:

- Kemunculan: `easeOut` 0,55–0,9 detik, jarak 14–44 px.
- Pop: `easeBack` 0,5 detik untuk lencana, kartu, QR.
- Angka: `easeOut` 1,4 detik, format `id-ID`.
- Transisi adegan: tumpang tindih 0,55 detik; adegan lama memudar setelah
  adegan baru mulai, sehingga tidak ada bingkai kosong.
- Hormati kurangi gerak: video adalah media yang diputar sengaja, jadi tidak
  ada kontrol otomatis; situs tetap menghormati `prefers-reduced-motion`.

## Uji

`uji/uji-animasi.py` (197 uji) menjaga aturan di atas. `uji/uji-cerita.py`
menjaga pemotongan video cerita. Video pembuka beranda sudah dihapus, jadi
tidak ada lapisan intro yang perlu dilewati.
