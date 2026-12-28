# Sistem Desain — Warung Go Digital

Satu sistem, dua suasana:

| Konteks | Berkas token | Suasana |
|---|---|---|
| Situs publik | `styles.css`, `bersama/gaya-unduh.css` | Krem terang |
| Aplikasi | `app/styles.css`, `bersama/gaya.css` | Gelap |

Keduanya memakai merek yang sama: tinta hijau, amber, daun, krem.

## Token inti

```css
--ink: #0d1a12;      /* tinta, latar hero & teks kuat */
--ink-2: #16241b;
--ink-3: #1f3327;
--amber: #f5a524;    /* aksen utama */
--amber-2: #ffc65c;  /* amber untuk teks di latar gelap */
--leaf: #3ba55d;     /* status berhasil / fitur */
--wa: #25d366;       /* khusus WhatsApp */
--krem: #f6f0e2;     /* latar situs publik */
--paper: #fffdf7;    /* kartu di situs publik */
```

Aplikasi memakai permukaan berundak `--bg → --card → --card-2` dengan garis
`--line`. Teks: `--t1` utama, `--t2` sekunder, `--t3` pendukung.

## Aturan yang tidak boleh dilanggar

1. **Warna aksen sebagai teks memakai `--on-*`.** `--amber` di atas `--bg`
   gagal kontras untuk teks kecil; gunakan `--on-amber`.
2. **Kotak QR tetap putih.** `.qrbox`, `.qrstand__card` tidak boleh mengikuti
   tema gelap; kamera butuh kontras.
3. **Dokumen cetak tetap terang.** Nota dibuka lewat `window.open` + `print()`.
4. **Radius konsisten.** 6/9/13/18/26 px + pill. Jangan menambah nilai baru
   tanpa alasan.
5. **Bayangan berundak.** `--sh-xs/sm/sh/lg`; jangan menulis bayangan ad-hoc.
6. **Jangan menulis `color: var(--merah)` langsung** di aplikasi gelap; pakai
   `var(--on-merah)`.

## Komponen

| Komponen | Berkas | Catatan |
|---|---|---|
| Tombol `.btn` | `app/styles.css`, `styles.css` | Varian `--wa`, `--ink`, `--ghost` |
| Kartu `.card` | aplikasi | Kepala `.card__head`, isi, aksi |
| Modal `.modal` | `app/ui.js` + CSS | `100dvh`, fokus terperangkap |
| Drawer `.side` | aplikasi | Jadi drawer < 980 px |
| Tabel `.tbl` | aplikasi | `UI.tabelResponsif()` mengubah jadi kartu |
| Toast | `app/ui.js` | `aria-live="polite"` |
| Grafik | `app/ui.js` | Batang bertumpuk & garis SVG |
| Empty state | `UI.kosong` | Ikon + judul + pesan + aksi |
| Kartu harga | `index.html` `.plan` | Tiga tingkat, tengah disorot |

## Ikon

`UI.icon(nama, kelas, ukuran)` selalu menulis `width`/`height`. SVG tanpa
ukuran akan membengkak mengikuti wadah (pernah 218×218 px). Setiap kelas ikon
baru wajib punya ukuran di CSS sebagai jaring pengaman.

## Gerak

Lihat `ANIMATION_GUIDELINES.md`. Ringkasnya: `translate`/`scale` untuk
kemunculan, `animation` bukan `transition`, hormati `prefers-reduced-motion`,
dan jangan menulis `transform` pada elemen yang sudah memakainya.

## Aksesibilitas

- Target sentuh ≥40 px di perangkat sentuh.
- `:focus-visible` di semua kontrol.
- Teks kecil ≥4,5:1 (diuji `uji-tema-gelap.py`).
- Label untuk semua input; ikon dekoratif `aria-hidden`.
- Tabel responsif memakai `data-label` dari `<th>`.

## Token jarak, gerak, dan lapisan (2026-12-18)

