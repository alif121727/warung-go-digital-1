# Audit Situs Publik

Halaman: `index.html` (beranda), `unduh.html`, `privasi.html`.
Alat: `scripts/quality-check/audit-web.py`, `uji/uji-landing.py`,
`uji/uji-animasi.py`, `uji/uji-google.py`, `uji/uji-ios.py`.

## Struktur & isi

| Hal | Keadaan |
|---|---|
| Judul tiap halaman | Ada, memuat nama merek |
| Meta deskripsi | Ada, 70–165 huruf |
| H1 | Tepat satu di beranda |
| Alt gambar | Lengkap; maskot dekoratif memakai `alt=""` + `aria-hidden` |
| Canonical | `https://alif121727.github.io/warung-go-digital-1/...` |
| Open Graph/Twitter | Ada di ketiga halaman |
| JSON-LD | Organization + WebSite + FAQPage; teks FAQ sama dengan yang terlihat |
| Sitemap & robots | Ada; panel dalam ditutup, `app/menu.html` dibuka |
| Verifikasi Google | Tag HTML di `index.html` (jangan dihapus) |

## Navigasi & tautan

- Seluruh tautan internal relatif, sehingga situs bekerja di akar domain
  maupun subfolder (`/warung-go-digital-1/`).
- Tidak ada tautan internal rusak pada render Chromium (audit tautan).
- Tautan eksternal memakai `rel="noopener"` bila `target="_blank"`.
- Tombol WhatsApp memakai `https://wa.me/6281563324546`.

## Aksesibilitas

| Temuan | Bukti | Status |
|---|---|---|
| Tombol lompat adegan 54×6 / 34×6 px | `bersama/cerita.css` `.cerita__langkah button` | Diperbaiki: pseudo-elemen memperluas area tekan menjadi ±28 px tanpa mengubah bentuk |
| Tombol tong sampah tanpa nama | `app/index.html` hanya `title` | Diperbaiki: `aria-label="Kosongkan semua data"` |
| Input berkas tanpa label | `app/index.html`, `admin/index.html` `#fileImpor` | Diperbaiki: `aria-label` |
| Fokus terlihat | `:focus-visible` pada tombol/nav | Ada |
| Kurangi gerak | `prefers-reduced-motion` mematikan animasi, isi tetap tampil | Diuji `uji-animasi.py` |
| Kontras teks aplikasi | Diuji `uji-tema-gelap.py` (WCAG AA teks kecil) | Lulus |

Catatan: tautan teks sebaris (tinggi 16–19 px) memang lebih kecil dari 24 px,
tetapi dikecualikan oleh WCAG 2.5.8 karena berada di dalam kalimat.

## Performa

| Hal | Keadaan | Catatan |
|---|---|---|
| Video pembuka | 3,7 MB (ringan) / 7,0 MB (HD) | Diunduh setelah `load`, bukan saat parse |
| Transfer awal beranda | **2,43 MB** (sebelum perbaikan 16,11 MB) | Diukur Chromium, `content-length` |
| LCP beranda | **212 ms** | Chromium lokal, bukan jaringan 4G |
| Video cerita | 6 berkas ±3,7 MB total | `preload="none"`, hanya poster di cache inti |
| Font | Disajikan sendiri, 5 berkas WOFF2 latin (~196 KB) | Tanpa permintaan pihak ketiga; masuk cache inti |
| Gambar | SVG maskot/logo | Ringan, tajam di semua kerapatan |
| Service worker | Jaringan-dulu untuk HTML/CSS/JS, cache hanya saat offline | Perubahan langsung terlihat |
| Geser samping | Tidak ada di 320–1920 px | Diuji 7 lebar |
| Permintaan gagal | 0 | Sebelumnya `pembuka-hd.mp4` `ERR_ABORTED` |

Bobot awal beranda masih besar bila video pembuka ikut diputar. Itu wajar
untuk video promosi, dan sudah dipisahkan dari jalur render awal. Angka
terukur ada di `reports/audit-web.json`.

## SEO

- Judul dan deskripsi unik per halaman.
- FAQ memakai `<details>` yang isinya ada di DOM (bukan hanya JavaScript),
  sehingga bisa dibaca perayap.
- Data terstruktur FAQ harus terus disamakan dengan teks terlihat; `uji-google.py`
  memeriksa kecocokan itu.
- Panel dalam `noindex, nofollow`.

## Temuan terbuka

1. ~~**Font pihak ketiga.**~~ **Selesai** — WOFF2 disajikan dari `font/`,
   dimuat lewat `bersama/font-lokal.css`, dipreload, dan diuji `uji-font.py`.
2. **Video sumber 640×360.** "HD" adalah hasil pembesaran Lanczos. Bila ada
   rekaman asli ≥720p, jalankan ulang `buat-video-pembuka.py`.
3. **Lighthouse belum dijalankan.** Metrik di sini berasal dari Chromium
   (timing + `content-length`), bukan skor Lighthouse.
