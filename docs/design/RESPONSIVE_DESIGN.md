# Desain Responsif

## Titik henti yang diuji

320, 360, 390, 414, 430, 600, 768, 900, 1024, 1280, 1440, 1920 px.
Aplikasi diuji pada 11 lebar × 8 modul; situs pada 9 lebar.

## Prinsip

1. **Mobile-first untuk aplikasi.** Sidebar menjadi drawer di bawah 980 px;
   tabel menjadi kartu; bilah atas memadat.
2. **Situs tetap terang dan lapang.** Grid berubah dari 2–3 kolom menjadi satu
   kolom di bawah 900 px.
3. **Tidak boleh ada geser samping.** `document.documentElement.scrollWidth`
   harus ≤ `window.innerWidth` di semua lebar.
4. **Tinggi memakai `100dvh`**, bukan `100vh`, agar bilah alamat ponsel tidak
   memotong tata letak.
5. **Area aman** `env(safe-area-inset-*)` pada bilah atas, sidebar, drawer,
   toast, dan tombol mengambang.

## Jebakan yang sudah pernah kena

| Jebakan | Obat |
|---|---|
| Grid dengan `<select>` beropsi panjang meledak | `.grid > * { min-width: 0 }` |
| `.sect`/`.toolbar` meluber di 320 px | `flex-wrap: wrap`; tombol melebar di bawah 620 px |
| Saringan panjang di kepala kartu | `width: 100% !important` di bawah 620 px |
| Judul bilah atas mendorong tombol | `flex: 1; min-width: 0; text-overflow: ellipsis` |
| Tombol aksi menu tertutup tab | tombol `nowrap` + tab tanpa margin negatif |
| `.fx-aurora` lolos klip | induk wajib `position: relative` / `overflow: hidden` |

## Perilaku per komponen

| Komponen | ≥1024 | 768–1023 | <768 |
|---|---|---|---|
| Sidebar aplikasi | Tetap | Drawer | Drawer |
| Kartu statistik | 4 kolom | 2 kolom | 1 kolom |
| Tabel | Tabel | Tabel | Kartu |
| Rencana harga | 3 kolom | 3 kolom | 1 kolom |
| Hero | 2 kolom | 2 kolom | 1 kolom |
| Menu publik | 720 px tengah | 720 px | penuh |

## Uji

- `uji/uji-landing.py` — anti-geser 9 lebar, tautan, QR.
- `uji/uji-animasi.py` — anti-geser 8 lebar, isi tetap terbaca tanpa JS.
- `uji/uji-fungsional.py` — 88 kombinasi modul × lebar.
- `uji/uji-ios.py` — 7 lebar untuk panduan pasang.
- `scripts/quality-check/audit-web.py` — 7 lebar untuk 6 halaman.
