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