Ditambahkan ke `styles.css` dan `app/styles.css` **tanpa mengubah nilai lama**,
supaya halaman baru bisa konsisten tanpa menggeser tata letak halaman lama:

```css
--sp-1: 4px;  --sp-2: 8px;  --sp-3: 12px; --sp-4: 16px;
--sp-5: 24px; --sp-6: 32px; --sp-7: 48px; --sp-8: 64px;
--dur-1: 120ms; --dur-2: 220ms; --dur-3: 420ms;
--z-nav: 100; --z-drawer: 200; --z-modal: 300; --z-toast: 400;
```

`jelajah.css` memakai token ini. Halaman lama tidak diubah agar uji tata letak
tetap identik.

## Empat berkas gaya

| Berkas | Dipakai | Suasana |
|---|---|---|
| `styles.css` | landing, unduh, privasi, logo | krem terang |
| `app/styles.css` | Panel Mitra + `app/menu.html` | gelap |
| `bersama/gaya.css` | `pemilik/`, `admin/` | gelap |
| `jelajah.css` | `jelajah.html` | gelap hangat |

Palet dan tipografinya sama; kerapatannya berbeda. Jangan menyatukan berkas
tanpa menguji ulang seluruh tata letak.

## Komponen bersama

| Komponen | Situs | Aplikasi |
|---|---|---|
| Tombol | `.btn` + varian | `.btn`, `.btn--pri`, `.btn--sm` |
| Kartu | `.plan`, `.bento`, `.glowcard` | `.card`, `.card__head/body/foot` |
| Modal / toast | — | `UI.modal`, `UI.toast`, `Inti.modal` |
| Tab | `.tabs` | `.tabbar`, `.tabbtn` |
| Empty state | `.empty` | `UI.kosong`, `Inti.kosong` |
| Pencarian | — | `.cari` (direktori), `.cariMenu` (menu publik) |
| Tabel | — | `UI.tabelResponsif` |
| Cetak | `@media print` | `bukaCetak()` |
| Kalkulator | `.kalku__card`, `.kalku__field` | — |
| Fokus harian | — | `.dash-fokus`, `.dash-fokus__card` |

Belum ada: skeleton loading standar dan katalog komponen visual. Jangan
mengklaim keduanya ada.

## Titik henti yang diuji

320, 360, 390, 414, 600, 768, 900, 1024, 1280, 1440, 1920 px. Target sentuh
minimal 40 px; input minimal 16 px di perangkat sentuh.

## Aturan tambahan

1. Efek hover dibungkus `@media (hover: none)` agar tidak menempel di HP.
2. `prefers-reduced-motion: reduce` mematikan gerak, bukan menyembunyikan isi.
3. Ikon SVG wajib punya `width`/`height`.
4. Satu atribut `data-*` hanya untuk satu fungsi.
5. Tabel di layar sempit menjadi kartu, bukan digeser ke samping.

## Fitur bantu 2026-12-28

| Fitur | Letak | Perilaku |
|---|---|---|
| Kalkulator omzet | beranda, `#kalkulator` | Tiga slider (porsi, harga, kenaikan). Hasil dianimasikan 420 ms dan diumumkan lewat `aria-live`; angka awal bisa dihitung dari nol, tanpa data warung. |
| Target harian | dasbor Pemilik | Target bulanan dibagi jumlah hari di bulan berjalan. Bilah progres dan pesan jalur (di atas/di bawah) muncul di bawah hero. |
| Rentetan mencatat | dasbor Pemilik | Menghitung hari berturut-turut yang punya catatan, dimulai dari hari ini atau kemarin. |
| Perayaan target | dasbor Pemilik | Kanvas `konfeti` selama 2,6 detik, sekali per hari (`localStorage`). Tidak dipasang saat `prefers-reduced-motion: reduce`. |

Slider memakai jalur 8 px di dalam kotak sentuh 44 px. Kalkulator menyebut
dirinya simulasi dan tidak menjanjikan pendapatan.
