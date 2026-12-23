# AGENTS.md

Catatan kerja untuk repo ini (memori sesi berikutnya).

## Isi repo

Dua bagian yang saling terhubung:

1. **Landing page** (`warung-go-digital/`) — promosi program PKM-K.
2. **Panel Mitra** (`warung-go-digital/app/`) — aplikasi pengelolaan usaha.

Sumber konten: `Proposal_PKM-K_Warung_Go_Digital.pdf`.

```
/workspace/project/
├── Proposal_PKM-K_Warung_Go_Digital.pdf
├── index.html                    # redirect ke /warung-go-digital/
├── buat-paket.py                 # pembuat ZIP siap-pakai
├── jalankan.sh                   # jalankan situs langsung di sesi ini
├── vercel.json                   # setelan deploy Vercel (dist/ = isi situs)
├── .vercelignore
├── netlify.toml                  # setelan Netlify (publish = warung-go-digital)
├── dorong.sh                     # skrip bantu push ke GitHub
├── .github/workflows/deploy-pages.yml   # deploy otomatis ke GitHub Pages
├── warung-go-digital-siap-pakai.zip     # paket siap deploy (diabaikan git)
├── warung-go-digital-repo.bundle        # seluruh repo + riwayat (diabaikan git)
├── uji/                          # skrip uji Playwright + QR
└── warung-go-digital/
    ├── index.html                # landing page  → tombol "Panel Mitra" ke app/
    ├── styles.css
    ├── app.js
    └── app/                      # ── PANEL MITRA ──
        ├── index.html            # kerangka SPA
        ├── menu.html             # halaman menu publik (tujuan QR menu)
        ├── styles.css            # sistem desain aplikasi
        ├── qr.js                 # encoder QR asli (ISO/IEC 18004)
        ├── store.js              # lapisan data + localStorage + seed
        ├── ui.js                 # ikon, modal, drawer, grafik, toast, tabelResponsif
        ├── app.js                # router + Dasbor + modul Warung
        ├── modul-transaksi.js    # pembayaran, kuitansi, CSV
        ├── modul-rating.js       # pantauan Maps, QR ulasan, balas ulasan
        ├── modul-katalog.js      # katalog WhatsApp Business
        ├── modul-promosi.js      # promo menu, poster, siaran WA
        ├── modul-foto.js         # foto produk + pengecilan gambar
        └── modul-laporan.js      # laporan bulanan + cetak
```

**Penting:** situs ini dipakai di bawah path apa pun (akar domain atau subfolder seperti
`/<repo>/`), karena seluruh tautan bersifat relatif. QR dibangun dari
`location.origin + location.pathname` di `app/app.js`, jadi tetap benar di kedua kasus.
Uji penyajian dari akar: `python3 uji/uji-akar.py` (menyalin isi situs ke folder
sementara, menyajikannya sebagai akar, lalu memeriksa rute dan tautan).

## Menjalankan lokal

Cara termudah — pakai skrip yang sudah disiapkan:

```bash
bash jalankan.sh            # port bawaan 12001
bash jalankan.sh 12002      # port lain bila perlu
bash jalankan.sh --stop     # hentikan
```

Skrip menulis log ke `.jalankan.log` dan pid ke `.jalankan.pid` (keduanya diabaikan git).
Saat berjalan, situs langsung bisa dibuka lewat URL publik:

- landing → `https://work-2-mfkngpvvghxksiwd.prod-runtime.all-hands.dev/warung-go-digital/`
- panel   → `.../warung-go-digital/app/`

Atau manual:

```bash
cd /workspace/project && python3 -m http.server 12000
# landing  → http://localhost:12000/warung-go-digital/
# panel    → http://localhost:12000/warung-go-digital/app/
```

Wajib lewat server HTTP. Membuka `index.html` langsung sebagai berkas akan
menggagalkan pemuatan `store.js` karena batasan `file://`.

Catatan: server `http.server` mati begitu sesi selesai. Untuk permanen, lihat
bagian Deploy.

## Ketentuan konten yang HARUS dijaga

| Hal | Nilai |
|---|---|
| Paket Hemat | Rp 10.000 / 30 hari |
| Paket Premium | Rp 45.000 / 30 hari |
| Paket Platinum | Rp 90.000 / 30 hari |
| Perpanjangan | sukarela, harga paket sama |
| Tidak ada paket gratis | — |
| Hemat mencakup | QR menu digital + tautan pesanan WhatsApp |
| Premium menambah | katalog WhatsApp Business, bantuan Google Maps, QR ulasan |
| Platinum menambah | materi promosi, foto maks. 5, pelatihan 30 menit, ringkasan layanan |
| Nomor WhatsApp | 081563324546 → link `wa.me/6281563324546` |

Harga menu di mockup ponsel (Nasi Goreng Rp 15.000, Es Teh Rp 5.000, Ayam Bakar
Rp 22.000) adalah contoh daftar menu warung, **bukan** harga layanan — jangan diubah.

## Desain

Arah: **situs publik mengikuti panel admin acuan video** — sidebar kiri gelap,
bilah atas gelap dengan pencarian, kanvas putih-hijau, kartu kaca, dan kartu
dasbor di hero. Hanya sidebar dan footer yang tetap gelap; isi situs terang.

- **Kerangka dasbor di landing** (≥1080px): `.situs-side` (sidebar 252px,
  10 tautan, akun, CTA), `#cariSitus` + `#hasilSitus` di bilah atas, dan
  `body { padding-left: 252px }`. Di bawah 1080px sidebar dan pencarian
  disembunyikan; topbar lama (logo + burger + panel menu) tetap dipakai.
  Jangan menampilkan sidebar di HP: ruangnya habis untuk isi.
- **Kartu hero = jendela dasbor**, bukan ponsel: `.glowcard` berisi
  `.dashmock__side` (sidebar mini), `.dashmock__main`, metrik, dan grafik SVG.
  Kelas lama `.glowcard__banner`, `.glowcard__items`, `.glowcard__head`,
  `.glowcard__foot` dipertahankan karena `animasi.js` memakai kelas itu untuk
  kedalaman 3D. Jangan mengganti nama kelasnya tanpa memperbarui uji.
- **`#inovasi`, `#maskot`, `#target` memakai `.sec--dark`**, tetapi di landing
  di-override menjadi kanvas terang di akhir `styles.css`. Yang tetap gelap
  hanya sidebar, footer, dan kartu "Warung Go" di `#aplikasi` (aksen).
- **`cerita.css` dimuat SETELAH `styles.css`.** Aturan tema terang cerita
  harus ditulis di `bersama/cerita.css`; menaruhnya di `styles.css` akan kalah
  oleh aturan gelap di `cerita.css` (pernah terjadi: teks putih di latar putih).
- Pencarian sidebar memakai `#cariSitus` + `#hasilSitus` di `app.js`; tautan
  aktif ditandai dari posisi `getBoundingClientRect()` tiap bagian. Jangan
  kembali memakai `offsetTop` — bagian cerita yang lengket membuat offset-nya
  menunjuk ke bagian yang salah.

- Font: **Bricolage Grotesque** (display), **Instrument Serif** (aksen italic),
  **JetBrains Mono** (label). Disajikan dari `font/` sendiri (lihat bagian
  "Huruf disajikan sendiri").
- Palet: tinta `#0d1a12`, amber `#f5a524`, krem `#f6f0e2`, leaf `#3ba55d`, WA `#25d366`.
- Token warna/radius/shadow ada di `:root` di `styles.css`.
- **Aplikasi bertema gelap, situs tetap terang.** Beranda, `unduh.html`, dan
  `privasi.html` tetap krem seperti aslinya (jangan diberi `color-scheme: dark`).
  Yang gelap adalah aplikasi: `pemilik/`, `admin/`, `app/` (Panel Mitra), dan
  `app/menu.html`. Tokennya ada di `bersama/gaya.css` (dipakai `pemilik/` +
  `admin/`) dan `app/styles.css` (dipakai Panel Mitra + menu). `color-scheme: dark`
  juga ditulis di CSS agar kontrol bawaan peramban ikut gelap.
- **Warna di atas warna aksen pakai token `--on-*`.** Di tema gelap, warna aksen
  (amber, leaf, merah, biru, ungu) dipakai sebagai **teks di atas latar gelap**,
  bukan sebagai latar. Karena itu ada `--on-amber`, `--on-leaf`, `--on-merah`,
  `--on-biru`, `--on-ungu` yang versinya lebih terang. Jangan menulis `color:
  var(--merah)` langsung — pakai `var(--on-merah)`, kalau tidak teksnya gagal
  kontras WCAG AA.
- **Dua hal sengaja tetap terang**: kotak QR (`.qrbox`, `.qrstand__card`) harus
  putih agar bisa dipindai kamera, dan dokumen cetak (nota di `modul-transaksi.js`
  dan `app.js`) dibuka lewat `window.open` + `print()` agar tintanya hemat.
- Lapisan futuristik memakai kelas berawalan `fx-` dan `maskot*` (aurora, kaca,
  HUD, teks bergradasi, cincin berputar, butir halus) — tetap memakai palet merek.
- **Lapisan gerak** ada di `bersama/animasi.css` + `bersama/animasi.js`, memakai
  kelas berawalan `ax-`. Dipasang di `index.html`, `unduh.html`, dan
  `privasi.html`. Berisi bilah kemajuan gulir, sorotan kursor, kemunculan
  berjenjang, kilau gradasi, denyut, kemiringan 3D, buka-tutup bagian
  (`<details>`), sapuan pemindai pada kotak QR, parallax saat menggulir,
  kanvas partikel waktu nyata, kedalaman 3D mengikuti kursor, claymorphism,
  dan sorotan teks dinamis.

  Catatan: yang diminta sebagai "3D/AR/VR" dikerjakan sebagai **kedalaman
  3D** (perspective + lapisan translateZ). AR/VR penuh butuh kamera dan
  kacamata, tidak layak untuk situs publik UMKM yang harus ringan dan
  terbuka lebar — dan tidak menambah apa pun bagi pengunjung warung.
- **Cerita Bu Tini** (`#cerita`): enam adegan, tiap adegan memakai **video**
  `warung-go-digital/video/cerita-<1..6>.mp4` (16:9, tanpa suara, `loop`) dengan
  poster `cerita-<n>.jpg`. Video sumber hanya 5,04 detik dan punya enam adegan
  yang dipisahkan potongan gambar. Tiap klip memotong **di dalam** batas
  adegannya (0 / 0,83 / 1,38 / 1,67 / 2,38 / 3,75 / 5,04 detik) — bukan jendela
  yang melintasi batas — supaya isinya cocok dengan teks adegan dan tidak
  menampilkan adegan tetangga. Gerak lambatnya diatur agar satu siklus
  bolak-balik ~2,5 detik, lalu klip dibuat ±5 siklus (12-20 detik, sesuai
  panjang adegan sumber). Adegan 6 ditutup **kartu merek** 2 detik: lambang
  warung + nama "Warung Go Digital" (`.cerita__penutup`). **Watermark "Kling AI"**
  di sudut kanan bawah dibuang dengan penapis `delogo` pada langkah pertama.
  Ilustrasi SVG lama sudah dihapus; klip dibuat ulang dengan
  `python3 buat-video-cerita.py` (tanpa argumen pun jalan).
  Video **tidak** masuk cache inti service worker
  (±4,1 MB) — hanya poster yang di-cache; mp4 tertangkap cache aset saat diputar.
  Di panggung lengket hanya video adegan aktif yang berjalan; pada tampilan daftar
  (layar sempit / kurangi gerak) `IntersectionObserver` memutar video yang terlihat.
  Dijaga `uji/uji-cerita.py`.
- **Pembuka video (intro)** di beranda: `warung-go-digital/video/pembuka.mp4`
  (1280x720, 60 detik, bersuara) ditampilkan sebagai lapisan penuh layar sebelum
  beranda, dengan tombol **"Lewati" di kanan bawah**. Berkasnya:
  `bersama/pembuka.css` + `bersama/pembuka.js`, gaya sejajar `ax-`/`fx-`.
  Sumbernya rekaman layar situs ini sendiri (640x360) yang dinaikkan ke HD dengan
  `python3 buat-video-pembuka.py` (butuh `video-sumber-pembuka.mp4`; penapis
  `scale=1280:720:flags=lanczos` lalu H.264 High + `faststart`). CRF 28, preset
  `slow`, **`-maxrate 480k -bufsize 960k`**, audio 48k mono. **Jangan pasang
  `unsharp`:** dulu dipakai dan justru merusak — ia menebalkan tepi huruf pada
  rekaman layar sehingga menambah halo dan memperkuat derau rekaman. **Jangan
  pasang `-g`:** memaksa kerangka kunci tiap 2 detik hanya berguna untuk
  melompat waktu, sedangkan pembuka diputar lurus sampai habis. Terukur, `-g 60`
  menambah 876 KB (13%) tanpa satu pun perubahan mutu (SSIM sama persis).
  **Kenapa ada batas `-maxrate` (jangan dihapus):** naik ke 1280x720 tanpa batas
  membuat bitrate melompat ke **941 kb/s**. Terukur di Chromium pada sambungan
  500-700 kb/s, video itu berhenti 4 kali dalam 16 detik — inilah "ngelag" yang
  dikeluhkan pengguna. Batas 480 kb/s menurunkan berkas dari 7,1 MB ke **3,6 MB**
  dan menghilangkan tersendatnya; SSIM frame terburuk masih 0,983 terhadap hasil
  tanpa batas (nyaris tak terbedakan). Mutu HD (1280x720) tetap utuh — yang
  turun hanya berat berkasnya.

  **Dua versi, dipilih menurut koneksi.** `pembuka.mp4` (3,6 MB, CRF 28,
  480 kb/s) untuk koneksi lambat, dan `pembuka-hd.mp4` (7,0 MB, CRF 20,
  900 kb/s) untuk koneksi lapang. Keduanya 1280x720; yang berbeda mutunya:
  SSIM **0,991 lawan 0,995** terhadap acuan CRF 16. Diukur pada 700 kb/s
  selama 22 detik, jumlah tersendat: versi ringan **2 kali**, HD **5 kali**.
  Di 2 Mb/s keduanya **nol** tersendat. Karena itu menaikkan bitrate untuk
  semua orang justru merusak pengalaman koneksi lambat — `bersama/pembuka.js`
  memilih: `saveData`, `effectiveType` 2g/3g, atau `downlink` < 1,5 Mb/s
  mendapat versi ringan; selain itu HD. Tanpa Network Information API juga
  versi ringan, sebab salah pilih ke arah HD membuat video tersendat.
  Bila HD gagal dimuat, `pembuka.js` mencoba versi ringan sebelum menyerah.
  Dijaga `uji/uji-pembuka.py` (bagian 7b).

  **Jangan ganti `preload="none"` menjadi `auto`:** `src` cadangan di HTML
  menunjuk versi ringan. Dengan `auto`, peramban mengunduh versi ringan lebih
  dulu, lalu skrip menggantinya dengan HD — dua unduhan untuk satu tayangan.
  Terverifikasi: dengan `none`, hanya satu berkas yang diminta.

  **Sumber hanya 640x360** — "HD" adalah hasil pembesaran Lanczos, bukan
  rekaman HD asli. Berkas `Tugas-Video-Alif-Fadilah-Raditya_3MB.zip` ternyata
  **identik** (SHA-256 sama) dengan `video-sumber-pembuka.mp4`, jadi tidak ada
  sumber beresolusi lebih tinggi. Bila kelak pengguna memberi rekaman asli
  >= 720p, cukup jalankan ulang `buat-video-pembuka.py`.

  Aturan yang **harus dijaga** (dijaga `uji/uji-pembuka.py`):
  - Kelas `pembuka-aktif` dipasang oleh skrip kecil di `<head>` **sebelum**
    halaman digambar, supaya beranda tidak berkelip lebih dulu. Lapisan hanya
    tampil bila kelas itu ada — jadi tanpa JavaScript ia **tidak pernah** muncul.
    Skrip `<head>` itu juga memasang jaring pengaman 3 detik: bila `pembuka.js`
    gagal dimuat, kelasnya dilepas agar beranda tidak tertutup selamanya.
  - Latarnya `pointer-events: none` — hanya kedua tombolnya yang menangkap
    ketukan, sehingga halaman di belakang tetap bisa digulir/diklik.
  - Selama pembuka tampil, animasi beranda **dihentikan** lewat
    `.pembuka-aktif body > *:not(.pembuka) * { animation: none !important }`.
    Ini bukan hiasan: animasi beranda berebut waktu prosesor dengan
    pengawasandi video, dan terukur di Chromium lebih dari separuh bingkai
    video terlepas (129 dari 233) bila dibiarkan. `animation-play-state: paused`
    **tidak** menolong (masih 118 bingkai terlepas); harus `animation: none`.
    Yang dimatikan hanya animasinya — isi beranda tetap terlihat dan tetap bisa
    diklik (lihat aturan `pointer-events` di atas), dan animasi pembuka sendiri
    tidak ikut termatikan karena `:not(.pembuka)`.
  - Mulai **tanpa suara** (peramban menolak autoplay bersuara); tombol pengeras
    di sebelah "Lewati" menyalakan suara bila dikehendaki.
  - Dilewati lewat tombol, tombol **Esc**, atau saat video habis; pilihan
    disimpan di `sessionStorage` (`wgd-pembuka`) sehingga tidak muncul lagi pada
    sesi yang sama. Video gagal dimuat → lapisan otomatis dilewati.
  - Tidak tampil saat `prefers-reduced-motion: reduce`.
  - **Video cerita ditahan selama pembuka tampil.** Adegan pertama
    "Cerita Bu Tini" ada di puncak daftar, jadi `IntersectionObserver` di
    `cerita.js` menganggapnya terlihat dan memutarnya meski masih jauh di bawah
    layar. Video itu lalu berebut bandwidth dengan video pembuka: terukur pada
    700 kb/s, pembuka berhenti 4 kali dalam 16 detik karenanya, dan **nol**
    setelah `cerita.js` menahan semua video cerita selama kelas `pembuka-aktif`
    terpasang. `MutationObserver` di `cerita.js` memulai kembali adegan yang
    tampil begitu lapisan ditutup. Ini berlaku untuk kedua jalur: panggung
    lengket (`tampilkan()`) maupun daftar/pengamat (`IntersectionObserver`).
  - Video mp4 **tidak** di-precache service worker; hanya poster
    `pembuka.jpg` yang masuk cache inti.
- **Maskot**: 4 ilustrasi SVG di `warung-go-digital/ilustrasi/` (Pak Warung,
  Si QR, Mbak Es Teh, Si Meong). Buatan sendiri, duotone, berpelat gelap agar
  terbaca di latar gelap maupun krem. Bebas dipakai untuk poster/stand QR.
- **Logo**: bentuk **warung** (tenda/kanopi + badan + konter), bukan huruf "W"
  lagi. Bentuknya satu sumber di ikon `warung` (`bersama/inti.js`, viewBox 24x24)
  dan disalin ke `styles.css`, `gaya-unduh.css`, `index.html`, `unduh.html`,
  `privasi.html`, `pemilik/index.html`, `admin/index.html`, `app/index.html`,
  kuitansi (`app/modul-transaksi.js`, `app/modul-laporan.js`), banner pasang
  (`pasang.js`), dan halaman pembuka APK (`apk/siapkan.mjs`).
  Tulisan **"warung go digital" diletakkan di bawah lambang**, jadi `.logo`
  memakai `flex-direction: column`. Jangan kembalikan ke sebaris: permintaannya
  memang tulisan di bawah lambang. Ukuran lambang dipadatkan (30px di beranda,
  34px di topbar aplikasi) agar bilah atas tetap ringkas (~75px).
  Ikon aplikasi PNG dibuat `python3 buat-ikon.py`, yang **menyalin** hasil
  `buat-logo.py` (satu sumber bentuk, tidak digambar ulang). Jadi urutannya:
  `buat-logo.py` lalu `buat-ikon.py`. `apk/siapkan-aset-android.py` memisahkan
  lambang gelap dari latar amber secara otomatis, jadi tidak perlu diubah saat
  bentuknya berganti. `playstore/ikon-512.png` hanya salinan `ikon-512.png`.
- **Perangkat logo (baru)**: `warung-go-digital/logo/` berisi set logo lengkap
  (SVG + PNG) dengan palet **oren, hitam, putih**. Lambangnya warung yang
  jendelanya berpola temukan QR (kotak-cincin-inti, rasio 1:1:3:1:1) — satu
  bentuk, dua arti: warung dan digital. Dibuat ulang dengan `python3 buat-logo.py`
  (menggambar SVG langsung, bukan lewat pembuat gambar berbasis prompt).
  - `logo-lambang.svg` — lencana oren (utama), varian `-hitam` dan `-putih`.
  - `lambang-oren.svg` / `lambang-putih.svg` / `lambang-hitam.svg` — tanpa lencana.
  - `logo-utama*.svg` (sebaris) dan `logo-tumpuk*.svg` (bertumpuk).
  - `logo-mono-*.svg` — satu warna, jendela dilubangi, untuk cetak/bordir.
  - `favicon.svg`, `favicon.ico`, dan `png/` (ikon Android/iOS, Play Store, dokumen).
  - Teks diubah jadi **kurva** memakai Bricolage Grotesque + JetBrains Mono, jadi
    SVG-nya mandiri tanpa font. Cache font di `.cache/font-logo/` (diabaikan git).
  - Warna hitam **#111111** (netral). Jangan pakai #0e100f: berona hijau sisa tema lama.
  - Halaman peraga: `warung-go-digital/logo.html`.
  - Diperiksa `python3 uji/uji-logo.py` (118 uji) — lihat bagian Verifikasi.

### Huruf disajikan sendiri (tanpa Google Fonts)

- Lima berkas WOFF2 latin di `font/`: Bricolage Grotesque variabel 400–800,
  Instrument Serif 400 + italic, Inter variabel 400–700, JetBrains Mono
  variabel 400–700. Total ~196 KB. Lisensi OFL ada di `font/OFL-*.txt` dan
  ringkasannya di `font/LISENSI.md`.
- `bersama/font-lokal.css` mendeklarasikan kelima `@font-face` dengan
  `font-display: swap` dan `unicode-range` latin. Halaman memuatnya lewat jalur
  relatif (`bersama/` dari akar; `../bersama/` dari `app/`, `pemilik/`,
  `admin/`).
- Tiap halaman mempreload satu huruf utama: Bricolage untuk halaman publik,
  Inter untuk aplikasi. Preload wajib `crossorigin` — tanpa itu berkas
  diunduh dua kali.
- Kelima berkas masuk `KERANGKA` di `sw.js` agar tulisan tetap sama saat
  offline. Menambah/mengganti huruf wajib memperbarui `VERSI`.
- `apk/siapkan.mjs` menyalin `font/` ke `apk/www/` lewat daftar `BAGIAN`.
- Jangan mengembalikan `<link>` ke `fonts.googleapis.com`: itu permintaan
  pihak ketiga (privasi), gagal saat offline, dan menambah satu koneksi.
- Dijaga `uji/uji-font.py` (74 uji): isi WOFF2, MIME bukan HTML, cache inti,
  pembuangan cache versi lama, penyalinan ke APK, dan keikutsertaan di ZIP.
  Catatan: `python -m http.server` mengirim WOFF2 sebagai
  `application/octet-stream`; GitHub Pages mengirim `font/woff2`. Keduanya
  dimuat Chromium.

### Terlihat di mesin pencari (SEO)

Supaya "Warung Go Digital" bisa ditemukan lewat Google, situs memakai
perangkat SEO biasa — semuanya di dalam `warung-go-digital/`:

- **Judul & deskripsi** tiap halaman publik. Judul memuat nama merek;
  deskripsi 70-165 huruf. `index.html` juga memuat `meta keywords` berisi
  "Warung Go Digital" dan variannya.
- **Canonical** ke `https://alif121727.github.io/warung-go-digital-1/...`.
  Alamat ini dipakai tetap, sesuai kebiasaan yang sudah ada di `unduh.html`.
  Bila situs pindah ke domain sendiri, **semua canonical, `og:url`, dan
  `sitemap.xml` harus diperbarui sekaligus** — kalau tidak, Google menunjuk
  alamat lama.
- **Open Graph + Twitter Card** agar tautan tampil rapi saat dibagikan lewat
  WhatsApp, Facebook, dan X.
- **Data terstruktur JSON-LD** (`@graph`: Organization + WebSite + FAQPage)
  di `index.html`. Organization membuat nama merek dikenali; FAQPage membuat
  pertanyaan di bagian `#tentang` berhak tampil sebagai hasil kaya. Teks
  jawaban di JSON-LD **harus sama** dengan yang terlihat di halaman — Google
  membuang data terstruktur yang tidak cocok. Dijaga `uji/uji-google.py`.
- **Bagian `#tentang`** berisi prosa "Apa itu Warung Go Digital?" dan lima
  tanya-jawab (`details.soal`). Ini isi yang benar-benar dibaca Google, bukan
  hanya meta. Gayanya ada di `styles.css`; gerak buka-tutupnya di
  `bersama/animasi.css` (sejajar dengan `.tanya` di halaman unduh).
- **`robots.txt`** mengizinkan semua halaman publik, menutup panel dalam
  (`/app/`, `/pemilik/`, `/admin/`, `/pasang-ios.html`), tetapi membuka
  kembali `/app/menu.html` karena menu QR memang publik.
- **`sitemap.xml`** mendaftarkan beranda, `unduh.html`, dan `privasi.html`.
- **Panel dalam** (`pemilik/`, `admin/`, `app/index.html`) memakai
  `noindex, nofollow`: isinya kosong tanpa data warung, tidak ada gunanya
  masuk mesin pencari.
- **Verifikasi Google Search Console** memakai metode **Tag HTML**, bukan
  berkas: `<meta name="google-site-verification" ...>` di `index.html`.
  Berkas `googleXXXX.html` tidak dipakai karena harus diletakkan di akar
  situs, sedangkan GitHub Pages menyajikan dari `warung-go-digital/`.
  **Tag ini jangan dihapus** — bila hilang, Google mencabut verifikasi
  properti dan berhenti melaporkan status pengindeksan. Dijaga
  `uji/uji-google.py` (token ditulis tetap di uji itu; bila tokennya berubah,
  perbarui keduanya sekaligus).

Yang **tidak** bisa dikerjakan dari sisi kode: mendaftarkan situs ke Google
Search Console dan meminta pengindeksan. Itu harus dilakukan pemilik akun
Google (lihat panduan yang menyertai perubahan ini). Tanpa langkah itu,
Google tetap menemukan situs lewat tautan luar, tetapi lebih lambat.

### Halaman unduh aplikasi

`warung-go-digital/unduh.html` (+ `unduh.js`, gaya di `bersama/gaya-unduh.css`)
khusus untuk mengunduh aplikasi:

- Android: APK `v1.4.6` dari rilis resmi GitHub.
**Menaikkan versi aplikasi.** Tag rilis **tidak** ditulis tetap di alur kerja;
keduanya membacanya dari `apk/package.json`:

| Alur | Tag yang dibuat |
|---|---|
| `bangun-apk.yml` | `v<versi>` (mis. `v1.4.6`) |
| `bangun-ipa.yml` | `ios-v<versi>` (mis. `ios-v1.4.6`) |

Sebelumnya tag dipatok tetap `v1.3.0`. Akibatnya, begitu rilis pertama dibuat,
langkah lampirkan selalu terlewati ("rilis sudah punya APK"), sehingga APK yang
bisa diunduh **tidak pernah memuat perubahan baru** meski alur kerjanya hijau.
Karena itu, saat menaikkan versi cukup ubah `apk/package.json` — tetapi ingat
juga menyelaraskan tautan unduh di `index.html`, `unduh.html`, dan
`uji/uji-landing.py` (tautan unduh memakai nomor versi di dalamnya).

Catatan: `uji-landing.py` memeriksa tautan unduh secara **teks**, jadi berkas
itu akan gagal sampai nomor versinya ikut diperbarui.
- iOS: **tidak memakai berkas**, melainkan menambahkan situs ke layar utama
  lewat Safari (lihat bagian berikut). Berkas IPA `ios-v1.4.6` tetap tersedia
  sebagai jalur alternatif di dalam kartu yang sama.
- `unduh.js` menandai kartu yang cocok dengan perangkat ("HP Anda") tanpa
  menghilangkan pilihan lain; tidak pernah memaksa.
- Kode QR berisi alamat halaman ini, dibuat oleh `app/qr.js` (sudah terbukti
  bisa dipindai lewat `uji/decode-qr.js`).
- Berisi rincian berkas (ukuran + SHA-256). **Perbarui angka ini setiap kali
  rilis naik versi**, jika tidak halaman akan berbohong.

### Pemasangan di iPhone/iPad

Panduannya **menyatu di `unduh.html`** sebagai bagian `<section id="pasang-ios">`,
dengan logika di `warung-go-digital/pasang-ios.js`. Sengaja tidak dipisah ke
halaman sendiri: dari beranda, pengguna iPhone cukup sekali ketuk untuk sampai
ke panduan, tanpa berpindah halaman.

`warung-go-digital/pasang-ios.html` kini hanya **pengalih** ke
`unduh.html#pasang-ios` (tautan lama tetap hidup). Jangan diisi ulang;
berkas itu tidak didaftarkan di `sw.js`.

**Batasan yang tidak bisa dilanggar:** berkas IPA dibangun dengan
`CODE_SIGNING_ALLOWED=NO`, jadi **tidak ditandatangani Apple**. iOS menolak
memasang IPA tanpa tanda tangan, dan tidak ada cara memasang berkas aplikasi
langsung di iPhone tanpa akun pengembang berbayar (atau AltStore/Sideloadly
lewat komputer). Karena itu "unduh langsung di iPhone" tidak mungkin lewat
berkas. Jalan yang benar dan tetap bisa dipakai tanpa komputer adalah
menambahkan situs ke layar utama:

1. Buka di **Safari** — hanya Safari yang bisa memasang ke layar utama di iOS.
2. Ketuk **Bagikan** → **Tambahkan ke Layar Utama** → **Tambah**.

Bagian panduan menyesuaikan diri: sudah terpasang → ucapan + langkah
disembunyikan; iPhone lewat Chrome/Firefox → diarahkan ke Safari + tombol salin
tautan; bukan iOS → diarahkan ke langkah pemasangan APK. Deteksi iOS **wajib** menyertakan iPad modern
(`navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1`), sebab
iPadOS 13+ melaporkan dirinya sebagai macOS dan akan luput bila hanya memakai
agen pengguna. Uji: `python3 uji/uji-ios.py`.

### Cache: perubahan harus langsung terlihat

GitHub Pages mengirim `cache-control: max-age=600`. Bila `sw.js` ikut diambil
lewat cache HTTP, menaikkan `VERSI` pun tidak langsung berlaku, dan aset
stale-while-revalidate membuat tampilan baru baru muncul pada muat ulang
**kedua**. Ini pernah membuat perubahan dianggap "tidak ada".

Aturan yang berlaku sekarang (`sw.js` + `pasang.js`):
- Registrasi memakai `updateViaCache: 'none'` — `sw.js` selalu dicek ke jaringan.
- **HTML, CSS, dan JS: network-first** dengan `fetch(..., { cache: 'reload' })`.
  Cache hanya dipakai saat offline. Jangan ubah ini menjadi stale-while-revalidate;
  tampilan akan tertinggal satu muat ulang.
- Gambar/ikon boleh tetap stale-while-revalidate (jarang berubah).
- Menaikkan `VERSI` tetap wajib saat berkas berubah banyak, agar cache lama dibuang.

Penting saat menambah seksi yang memakai `.fx-aurora`: seksi induk **wajib**
`position: relative` (atau `overflow: hidden`). Bila tidak, elemen absolut
memakai viewport sebagai acuan, lolos dari klip, dan halaman jadi bisa
digeser samping. Uji anti-geser samping: `uji/uji-landing.py`.

### Aturan lapisan gerak (`ax-`)

Lima belas aturan yang gampang dilanggar dan akibatnya tidak kelihatan sampai
seseorang mengeluh. Uji semuanya ada di `uji/uji-animasi.py`.

1. **Pakai `translate`/`scale`, jangan `transform`, untuk kemunculan.**
   Banyak kartu memakai `transform` untuk animasi sorotnya sendiri. Dua
   aturan yang menulis properti sama akan saling menghapus — yang menang
   membunuh yang kalah. Properti `translate`/`scale` berdiri sendiri dan
   otomatis digabung dengan `transform`.
2. **Kemunculan memakai `animation`, bukan `transition`.** Kartu-kartu di
   situs ini sudah memakai `transition` untuk animasi sorotnya. Dua aturan
   yang menulis `transition` saling menghapus — yang belakangan di kaskade
   membunuh yang lain. Akibatnya kartu muncul seketika tanpa pudar dan
   sorot hovemya ikut mati. `animation` dan `transition` adalah dua mesin
   terpisah yang bisa hidup bersamaan. Kemunculan ditahan dengan
   `animation-play-state: paused` sampai kelas `ax-in` dipasang.
3. **Jangan pernah menulis kelas `ax-reveal` di HTML.** Kelas itu dipasang
   oleh `animasi.js`, yang juga menambahkan `ax-in`. Kalau ditulis di HTML,
   tanpa JavaScript tidak ada yang menambahkan `ax-in`, dan seluruh isi
   halaman jadi tak terlihat. Hal yang sama berlaku untuk animasi hero:
   keadaan awal ditaruh di dalam `@keyframes`, bukan di luar.
4. **Jangan animasikan `transform` pada `.fab`.** Tombol WhatsApp mengambang
   disembunyikan dengan `transform: translateY(120%)` dan muncul lewat kelas
   `.show`. Animasi yang menulis `transform` mengalahkan aturan itu dan
   membuat tombol muncul terus — area tak terlihat yang masih bisa diklik.
5. **Kurangi gerak harus benar-benar mengurangi.** Saat
   `prefers-reduced-motion: reduce`, semua gerak mati tetapi tidak ada isi
   yang boleh tersembunyi. Karena kemunculan memakai `animation`, blok
   kurangi-gerak **wajib** mematikan `animation` sekaligus memaksa
   `opacity`/`translate` ke keadaan akhir. Gerak yang bergantung kursor juga
   tidak boleh dipasang di perangkat sentuh.
6. **Animasi isi `<details>` memakai selektor `[open]`.** Tanpa itu,
   animasinya berjalan saat halaman dimuat di dalam kotak yang masih
   tertutup, lalu habis sebelum pengunjung sempat membukanya. Tinggi kotak
   dianimasikan murni lewat CSS (`::details-content` + `interpolate-size`),
   jadi tetap bekerja tanpa JavaScript; peramban lama hanya kehilangan
   geraknya, bukan isinya.
7. **Parallax dan kedalaman 3D juga tidak boleh menulis `transform`.**
   Parallax memakai `translate`, kedalaman 3D memakai `translate: x y z` pada
   lapisan dan `transform` HANYA pada wadah panggung (`.hero__visual`, dan
   wadah bagian seperti `.plans`/`.bento`/`.pilihan`) — satu-satunya elemen
   yang belum memakai `transform` untuk apa pun. Menulisnya di chip, kotak
   QR, atau glowcard akan menghapus kemiringan dan sorot hovemya.
   Lapisan juga **tidak boleh** menulis `transition`: kartunya sudah memakai
   `transition` untuk sorot hover, dan dua aturan `transition` saling
   menghapus. Penghalusan geraknya dikerjakan `animasi.js` per bingkai.
8. **Claymorphism tidak boleh menimpa `background`.** Percobaan pertama
   menggantinya dengan krem, dan lencana hijau jadi putih dengan teks putih di
   atasnya — tak terbaca. Clay hanya menambah bayangan dalam, memakai putih
   dan hitam tembus pandang, sehingga resep yang sama bekerja di latar amber,
   hijau, maupun tinta gelap.
9. **Kanvas waktu nyata wajib berhenti.** Saat tab tidak aktif dan saat
   "kurangi gerak" aktif. Tanpa itu halaman memakai baterai walau tidak
   dilihat. Jumlah titik dibatasi oleh luas layar, dan baru mulai digambar
   setelah halaman tenang — ini hiasan, bukan isi.
   **Kanvasnya satu saja, dipasang di `<body>` dengan `position: fixed`.**
   Satu kanvas per bagian berarti bitmap setinggi beberapa layar, dan sepuluh
   bagian berarti sepuluh bitmap. Karena kanvas kini `fixed`, ia berada di
   atas latar setiap bagian; wadah yang punya latar cukup diberi
   `position: relative` (TANPA `z-index` — menambahkannya mengubah pembulatan
   pecahan dan menggeser 17 elemen tabel 1px). Warnanya ikut bagian yang
   sedang di tengah layar: muda di bagian gelap, amber tua di bagian terang.
10. **Sorotan teks tidak boleh menyentuh elemen bergradasi.** Keduanya
    memakai `background`; sorotan akan menang dan menghapus gradasinya.
    Judul hero (`em.fx-grad`) karena itu dikecualikan. Sorotan juga hanya
    dipasang pada kalimat penentu, bukan setiap `<strong>`: halaman unduh
    memakai `<strong>` untuk label pendek ("Unduh APK"), dan menyorot semuanya
    membuat halaman terasa penuh stabilo. Karena itu hanya yang berada di
    tengah kalimat yang dipilih.
11. **Efek gerak berlaku di SELURUH halaman, bukan hanya hero.** Parallax,
    kanvas, claymorphism, dan sorotan teks harus ada di bagian terang maupun
    gelap, di `index.html`, `unduh.html`, dan `privasi.html`. Sebelumnya
    semuanya hanya hidup di hero yang gelap; uji bagian 7q–7s di
    `uji/uji-animasi.py` menjaga supaya tidak kembali begitu.
    Pengecualian yang disengaja: `privasi.html` tidak diberi parallax pada
    isinya. Halaman itu dokumen bacaan, dan menggeser paragraf yang sedang
    dibaca lebih mengganggu daripada indah — di sana cukup kanvas, clay pada
    kartu ringkasan, kedalaman 3D pada kartu, dan sorotan teks.
12. **Parallax jangan dipasang pada elemen yang punya animasi kemunculan.**
    Keduanya memakai `translate`, dan animasi kemunculan menang — parallax
    diam-diam tidak bekerja. `animasi.js` karena itu melewati elemen
    ber-`ax-reveal` dan anak langsung wadah ber-`ax-stagger`. Kedalaman 3D
    pada anak wadah berjenjang juga dilewati, dengan alasan yang sama.
13. **Satu pseudo-elemen, satu pemilik.** Cincin hover memakai `::before`,
    kilau `.ax-glide` memakai `::after`. Dulu keduanya memakai `::after`;
    aturan cincin memberi `opacity: 0`, lalu hover menaikkannya ke 1 tanpa
    transisi, sehingga gradasi putih 28% muncul dalam satu bingkai — terbaca
    sebagai kilatan cahaya. Kilau sekarang `opacity: 0` + transisi 0,38 dtk,
    intensitas 14%, cincin 1 px. Jangan menyatukan keduanya lagi. Dijaga
    `uji/uji-animasi.py` (197 uji).

14. **Efek hover mati di layar sentuh.** Bungkus dengan
    `@media (hover: none)`; tanpa itu efek menempel setelah ketukan.

15. **Ubah efek gerak harus disertai sidik jari tata letak.** Bandingkan
    posisi setiap elemen sebelum dan sesudah (versi lama vs baru, dua putaran
    bergantian untuk membatalkan derau pemuatan font). Tata letak harus
    identik. Dua percobaan awal gagal di sini: padding pada ikon emoji
    menambah tinggi kartu, dan `z-index` pada wadah menggeser kolom tabel.

Jaring pengaman berlapis: bila `IntersectionObserver` tidak ada atau sesuatu
menghalangi, `animasi.js` menampilkan semua setelah 4 detik. Jangan dihapus.

## Panel Mitra (aplikasi)

Aplikasi klien-sisi murni: **tanpa server, tanpa basis data**. Seluruh data disimpan di
`localStorage` browser, jadi bisa dideploy ke hosting statis apa pun (Netlify, Vercel,
GitHub Pages). Saat pertama dibuka, `store.js` memulai dengan **data kosong** — pemilik
warung baru belum punya pelanggan. Dasbor menampilkan ajakan **Daftarkan Warung** dan
**Muat data contoh**; tombol tong sampah di bar atas mengosongkan semuanya kembali.

### Enam modul wajib

| Modul | Isi |
|---|---|
| **Transaksi & Pembayaran** | Tagihan paket/langganan, pencatatan pembayaran (QRIS, transfer, tunai, e-wallet), kuitansi cetak, ekspor CSV |
| **Rating & Reputasi** | Pantauan rating Google Maps 90 hari, QR ulasan per warung, balas ulasan, bahan cetak kartu meja |
| **Katalog WhatsApp** | Produk format WhatsApp Business Catalog, pratinjau tampilan chat, bagikan via wa.me |
| **Promosi Digital** | Tiga jenis: promo menu, poster digital (4 tema, cetak A4/SVG), siaran WhatsApp + ukuran hasil |
| **Foto Produk** | Unggah/kamera, pengecilan otomatis ke 900px & ≤260 KB, status draf/siap/terbit |
| **Laporan Bulanan** | Pendapatan, transaksi, warung, rating, promosi, konten — narasi otomatis + cetak A4 & unduh teks |

### Arsitektur

- **Router berbasis hash**: `#/dasbor`, `#/warung`, `#/transaksi`, `#/rating`,
  `#/katalog`, `#/promosi`, `#/foto`, `#/laporan`.
- **Pola modul**: setiap `modul-*.js` memanggil
  `App.register(id, { label, judul, ic, grup, badge, cari, render(root) })`.
  Menambah modul = tambah satu berkas + satu `<script>` di `index.html`.
- **`store.js`** menyediakan `all/find/where/add/update/remove/uid` plus hitungan
  turunan: `ringkas()`, `trenPendapatan(n)`, `topWarung(n)`, `perMetode()`,
  `laporanBulanan(periode)`, `daftarPeriode()`, `ekspor()`, `impor()`.
- **`ui.js`** berisi ikon SVG, `modal`, `drawer`, `toast`, `konfirmasi`, `salin`,
  `unduh`, `grafikTren` (batang bertumpuk), `grafikGaris` (SVG), `stat`, `bintang`.
- **`qr.js`** encoder QR asli (mode byte, ECC L/M/Q/H, versi 1–40, mask 0–7).
  `QR.draw(canvas, teks, { size, ecc, dark })` dan `QR.encode(teks, ecc)`.

### Halaman publik

`app/menu.html?w=<id-warung>` — halaman menu yang dibuka pelanggan setelah memindai QR
menu. Setiap item punya tombol pesan WhatsApp dengan teks terisi otomatis.

Sumber datanya dicoba berurutan: (1) **berkas terbit** `menu/<id>.json`, (2) **server
sinkron** `/api/menu?id=<id>`, (3) **`localStorage`** perangkat. Berkas terbit inilah
yang membuat QR bisa dibuka HP pelanggan mana pun — lihat `PANDUAN-MENU-PUBLIK.md`.

**Penting — alamat QR.** `app.js` menyusun tautan QR dari `situsPublik()`, yaitu
`<meta name="wgd-situs-publik">` di `app/index.html`. Jangan kembali memakai
`location.origin`: di dalam APK halaman dimuat dari `https://localhost`, sehingga QR
yang dicetak menunjuk alamat yang tidak bisa dibuka pelanggan. Dijaga `uji/uji-menu-publik.py`.

**QR membawa server/tenant.** Bila penerbitan memakai metode server, `urlMenu()`
menambahkan `server` dan `tenant` ke tautan QR. `app/menu.js` menyimpan keduanya
dari query **sebelum** memuat menu. Ini wajib karena metode server tidak menulis
berkas statis `menu/<id>.json`; tanpa parameter itu, HP pelanggan tidak punya
cara menemukan alamat server. Hanya `http:`/`https:` yang diterima. Dijaga
`uji/uji-tautan-server.py` (9 uji).

**Terbitkan menu.** Tombol **Terbitkan menu** di jendela QR mengunduh `menu-<id>.json`
(hanya data etalase: nama, WA, alamat, daftar menu — tanpa transaksi/catatan). Pemilik
mengunggahnya ke folder `menu/`. Dijaga `uji/uji-menu-publik.py`.

**Penerbitan menu otomatis.** `app/terbit.js` mengunggah `menu-<id>.json` **sendiri**
setiap kali data warung atau menunya berubah, sehingga pengelola tidak perlu mengunduh
lalu mengunggah dengan tangan. Dua cara, dipilih di **Penerbitan otomatis** (tombol di
jendela QR):

1. **GitHub Contents API** (disarankan) — butuh token halus dengan izin
   `Contents: Read and write` pada repositori situs. Token disimpan di
   `localStorage` perangkat pengelola saja (`wgd-terbit-v1`), tidak pernah dikirim ke
   mana pun selain `api.github.com`.
2. **Server sinkron** — dikirim ke `POST /api/menu-publik` pada `sinkron/server.mjs`
   (menerima kunci tulis **atau** kunci baca), lalu dibaca halaman menu lewat
   `/api/menu?id=<id>`.

Pemicunya **langganan perubahan di `Store`** (`Store.padaUbah`), bukan penangan tombol.
Jangan kembali menaruh pemicu di penangan klik: perubahan dari impor atau modul lain
akan lolos. Beberapa perubahan cepat digabung jadi satu kiriman (`Terbit.antre`, jeda
2,5 detik). Bila belum diatur, modul ini diam saja. Dijaga `uji/uji-terbit-otomatis.py`.

**Cache.** `sw.js` memakai jaringan-dulu untuk `.css/.js/.json` agar harga di berkas
menu tidak basi. Jangan hapus `.json` dari pola itu.

### QR 3-in-1: menu + penilaian + pesanan/pembayaran

Satu pindai QR membuka **tiga tab** di `app/menu.html` (`app/menu.js`):

1. **Menu** — semua item, **paling laris di atas**. Tombol `+` memasukkan ke keranjang.
2. **Nilai** — bintang 1–5 per hidangan (disimpan di HP pelanggan, `wgd-nilai-v1`) plus
   peta warung (`placeId` → Google Maps).
3. **Bayar** — keranjang, total, tujuan pembayaran warung, lalu kirim pesanan.

**Urutan "paling laris".** Dihitung dari catatan harian pemilik (`catatan[].item[]`),
dijumlahkan per nama item. Dua jalur menyediakannya:
- **Server** — `/api/menu?id=<id>` menghitung `laris` dari laporan yang tersimpan.
- **Berkas terbit** — `menu/<id>.json` hanya memuat `laris` bila pengelola menambahkannya.

Pencocokan nama item memakai huruf kecil + `trim` agar "Nasi Goreng" dan "nasi goreng "
dianggap sama. Jangan memakai pencocokan persis.

**Pesanan lintas perangkat.** Pembeli dan pemilik memakai HP berbeda, jadi pesanan harus
lewat server (`sinkron/server.mjs`). Endpoint:

| Endpoint | Kunci | Guna |
|---|---|---|
| `POST /api/pesanan` | **tidak perlu** | Pelanggan membuat pesanan. Bentuknya divalidasi dan itemnya dibatasi 60. |
| `GET /api/pesanan?w=<id>` | kunci baca/tulis | Pemilik menarik pesanan warungnya. |
| `POST /api/pesanan-ubah` | kunci baca/tulis | Pemilik menandai `lunas`/`batal`. Warung lain ditolak 403. |

`POST /api/pesanan` sengaja **terbuka**: pelanggan tidak memegang kunci apa pun. Yang
menjaganya adalah validasi bentuk, batas jumlah item, dan batas 400 pesanan tersimpan.
**Harga item masih berasal dari kiriman pelanggan dan tidak dihitung ulang
server.** Pemilik wajib membandingkan total dengan menu sebelum menandai lunas.
Jangan mengaktifkan pembayaran otomatis sebelum server menghitung ulang harga
dari menu terbit (lihat `docs/testing/FINAL_INTEGRATION_QA_48886CB.md`, O-1).
Status: `menunggu` → `dibayar-klaim` (pelanggan menekan "saya sudah bayar") → `lunas`
(pemilik memastikan uang masuk). **Tanpa unggah bukti** — sengaja, agar tidak menyulitkan
pelanggan (keputusan pemilik produk).

**Batas 30 menit.** Server menulis `batas = dibuat + 30 menit`. Pemilik melihat
"Belum bayar · lewat N menit" dan penghitung **Lewat 30 menit** di tab Pesanan
(`Pesanan.lewatBatas`). Hitungan ini dari waktu, bukan dari pesan tambahan.

**Alamat server untuk pelanggan.** Pelanggan tidak boleh disuruh mengisi apa pun.
`app/terbit.js` dan `berkasMenu()` menulis `server` ke dalam berkas menu, lalu
`app/menu.js` menyimpannya di `localStorage` (`wgd-menu-server`). `bersama/pesanan.js`
mencari alamat berurutan: `<meta name="wgd-menu-server">` → `wgd-menu-server` →
setelan `Sinkron`. Bila server mati, pesanan **tidak hilang**: ia masuk antrean
(`wgd-antrean-pesanan-v1`) dan dikirim ulang saat halaman dibuka lagi
(`Pesanan.kirimAntrean`).

### Bunyi notifikasi khas

`bersama/bunyi.js` membuat **kicauan burung** dengan Web Audio (4 nada, osilator sine) —
tanpa berkas suara, jadi tidak ada urusan hak cipta — lalu mengucapkan
**"Pembayaran diterima sejumlah N rupiah"** lewat `speechSynthesis` (suara bawaan HP).

Dua syarat yang harus diingat:
1. Peramban baru mengizinkan bunyi **setelah pengguna menyentuh halaman**. Karena itu
   `Bunyi.bukaKunci()` dipasang pada `pointerdown`/`keydown` pertama. Jangan menghapusnya.
2. Bila aplikasi **benar-benar tertutup**, tidak ada web yang bisa membunyikan suara.
   Aplikasi pemilik harus terbuka (atau berjalan sebagai APK/PWA). Ini batas teknologi,
   bukan bug. Tombol **Uji bunyi notifikasi** di tab Pesanan memudahkan pemeriksaan.

### Tab Pesanan di aplikasi pemilik

`pemilik/pesanan-pemilik.js` menarik pesanan tiap 20 detik (`PesananPemilik.mulai`),
membunyikan notifikasi untuk pesanan yang **baru** (bukan hasil muat awal — dibatasi
5 menit, dan id yang sudah dibunyikan dicatat), lalu menampilkan lencana di tabbar.
Pemilik menandai **Uang sudah masuk** atau **Batalkan**. Tanpa server, tab ini menjelaskan
apa yang kurang — bukan layar kosong.

### Data kosong & data contoh

Kondisi awal **kosong** (`Store.kosongkan()` / `kosong()` di `store.js`): semua koleksi
berisi array kosong. `Store.muatContoh()` mengisi data contoh untuk uji coba/demo:
8 warung (6 aktif), 35 transaksi, 47 produk katalog, 14 promosi, 11 foto, 8 QR ulasan,
dan 248 titik pantauan rating 90 hari.

Setiap modul punya **empty state** (`UI.kosong`) yang ramah, dan harus tahan data kosong
tanpa `NaN`/`undefined`. Tombol **Cadangan** mengunduh JSON; **Pulihkan** memuatnya kembali.

⚠️ **Batas penting:** halaman publik `app/menu.html` membaca data dari `localStorage`
perangkat **pemilik** hanya sebagai pilihan terakhir (untuk demo di satu HP). Dua jalur
yang benar sudah tersedia: **berkas terbit** `menu/<id>.json` dan **server sinkron**
`/api/menu?id=<id>`. Untuk pesanan dan notifikasi pembayaran, server sinkron **wajib
menyala** — lihat bagian "QR 3-in-1" di atas.

### Ikon SVG wajib punya ukuran

`UI.icon()` selalu menyetel `width`/`height` (bawaan 18). Tanpa itu, SVG tanpa aturan CSS
akan membengkak memenuhi wadahnya — ikon kaca pembesar di kotak pencarian pernah
membengkak jadi 218×218 px. Setiap kelas ikon baru (`.toolbar .search svg`, dst.) juga
harus punya `width`/`height` sebagai jaring pengaman.

## Verifikasi (wajib sebelum menyatakan selesai)

Uji dengan Chromium di `/usr/bin/chromium` lewat Playwright. Pasang dulu:

```bash
pip install playwright pillow numpy
```

**Gerbang masuk** — jalankan `python3 uji/uji-masuk.py` (**80 uji**). Menjaga:
aplikasi tidak terbuka sebelum masuk, kata sandi tidak pernah tersimpan apa
adanya, sesi bertahan saat dimuat ulang/dibuka lagi & hilang setelah keluar,
kredensial bebas tetapi tetap di-hash, migrasi hash 150k→310k, pembatasan
percobaan, peran Pemilik & Pengelola terpisah, dan keadaan tanpa
`crypto.subtle` menjelaskan masalahnya serta menonaktifkan tombol Masuk.
Temuan lengkap ada di `docs/audit/AUTH_AUDIT.md`.

**Landing page + halaman unduh** — jalankan `python3 uji/uji-landing.py`
(**55 uji**; server di `http://localhost:12000/warung-go-digital/`). Mencakup
anti-geser samping 9 lebar, maskot termuat, tautan unduh tepat, QR terdekode,
sidebar desktop, pencarian situs, dan kartu dasbor di hero.

**Lapisan gerak** — jalankan `python3 uji/uji-animasi.py`. Menjaga sepuluh
aturan di atas: halaman terbaca tanpa JavaScript, kurangi-gerak tidak
menyembunyikan isi, tidak ada animasi ganda dengan `app.js`, tidak ada geser
samping di 8 lebar layar, tombol WhatsApp tetap tersembunyi di puncak,
kemunculan benar-benar memudar (bukan seketika), bagian bisa dibuka dengan
animasi dan tetap jalan tanpa JavaScript, parallax bergeser beda kecepatan,
kanvas benar-benar berubah antar bingkai, kedalaman 3D tidak menghapus
kemiringan chip, clay tidak menimpa warna latar, dan sorotan teks tidak
menyentuh judul bergradasi.

**Panduan pasang iPhone** (bagian di `unduh.html`) — jalankan
`python3 uji/uji-ios.py`. Mencakup penyesuaian perangkat (Safari, Chrome iOS,
iPad modern, Android, sudah terpasang), tautan silang, dan anti-geser samping
7 lebar.

**Huruf lokal** — jalankan `python3 uji/uji-font.py` (**74 uji**). Memastikan
tidak ada satu pun rujukan ke Google Fonts, lima WOFF2 latin ada dan sah,
preload tepat, semua keluarga termuat dari origin sendiri, cache inti memuat
font, cache versi lama dibuang, font ikut ke APK dan ZIP, dan huruf tetap
tersedia saat offline.

**Fitur aplikasi Pemilik** — `python3 uji/uji-mingguan.py` (46),
`python3 uji/uji-panduan.py` (36), `python3 uji/uji-kuitansi.py` (49). Menjaga
batas minggu Senin–Minggu (termasuk kabisat, lintas bulan/tahun, tengah malam,
tanggal ganda), kemajuan panduan yang dihitung dari data dan pulih setelah data
dihapus, satu jalur cetak untuk struk kasir + kuitansi harian, keamanan XSS, dan
isolasi kuitansi per outlet.

**QA browser rilis** — `python3 uji/uji-qa-rilis.py` (34 uji). Menjalankan
landing, Pemilik, dan Pengelola di 1440/768/390/320 px; memeriksa galat konsol,
respons ≥ 400, overflow, alt/label/nama tombol, tujuh tab Pemilik, kartu
mingguan, dialog cetak, dan mode offline. Tangkapan layar ke
`reports/qa-48886cb/`.

**Landing page** — `http://localhost:12000/warung-go-digital/`:
1. Tidak ada error console / pageerror.
2. `document.documentElement.scrollWidth <= window.innerWidth` di 320, 360, 390, 414,
   600, 768, 900, 1024, 1280, 1440, 1920 px.
3. Font termuat (`document.fonts`).
4. Harga di kartu, blok langganan, dan dropdown formulir sesuai tabel di atas.
5. Formulir mengirim pesan ke `wa.me/6281563324546`.

**Logo** — jalankan `python3 uji/uji-logo.py` (118 uji). Semua diukur dari
hasil render Chromium: XML sah, tanpa galat JS, tanpa rujukan font eksternal,
palet hanya oren/hitam/putih (rona tiap piksel 18-54 derajat atau abu-abu netral),
oren jadi kelas warna terbesar pada lambang utama, tetap berbentuk di 16 dan 32
piksel, tidak ada isi yang melewati viewBox (uji dengan memperluas viewBox 25%),
dan tiap PNG seukuran namanya. Uji ini menemukan dua hal saat dibuat: hitam
#0e100f yang berona hijau, dan `lambang-*` yang terpotong karena tinggi
ditetapkan tanpa mempertimbangkan lambang 1,35 kali lebih lebar daripada tinggi.

**Tema gelap** — jalankan `python3 uji/uji-tema-gelap.py` (19 uji). Menjaga
empat halaman aplikasi (`pemilik/`, `admin/`, `app/`, `app/menu.html`) benar-benar
berlatar gelap, `color-scheme` gelap, teks kecil lolos kontras WCAG AA, tidak ada
galat JS, dan kotak QR tetap putih agar bisa dipindai.

**Paket layanan** — `python3 uji/uji-paket.py` (25 uji). Menjaga tiga paket
berbayar Hemat/Premium/Platinum, harga Rp 10.000/45.000/90.000 per 30 hari,
tidak ada paket gratis, tabel fitur, formulir, FAQ, JSON-LD, dan harga di
Panel Mitra tetap sama.

**Panel Pengelola (CSV rekap)** — `python3 uji/uji-rekap-csv.py` (26 uji).
Menjaga tombol `CSV rekap` di tab Mitra: satu baris per mitra, urutan dari
pendapatan terbesar, angka ringkasan cocok, nama berkoma/tanda kutip tetap
utuh, pencarian tidak memotong ekspor, BOM Excel, CSV per mitra, tanpa galat
JS, dan tanpa geser samping di 390 px.

**Panel Mitra** — `http://localhost:12000/warung-go-digital/app/`:
1. Kedelapan modul terbuka tanpa error (`#/dasbor` … `#/laporan`).
2. Overflow bersih di 11 lebar layar × 8 modul = 88 kombinasi.
3. Data bertahan setelah `location.reload()`.
4. QR bisa dipindai: render QR ke PNG, lalu dekode ulang dan bandingkan teksnya.
   ```bash
   cd /tmp/qrtest && npm install jsqr pngjs
   node harness.js        # 9/9 kasus harus lulus
   ```
5. Halaman `app/menu.html?w=<id>` menampilkan menu dan tombol pesan per item.

### Jebakan CSS yang sudah pernah kena

- Grid dengan anak berisi `<select>` beropsi panjang bisa meledak melebihi viewport.
  Obatnya: `.contact__grid > * { min-width: 0; }` (landing) dan `.grid > * { min-width: 0 }`
  (panel). Selalu uji 320px.
- `.sect` (kepala halaman + tombol aksi) dan `.toolbar` harus `flex-wrap: wrap`, dan
  di bawah 620px tombolnya dibuat melebar. Tanpa itu, 320px meluber.
- `.card__head .sel` (saringan panjang) perlu `width: 100% !important` di bawah 620px.
- Bilah atas: judul perlu `flex: 1; min-width: 0` + `text-overflow: ellipsis`; label
  teks tombol Cadangan/Pulihkan disembunyikan di layar sempit.
- `.qr-card` / `.qrfloat` dan chip posisinya absolut — di layar sempit perlu
  dirapatkan ke tepi (lihat `@media (max-width: 620px)`).

### Jebakan kode yang sudah pernah kena

- **Jangan pakai satu nama atribut `data-*` untuk dua hal berbeda** (mis. chip saringan
  dan tombol aksi). Kejadian nyata: `data-balas` dipakai chip saringan sekaligus tombol
  balas ulasan → klik chip ikut membuka modal. Pakai nama berbeda: `data-saringbalas`
  untuk saringan, `data-balas` untuk aksi.
- **Jangan buang `id` saat menyusun daftar modul.** Kejadian nyata: `bangunNav` memakai
  `ids.map(id => daftar[id]).filter(Boolean)`, sehingga objeknya kehilangan `id` dan
  semua tombol menu jadi `data-go="undefined"` — navigasi Panel Mitra mati total, dan
  di HP (yang hanya punya menu geser) pengguna terkunci di satu halaman. Selalu bawa
  `id` bersama definisi: `ids.filter(id => daftar[id]).map(id => ({ id, ...daftar[id] }))`.
  Uji ini tidak terdeteksi kalau uji hanya menyetel `location.hash` langsung; klik
  tombol menu secara nyata.
- Encoder QR: `isFunction()` tidak boleh menandai blok 9×9 kanan-bawah sebagai modul
  fungsi. QR hanya punya tiga pola pencari (kiri-atas, kanan-atas, kiri-bawah). Salah
  menandai → modul tidak ikut di-mask → QR versi 1–2 gagal dipindai.
- **Berkas uji harus menulis dan membaca berkas yang sama.** Kejadian nyata:
  `uji-qr.py` menulis PNG ke `./` tetapi `decode-qr.js` membaca `/tmp/<nama>.png`,
  sehingga dekode memakai berkas basi dan melaporkan "LULUS" palsu (hasil dekode
  memuat port 12040 dari uji lama, padahal server aktif 12000). Sekarang skrip menulis
  ke `tempfile.mkdtemp()` dan mengoper jalur berkasnya ke `decode-qr.js`.
- **Ikon SVG tanpa `width`/`height` membengkak.** Kejadian nyata: `UI.icon()` menyusun
  `<svg viewBox="0 0 24 24">` tanpa ukuran. Ikon tombol selamat karena ada aturan
  `.btn svg { width: 15px }`, tetapi ikon kaca pembesar di kotak pencarian modul tidak
  punya aturan CSS serupa, sehingga SVG-nya membengkak mengikuti wadah: **218×218 px**
  di modul Warung, Transaksi, Katalog, dan Foto — tampak seperti logo raksasa yang
  "tidak sinkron". Perbaikan: `UI.icon()` selalu menyetel `width`/`height` (bawaan 18),
  dan `.search svg` diberi ukuran 15px sebagai jaring pengaman.
- **Uji yang butuh data contoh harus memuatnya sendiri.** Kondisi awal aplikasi kini
  kosong. Uji yang memeriksa tabel terisi atau halaman menu harus memanggil
  `Store.muatContoh()` lebih dulu. Perhatikan juga: `b.new_page()` / `new_context()`
  membuat penyimpanan baru, jadi setiap konteks perlu memuat data contoh sendiri.

### Dukungan HP (ponsel)

Tampilan harus layak di HP karena QR dibuka dari kamera ponsel. Yang sudah diterapkan:

- `viewport-fit=cover` pada ketiga HTML + `env(safe-area-inset-*)` sebagai variabel
  (`--safe-t/b/l/r` di `app/styles.css`, `--safe-*` di `styles.css` landing).
- Tinggi layout memakai `100dvh` (bukan `100vh`) agar tidak terpotong bilah alamat
  peramban ponsel. Berlaku pada `.app`, `.side`, dan `.modal__box`.
- Input wajib `font-size: 16px` pada perangkat sentuh; di bawah itu iOS Safari
  melakukan zoom otomatis saat mengetik.
- Target sentuh minimal 40px (`@media (pointer: coarse)`): burger, logo, `.navitem`,
  tombol ikon bilah atas, tombol "Pesan" di menu publik.
- Tabel berubah jadi kartu di layar sempit lewat `UI.tabelResponsif()` (`app/ui.js`),
  dipanggil di akhir render (`app/app.js`). Sel label diisi dari `<th>` menjadi
  `data-label`, `thead` disembunyikan, sehingga tidak perlu geser ke samping.
- Bilah atas, sidebar, drawer, toast, dan tombol mengambang WhatsApp diberi padding
  area aman agar tidak tertutup poni/bilah bawah iPhone.

Uji HP: `python3 uji/uji-hp.py` (jika ada) atau skrip Playwright dengan
`is_mobile=True, has_touch=True` pada lebar 320/360/390/430 dan tablet 768.

## Membuat paket ZIP siap-pakai

```bash
python3 buat-paket.py
```

Menghasilkan `warung-go-digital-siap-pakai.zip` (diabaikan git) berisi:

- `BACA-DULU.md` — petunjuk singkat, ditulis untuk pengguna non-teknis
- `PANDUAN-DEPLOY.md` — disalin dari `DEPLOY.md`
- `Proposal_PKM-K_Warung_Go_Digital.pdf`
- `warung-go-digital/` — situs yang diunggah ke hosting

Dokumen diletakkan **di samping** folder situs, bukan di dalamnya, supaya tidak ikut
terunggah saat pengguna menyeret folder ke Netlify. Jalankan `buat-paket.py` setiap kali
berkas situs berubah.

## Deploy / hosting

- **GitHub Pages (LIVE, permanen)**: `https://alif121727.github.io/warung-go-digital-1/`
  (landing) dan `.../app/` (Panel Mitra). Repo: `alif121727/warung-go-digital-1`,
  cabang `main`. Terbit lewat `.github/workflows/deploy-pages.yml`.
- **Pratinjau sesi (sementara)**: `bash jalankan.sh` → server statis di port 12001,
  publik lewat `https://work-2-mfkngpvvghxksiwd.prod-runtime.all-hands.dev/warung-go-digital/`.
  Mati saat sesi berakhir.
- **Situs Netlify lama SUDAH MATI**: `https://glistening-cannoli-c65d29.netlify.app/`
  balas HTTP 404. Drop anonim Netlify kedaluwarsa.
- Panduan hosting lengkap (GitHub Pages, Netlify, Vercel, domain sendiri): `DEPLOY.md`.

### Pelajaran penting soal GitHub Pages

Tiga jebakan ini pernah membuat deploy gagal berulang kali — jangan terulang:

1. **Pages harus dinyalakan sekali** lewat Settings → Pages → Source: **GitHub Actions**.
   Tanpa itu, workflow gagal di `configure-pages` ("Get Pages site failed").
2. **Opsi `enablement: true` BUKAN solusinya.** Opsi itu menuntut token selain
   `GITHUB_TOKEN` (PAT atau GitHub App dengan `pages:write`). Dengan `GITHUB_TOKEN`
   biasa ia justru gagal: "Resource not accessible by integration". Jadi jangan dipakai;
   minta pengguna menyalakan Pages dari halaman Settings.
3. **`upload-pages-artifact@v3+` melewati berkas berawalan titik secara bawaan**,
   sehingga `touch _site/.nojekyll` sia-sia. Wajib `include-hidden-files: true`.

Versi aksi yang dipakai (semua Node 24; v-Node20 sudah usang dan memunculkan
peringatan deprecation): `checkout@v7`, `configure-pages@v6`,
`upload-pages-artifact@v5`, `deploy-pages@v5`.

### PWA (agar bisa dipasang di HP)

Situs memenuhi syarat PWA, jadi bisa dipasang ke layar utama HP dan dibuka offline:

- `manifest.webmanifest` — `start_url: "./app/"`, `display: "standalone"`,
  ikon 192/512 + maskable.
- `sw.js` — strategi: **network-first untuk navigasi** (halaman selalu terbaru,
  cache hanya saat offline), **stale-while-revalidate untuk aset**. Naikkan
  `VERSI` bila berkas situs berubah besar-besaran.
- `pasang.js` — daftarkan service worker + tampilkan bilah "Pasang di layar utama"
  (prompt bawaan di Android; petunjuk manual untuk iOS/Safari).
- `ikon/` — dibuat oleh `buat-ikon.py`, menyalin hasil `buat-logo.py`
  (butuh `pillow`; jalankan `buat-logo.py` lebih dulu).

Tiga jebakan yang pernah membuat PWA gagal — jangan terulang:

1. **`document.currentScript` bernilai `null` di dalam callback `window.load`.**
   Hitung akar situs di luar callback, saat skrip masih dieksekusi.
2. **Akar situs = direktori `pasang.js`, bukan `../`.** `pasang.js` sebaris dengan
   `sw.js`, jadi pakai `new URL('.', document.currentScript.src)`. Memakai `../`
   akan naik satu tingkat terlalu jauh (ke akar domain) dan SW balas 404.
3. **`caches.match` harus `{ ignoreSearch: true }` untuk navigasi.** Halaman menu
   dipanggil dengan `?w=wr-001`; tanpa opsi itu, saat offline URL tidak cocok dan
   permintaan jatuh ke halaman cadangan yang salah.

Pemasangan hanya bekerja lewat HTTPS (atau localhost). Panduan pengguna untuk
Android & iPhone ada di `DEPLOY.md` → "Cara memasang situs sebagai aplikasi di HP".

Catatan izin: aplikasi OpenHands harus dipasang di akun (izinya: contents, actions,
issues, pull_requests, workflows, statuses, repository_hooks — **tidak ada `pages`**).
Setelah terpasang, push jalan; sebelum itu `git push` balas 403. Token kredensial git
(`$OH_GIT_CREDENTIAL_ACCESS_TOKEN_GITHUB`) berumur pendek (~12 jam) dan bisa kedaluwarsa
di tengah sesi panjang.

Catatan lain: `playwright`, `pillow`, `numpy` sering hilang antar sesi — pasang ulang
dengan `pip install playwright pillow numpy` sebelum menjalankan uji.

## Dua aplikasi: Pemilik & Pengelola

Situs ini punya **tiga** aplikasi:

| Folder | Untuk | Isi |
|---|---|---|
| `app/` | Panel Mitra lama | Menu QR, katalog, rating, promosi, foto, laporan (data contoh) |
| `pemilik/` | Pemilik warung | Catat penjualan/pendapatan/lokasi harian, kirim laporan |
| `admin/` | Pengelola (Anda) | Rekap penjualan/pendapatan/lokasi semua mitra |

Berkas bersama ada di `bersama/`: `inti.js` (DOM, format, komponen), `data.js`
(penyimpanan + perhitungan laporan), `gaya.css` (sistem desain mobile-first).

**Dasbor Pengelola** (tab Ringkasan di `admin/`) memakai lapisan `.dasbor`:
kartu kaca gelap, aksen hijau/amber, empat kartu analitik, grafik area SVG
(`Inti.grafikArea`), donat kontribusi omzet, mini-stat, peringkat warung, dan
feed aktivitas. Semua warna memakai token merek; jangan menggantinya dengan
tema putih seperti video acuan. Di layar <=900 px panel ditumpuk, <=720 px
kartu menjadi 2 kolom, dan <=360 px 1 kolom. Avatar `Inti.warnaDari` sengaja
dibuat 30% gelap agar huruf putih lolos kontras. Dijaga
`uji/uji-dasbor.py` (53 uji).

Aplikasi Pemilik kini punya tab **Dasbor** (tab pertama, 8 tab total): omzet/laba
hari ini, tren 7/14/30 hari, donat pengeluaran, menu terlaris, target omzet
bulanan (`warung.targetBulanan`, hanya pengingat, tidak mengubah laporan),
catatan terbaru, saran berbasis aturan, dan kartu status sistem (penyimpanan,
sinkron, cadangan, versi data). Tombol **Cadangkan** di kartu sistem mengunduh
cadangan JSON tanpa berpindah tab. Jangan menghapus tab Catat; kasir dan
formulir manual tetap di sana.

**Tampilan web desktop (>=1080 px) meniru panel admin acuan:** sidebar kiri
gelap, bilah atas dengan pencarian cepat, kanvas biru-hijau, dan kartu kaca
terang. HP dan APK tetap memakai tema gelap + tabbar bawah. Sidebar memakai
`data-side-tab`, **bukan** `data-tab`, agar tidak bentrok dengan tabbar dan uji
lama. Pencarian cepat ada di `Inti.cariCepat(TAB, pindah)`; hasilnya hanya
berpindah tab, bukan pencarian isi data. Jangan menampilkan sidebar di layar
sempit atau menghapus tabbar bawah.

### Kategori pengeluaran

- `catatan.kategoriPengeluaran` berisi salah satu dari
  `Data.KATEGORI_PENGELUARAN` (`Belanja bahan`, `Operasional`, `Gaji`,
  `Sewa`, `Lainnya`). Catatan lama tanpa kategori dihitung `Lainnya`.
- Formulir Catat menyimpan kategori dari `#kategoriPengeluaran`; kasir
  mempertahankan kategori yang sudah ada di catatan hari itu. Jangan
  menghapus kategori saat kasir menyimpan.
- `Data.pengeluaranPerKategori(daftar, periode)` menjumlahkan pengeluaran
  per kategori, mengabaikan nol, dan mengurutkan terbesar. Kartu
  **Pengeluaran bulan ini** di Riwayat memakai fungsi ini; jangan menghitung
  ulang dengan cara lain.
- Uji: `python3 uji/uji-kategori.py` (19 uji).

### Kasir cepat (POS) di tab Catat

- Kartu **Kasir cepat** ada di atas formulir manual tab Catat. Tidak menambah
  tab: tabbar tetap 7. Produk diambil dari `warung.menu[]`.
- Keranjang disimpan di `state.keranjang` (`{menuId,nama,harga,jumlah}`),
  diskon di `state.kasirDiskon`, uang diterima di `state.kasirBayar`, metode
  di `state.kasirMetode` (Tunai/QRIS/Transfer/E-wallet).
- Menyimpan penjualan **bukan** model transaksi kedua: ia menambah
  `catatan.item` (digabung per `menuId`/nama), `catatan.omzet`,
  `catatan.jumlahTransaksi`, dan menyimpan struk di `catatan.penjualan[]`.
  Stok berkurang lewat `simpanCatatan()` → `terapkanStok()`. Jangan mengurangi
  stok lagi di handler kasir.
- Stok terlacak membatasi jumlah: tombol produk mati saat stok 0, tombol `+`
  mati saat jumlah mencapai stok, dan simpan memeriksa ulang stok.
- Tunai wajib `bayar >= total`; kembalian = bayar − total. Metode non-tunai
  tidak meminta uang diterima. Diskon dibatasi subtotal.
- Struk tampil di modal setelah simpan; tombol **Cetak** membuka jendela
  cetak kecil. Jangan memakai `window.print()` pada halaman aplikasi.
- Formulir manual tetap ada untuk koreksi/omzet tanpa rincian. Jangan
  menghapusnya; uji lama bergantung pada `#omzet`, `#pengeluaran`, `#trx`,
  `#tambahItem`, dan `#simpan`.
- Uji: `python3 uji/uji-pos.py` (30 uji).

### Stok, inventaris & ringkasan usaha

- `Data.buatPenyimpanan` kini memakai **skema versi 3**. `meta.versi` disimpan
  setelah migrasi; jangan kembalikan `load()` yang langsung `return` tanpa
  `simpanSegera()`. Migrasi hanya menambah koleksi (`stokLog`, `utang`), tidak menghapus.
- Data JSON yang rusak **disalin** ke `<kunci>-rusak-<waktu>` sebelum aplikasi
  mulai kosong. Jangan menimpa data korup tanpa salinan.
- Sebelum impor/hapus, data lama disalin ke `<kunci>-cadangan`; tombol
  **Cadangan terakhir** di tab Warung memulihkannya. `ganti()` dan
  `hapusSemua()` yang memanggil pencadangan.
- `localStorage` penuh memancarkan `wgd-penyimpanan-gagal`; aplikasi Pemilik
  menampilkan pesan. Jangan menelan `QuotaExceededError` diam-diam.
- Stok ada di item `warung.menu[]`: `stok` (`null` = belum dilacak),
  `stokMin`, `hargaBeli`, `satuan`. `stokLog` menyimpan pergerakan
  `masuk`/`keluar`/`opname` (maks 500).
- Penjualan mengurangi stok lewat `terapkanStok(lama, baru, tgl)`:
  selisih jumlah terjual dihitung per `menuId` (cadangan: nama yang
  di-trim/lowercase). `simpanCatatan` dan `hapusCatatan` sama-sama memanggilnya
  agar edit/hapus tidak membuat stok melenceng. Jangan menambah pengurangan
  stok kedua di handler tombol.
- Item penjualan menyimpan `menuId` bila dipilih dari menu; pemilih barang
  mengisi nama & harga otomatis. Barang ketik manual tetap dicocokkan lewat nama.
- `wawasan()` di `pemilik/app.js` adalah ringkasan **berbasis aturan**:
  laba/pendapatan/pengeluaran bulan berjalan, stok menipis, produk terlaris,
  rasio pengeluaran. Jangan menambahkan model bahasa berbayar atau klaim
  ramalan; label kartu harus tetap "dari catatan".
- **Utang & piutang** ada di `db.utang[]`: `{ id, jenis: 'utang'|'piutang',
  nama, jumlah, jatuhTempo, ket, lunas, dibuat, tglLunas }`. Ini pengingat,
  bukan pembukuan otomatis: jangan mengurangi laba sampai pemilik mencatat
  pembayaran sendiri. Kartu ada di tab Riwayat; jatuh tempo lewat ditandai
  dan masuk ke `wawasan()`.
- Uji: `python3 uji/uji-stok.py` (37 uji) mencakup migrasi, data korup,
  stok masuk, penjualan, edit, hapus, ringkasan, utang/piutang, dan pemulihan
  cadangan.

### Cara data mengalir (Cara 2 — tanpa server)

Tidak ada backend. Penyimpanan memakai `localStorage` dengan kunci terpisah
(`wgd-pemilik-v1`, `wgd-admin-v1`), sehingga data pemilik dan pengelola tidak
pernah tercampur.

```
Pemilik catat harian  ->  tab Kirim  ->  berkas JSON  ->  WhatsApp  ->  Pengelola impor
```

Berkas laporan ditandai `{ wgd: 1, jenis: 'laporan-harian' }`. `Data.bacaLaporan()`
memvalidasi isinya; `Data.gabungCatatan()` menggabungkan impor berulang tanpa
menggandakan tanggal yang sama.

**Dua cara kirim di aplikasi pemilik** (penting untuk APK):
- **Lewat berkas** — unduh JSON lalu lampirkan di WhatsApp. Paling rapi, tapi
  `a.download` sering tidak jalan di dalam WebView Android.
- **Lewat pesan** — ringkasan + rincian disalin ke papan klip, ditempel di obrolan.
  Ini jalur yang andal di dalam APK.

### Batas peran (disengaja)

Pemilik **tidak bisa** melihat data pengelola — panel pengelola ada di folder
berbeda dengan kunci penyimpanan berbeda, dan tidak ada tautan dari aplikasi
pemilik ke panel pengelola. Pengelola melihat semua data pemilik (hasil impor).

Batas ini juga dijaga di server sinkron: pemilik hanya memegang kunci **tulis**,
sehingga tidak punya cara membaca data mitra lain. Uji `uji/uji-sinkron.py`
memeriksa hal ini secara khusus.

### Ekspor CSV di panel Pengelola

Tab **Mitra** punya tombol **CSV rekap** (`#eksporRekap` di `admin/app.js`).
Isinya **satu baris per mitra** — bukan per catatan — terurut dari pendapatan
terbesar, dengan 13 kolom: kode, nama, pemilik, jenis, lokasi, WhatsApp, hari
tercatat, total pendapatan/pengeluaran/laba, total transaksi, status kirim hari
ini, dan tanggal kirim terakhir.

- Ekspor **selalu memuat semua mitra**. Pencarian di layar hanya menyaring
  tampilan; ia tidak boleh memotong isi berkas. Ini disengaja: rekap dipakai
  untuk laporan ke pihak luar.
- Sel dibungkus kutip ganda bila memuat koma, tanda kutip, atau baris baru
  (`selCsv`). Nama warung seperti `Warung "Bu Tini", Cabang 2` harus tetap utuh
  saat dibuka di Excel/Google Sheets.
- Berkas diberi **BOM** (`\ufeff`) dan baris `\r\n` agar Excel membaca huruf
  beraksen dengan benar. CSV per mitra (tombol di jendela detail) memakai
  pembungkusan dan BOM yang sama.
- Dijaga `uji/uji-rekap-csv.py` (26 uji).

### Cara data mengalir (Cara 1 — sinkron otomatis, opsional)

Bila pengelola ingin data masuk sendiri, jalankan `sinkron/server.mjs` (Node,
tanpa dependensi). Pemilik membuka tab **Sinkron**, mengisi alamat server +
**kunci tulis**; catatan terkirim sendiri 4 detik setelah perubahan. Pengelola
mengisi alamat + **kunci baca**; laporan ditarik tiap 30 detik.

- Kunci dipisah: `KUNCI_TULIS` (untuk pemilik) dan `KUNCI_BACA` (untuk pengelola).
  `KUNCI` tunggal masih didukung dan dipakai untuk keduanya.
- Upsert per tanggal: mengirim ulang tanggal yang sama menimpa, tidak menggandakan.
- Data di `sinkron/data/laporan.json` (di-`.gitignore`). Aplikasi tetap bekerja
  penuh tanpa server — sinkron murni tambahan.
- Klien ada di `bersama/sinkron.js`; `Sinkron.aturPeran('pemilik'|'pengelola')`
  menentukan kunci mana yang dipakai.

### Gerbang masuk (Pemilik & Pengelola)

Sejak fitur ini ditambahkan, `pemilik/` dan `admin/` **tidak langsung terbuka**.
`Masuk.pasang({ peran, setelahMasuk })` memasang gerbang lebih dulu; fungsi
`mulai()` tiap aplikasi hanya memanggil gerbang, dan isi aplikasi dipindah ke
`jalan()` yang baru dijalankan setelah masuk berhasil.

- Berkas: `bersama/masuk.js`, `bersama/masuk.css`.
- Cara masuk **utama** adalah **nama pengguna + kata sandi**, dan cara itu
  selalu tersedia. Google hanyalah **bonus** yang muncul bila
  `WGD_GOOGLE_CLIENT_ID` diisi. Urutan ini disengaja: di dalam APK (WebView
  Android) Google menolak menampilkan layar masuknya (`disallowed_useragent`),
  sehingga gerbang yang **bergantung** pada Google membuat aplikasi tidak bisa
  dibuka sama sekali. Jangan pernah mengembalikan Google ke posisi pertama.
- Pemilik yang belum punya akun bisa membuatnya sendiri di gerbang
  ("Buat akun"). Kata sandi tidak pernah disimpan apa adanya: PBKDF2-SHA256,
  **310.000 putaran**, garam acak 16 bita per akun. Perbandingan sidik memakai
  waktu tetap. Akun lama 150.000 putaran dinaikkan otomatis saat login
  berhasil (lihat `sandiIterasi`); jangan hapus migrasi itu.
- **Sesi "Tetap masuk" 30 hari.** Kotak centang di layar masuk (bawaannya
  tercentang) menyimpan sesi 30 hari; bila dilepas, sesi hanya 12 jam. Yang
  disimpan hanya `{peran, akunId, username, versi, ingat, sejak, kedaluwarsa}`
  — **kata sandi tetap tidak pernah disimpan**. Nama pengguna terakhir diisi otomatis dari
  `wgd-<peran>-terakhir-masuk-v1`; kolom kata sandi selalu kosong. Jangan
  mengubah ini menjadi menyimpan kata sandi: nilai itu tidak boleh ada di
  `localStorage` sama sekali.
- **Percobaan masuk dibatasi.** Lima kegagalan menahan percobaan 30 detik;
  sepuluh kegagalan menahan 5 menit. Ini pembatas lokal, bukan rate limit
  server. Pesan kegagalan tetap generik agar tidak membocorkan apakah akun ada.
- **Kredensial bebas.** Nama pengguna 1–40 karakter (huruf besar/kecil,
  angka, spasi, tanda baca; disimpan huruf kecil), kata sandi 1–128 karakter.
  Tidak ada aturan campur huruf/angka lagi; PBKDF2 tetap dipakai. Akun pertama
  bisa dibuat langsung dari layar masuk ("Buat akun & masuk"), tanpa layar
  konfirmasi terpisah. Setelah akun terakhir dihapus, penanda
  `wgd-<peran>-pernah-akun-v1` mencegah login diam-diam membuat ulang akun
  yang sengaja dihapus — jangan hapus penanda itu.
- **Akun bersifat lokal per origin.** `wgd-akun-v1` ada di `localStorage`,
  bukan di server. Akun yang dibuat di APK (`https://localhost`) tidak muncul
  di situs web (`https://alif121727.github.io`), dan sebaliknya; ganti browser,
  hapus data situs, atau pasang ulang aplikasi juga menghilangkannya. Layar
  masuk menyatakan hal ini. Sinkron akun lintas perangkat butuh backend akun
  (Supabase/Firebase) dan belum ada.
- **Daftar akun dibagi dua aplikasi** lewat satu kunci `wgd-akun-v1`. Ini
  disengaja: pengelola harus bisa **membuat dan menghapus akun pemilik**, dan
  itu mustahil bila keduanya memakai daftar terpisah. Yang dibagi hanya nama
  pengguna dan sidik kata sandi. **Data usaha tetap terpisah** —
  `wgd-pemilik-v1` vs `wgd-admin-v1`, sesi `wgd-pemilik-sesi-v1` vs
  `wgd-admin-sesi-v1`. Karena itu aturan "aplikasi Pemilik hanya menyentuh
  kunci `wgd-pemilik*`" kini punya **satu pengecualian**: `wgd-akun-v1`
  (dijaga `uji/uji-dua-aplikasi.py`).
  Sebelum 1.4.1 akun justru disimpan terpisah per peran
  (`wgd-pemilik-akun-v1`, `wgd-admin-akun-v1`). **Jangan hapus migrasinya** di
  awal `bersama/masuk.js`: tanpa itu akun yang dibuat sebelum pembaruan jadi
  yatim — pemiliknya tidak bisa masuk lagi dan gerbang menawarkan "Buat akun"
  seolah belum pernah ada akun. Migrasi memindahkan akun lama ke `wgd-akun-v1`
  lalu **baru** membuang kunci lama setelah dipastikan tersimpan (kalau tidak,
  akun yang dihapus pengelola akan muncul lagi). Dijaga `uji/uji-masuk.py`
  (uji "akun lama").
- **Tidak ada akun bawaan berkata-sandi tetap.** Dulu aplikasi pengelola
  membuat sendiri akun `admin` / `admin123` dan gerbang mengumumkannya di layar
  masuk. Itu dihapus: kata sandi tetap yang tertulis di kode publik sama saja
  dengan tidak terkunci — siapa pun yang membuka `bersama/masuk.js` bisa
  membacanya, dan mengumumkannya di layar masuk menghapus privasi bagi semua
  pengguna. Sekarang, bila sebuah peran belum punya akun, gerbang menawarkan
  **"Buat akun"** dan pemiliknya memilih sendiri nama pengguna & kata sandinya
  (berlaku untuk Pemilik maupun Pengelola). **Jangan kembalikan akun bawaan,
  dan jangan pernah menampilkan kredensial di layar masuk** — termasuk di
  placeholder, teks bantuan, atau layar "Lupa kata sandi". Penanda `harusGanti`
  masih dikenali supaya akun lama di perangkat yang pernah memakai akun bawaan
  tetap diperingatkan di panel "Akun saya". Dijaga `uji/uji-masuk.py`
  (uji 8: gerbang tidak membocorkan kata sandi; tidak ada akun dibuat
  diam-diam).
- **Kelola akun** ada di panel "Akun saya" milik pengelola: membuat akun
  (pemilik atau pengelola) dan menghapusnya. **Akun pengelola terakhir tidak
  boleh dihapus** supaya tidak ada yang mengunci dirinya sendiri dari panel.
  Akun yang dihapus langsung kehilangan sesinya (diperiksa saat `Masuk.pasang`
  dijalankan). Setiap pengguna bisa mengganti kata sandinya sendiri (wajib
  membuktikan kata sandi lama).
- `WGD_GOOGLE_CLIENT_ID` diisi lewat `<meta name="google-client-id">` di
  `pemilik/index.html` dan `admin/index.html`. Pembacanya ada di awal
  `bersama/masuk.js` (menyalin meta itu ke `window.WGD_GOOGLE_CLIENT_ID`;
  nilai yang sudah diisi lebih dulu di `window` tidak ditimpa). Dijaga
  `uji/uji-client-id.py`. **Jangan pernah mempercayai JWT Google yang hanya
  di-decode di peramban.** `verifikasiGoogle()` memeriksa token ke
  `oauth2.googleapis.com/tokeninfo` (tanda tangan, `aud`, `iss`, `exp`,
  `email_verified`). Google juga **tidak boleh** jatuh ke akun pertama
  seperan; hanya akun yang sudah tertaut `google.sub`/`google.email` yang
  boleh masuk. Tanpa verifikasi itu, siapa pun bisa memanggil callback dengan
  token buatan. Nilai Client ID-nya **hanya bisa dibuat oleh pemilik
  akun Google** (Google Cloud Console → APIs & Services → Credentials →
  OAuth client ID → Web application), jadi berkas repo sengaja dibiarkan
  kosong: tempel satu baris di `content=""`. Bila kosong, tombol Google
  **tidak ditampilkan sama sekali** (dulu ada "mode contoh"; kini tidak ada,
  karena nama pengguna + kata sandi sudah cukup).
- `crypto.subtle` hanya ada di konteks aman (https, localhost, atau WebView
  Capacitor yang memakai `https://localhost`). Bila tidak ada (mis. dibuka lewat
  `file://`), gerbang **mengatakannya terang-terangan dan menonaktifkan tombol
  Masuk**, bukan diam-diam gagal atau memakai cara yang lemah.
- Seluruh pemeriksaan berjalan di peramban. Ini penjaga pintu, bukan brankas —
  hal ini dinyatakan apa adanya di panel "Akun saya".

**Penting untuk uji:** uji yang menguji isi `pemilik/` atau `admin/` harus
melewati gerbang lebih dulu. Pakai `uji/bantu-masuk.py`:

```python
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from importlib import import_module
bantu = import_module("bantu-masuk")

pg.goto(B + "pemilik/", wait_until="load"); pg.wait_for_timeout(900)
bantu.masuk_cepat(pg, "pemilik")     # tulis akun + sesi, lalu reload (cepat)
# atau bantu.masuk(pg, "pemilik")    # tempuh alurnya seperti manusia
```

**Akun pengelola untuk uji:** tidak ada akun bawaan lagi, jadi uji menulis
akunnya sendiri. `bantu.masuk(pg, "pengelola")` dan `masuk_cepat` memakai
`bantu.AKUN_UJI` (`uji-admin` / `warungku123`) — ganti bila perlu dengan
argumen `username=` / `sandi=`.

## Kemasan APK & IPA (Capacitor)

Folder `apk/` berisi pembungkus Capacitor. Lingkungan kerja lokal **tidak** punya
Java/Android SDK; APK dibangun di GitHub Actions (`.github/workflows/bangun-apk.yml`,
runner `ubuntu-latest` sudah punya Java + Android SDK) lalu dilampirkan ke
GitHub Release sebagai tautan unduh.

- `node apk/siapkan.mjs` menyalin `pemilik/`, `admin/`, `bersama/`, `ikon/` ke
  `apk/www/`, **melepas** pendaftaran service worker (berkas sudah di perangkat),
  dan membuat halaman pembuka pemilih aplikasi.
- Capacitor dipakai, **bukan** TWA/Bubblewrap — TWA justru membuka Chrome Custom
  Tab, yang persis tidak diinginkan pemilik.
- **Android**: `assembleDebug` bila rahasia kunci belum ada; `assembleRelease` +
  `zipalign` + `apksigner` (bukan konfigurasi signingConfig Gradle, supaya pasti)
  bila `ANDROID_KEYSTORE_BASE64` tersedia. Pembuat kunci: `apk/buat-kunci.sh`.
  Rahasia: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASS`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASS`.
- **iOS**: `.github/workflows/bangun-ipa.yml` (runner `macos-latest`, gratis karena repo
  publik) membangun IPA **tanpa tanda tangan** (`CODE_SIGNING_ALLOWED=NO`), lalu
  membungkusnya jadi `.ipa`. Dipasang lewat Sideloadly/AltStore dengan Apple ID
  pengguna. Rilis IPA memakai tag terpisah `ios-v1.0.0` agar tidak menimpa rilis APK.
  Runner macOS memakai Python "externally managed" (PEP 668), sehingga
  `python3 -m pip install pillow` ditolak — pasang lewat `actions/setup-python`.
- **Versi Android**: diambil dari `apk/package.json`. Jalankan
  `python3 apk/setel-versi-android.py` **setelah** `npx cap sync android` untuk
  menulis `versionCode`/`versionName`. Rumus `versionCode = mayor×10000 + minor×100 +
  patch` (1.2.0 → 10200), karena Play menolak unggahan yang nomornya tidak naik.
- **AAB untuk Play Store**: `bundleRelease` lalu ditandatangani dengan `jarsigner`
  (AAB berbentuk arsip; `apksigner` hanya untuk APK). Hanya dibuat bila rahasia kunci
  rilis tersedia. Panduan unggah: `PANDUAN-PLAY-STORE.md`.

### Jebakan Capacitor 8 (jangan terulang)

1. **Java 21, bukan 17.** `capacitor.build.gradle` yang dibuat `cap add android`
   menetapkan `sourceCompatibility VERSION_21`; runner dengan Java 17 gagal dengan
   "invalid source release: 21". Gradle 8.14.3 + AGP 8.13.0.
2. **Folder `apk/android/` dan `apk/www/` diabaikan git** (`apk/.gitignore`). Proyek
   Android tidak di-commit; ia dibuat ulang di CI dengan `npx cap add android`. Jadi
   **jangan** mengedit berkas di dalam `apk/android/` — perubahan akan hilang. Semua
   penyesuaian native harus lewat `apk/capacitor.config.json`, `apk/siapkan-aset-android.py`,
   atau skrip lain yang dijalankan CI.
3. **`npx cap sync android` menimpa `capacitor.build.gradle`** (daftar plugin +
   `capacitor.plugins.json`). Tambah plugin = `npm install` lalu sync; jangan
   mengedit berkas hasil generate.
4. **Unduhan `blob:`/`a.download` tidak berjalan di WebView Android.** Karena itu
   `bersama/native.js` mengganti `Inti.unduh` menjadi Filesystem `writeFile` +
   Share saat berjalan di dalam aplikasi. Di peramban, berkas ini tidak melakukan
   apa pun (no-op) — perilaku situs tidak berubah.
5. **Tombol kembali perangkat** ditangani plugin `@capacitor/app` (`backButton`).
   Urutannya: tutup dialog → pindah ke tab pertama → keluar. Logika ini juga di
   `bersama/native.js`.
6. **Uji tanpa perangkat Android**: `uji/uji-native.py` menirukan jembatan Capacitor
   (`window.Capacitor` + `Plugins`) lewat `add_init_script`, lalu memeriksa penulisan
   berkas, menu bagikan, dan urutan tombol kembali. Jalan di Chromium biasa.
7. **Ikon bulat & splash jangan menempelkan gambar persegi penuh** ke latar warna —
   tepinya terlihat sebagai garis. `apk/siapkan-aset-android.py` menempelkan hanya
   huruf W (latar transparan) ke lingkaran/kotak warna merek.
8. **Kunci debug APK harus tetap antar-build.** Tanpa rahasia rilis, Gradle
   membuat `~/.android/debug.keystore` baru di tiap runner. Tanda tangan yang
   berubah membuat Android menolak pembaruan; pengguna harus menghapus aplikasi,
   dan `localStorage` (termasuk `wgd-akun-v1`) ikut hilang — gejalanya "akun
   hilang, harus buat akun lagi" setiap memasang APK baru. Alur kerja sekarang
   menyimpan kunci itu lewat `actions/cache` (`android-debug-keystore-v1`) saat
   rahasia rilis kosong. Ini hanya jaring pengaman: untuk rilis nyata isi empat
   rahasia `ANDROID_*` dari `apk/buat-kunci.sh` agar tanda tangan stabil dan
   APK bisa diperbarui tanpa menghapus data. Pergantian tanda tangan **sekali**
   tetap menuntut satu kali hapus-pasang; setelah itu pembaruan aman.

### Jebakan Capacitor 8 di iOS (jangan terulang)

Capacitor 8 memasang plugin lewat **Swift Package Manager**, bukan CocoaPods.
Akibatnya `npx cap add ios` hanya menghasilkan `App.xcodeproj` — **tidak ada
`App.xcworkspace`** — sehingga `xcodebuild -workspace App.xcworkspace` gagal dengan
"App.xcworkspace does not exist". Alur kerja memilih otomatis: pakai workspace bila
ada, selain itu `-project App.xcodeproj`.

Dua hal lain yang wajib diperhatikan saat membangun IPA di Xcode 26:

1. **Jangan menimpa `CONFIGURATION_BUILD_DIR`.** Menimpanya membuat Xcode menaruh
   hasil tiap paket SPM di folder terpisah, sehingga `FilesystemPlugin` gagal
   menemukan `IONFilesystemLib` ("no such module 'IONFilesystemLib'"). Pakai lokasi
   bawaan Xcode, lalu ambil berkas `.app` dari
   `build/Build/Products/Release-iphoneos` untuk dibungkus jadi IPA.
2. **`SWIFT_ENABLE_EXPLICIT_MODULES=NO`.** Pada Xcode 26 "explicit module build"
   kadang gagal menemukan modul dari paket SPM tidak langsung (mis.
   `ion-ios-filesystem` yang dipakai plugin filesystem) dengan pesan
   "unable to resolve module dependency". Mematikannya membuat pencarian modul
   kembali memakai jalur `-I` biasa.

- Token GitHub yang tersedia **tidak punya izin menulis Secrets** (403), jadi kunci
  tanda tangan dan sertifikat iOS harus diisi pengguna lewat UI GitHub.

### Izin lokasi (Android & iOS)

Aplikasi Pemilik memakai `navigator.geolocation` untuk tombol "Ambil titik
lokasi". Jembatan Capacitor hanya meneruskan permintaan itu bila izinnya
**dideklarasikan di berkas asli aplikasi** — kalau tidak, jembatan membalas
"ditolak" dan tombolnya diam saja tanpa pesan apa pun.

Karena `apk/android/` dan `apk/ios/` diabaikan git (hasil generate), penyesuaian
harus lewat skrip yang dijalankan alur kerja setelah `npx cap add`:

- `apk/siapkan-manifest-android.py` — menambah `ACCESS_COARSE_LOCATION` ke
  `AndroidManifest.xml`.
- `apk/siapkan-izin-ios.py` — menambah `NSLocationWhenInUseUsageDescription` ke
  `Info.plist`. Tanpa kunci ini iOS langsung menutup aplikasi saat lokasi diminta.

### Tautan ke folder tidak berfungsi di dalam aplikasi (APK/IPA)

Halaman pembuka `apk/www/index.html` menampilkan dua tombol. Bila tautannya
`href="pemilik/"` (berakhir garis miring), tombolnya **tampak mati**: layar tidak
berubah dan tidak ada pesan galat.

Sebabnya, di dalam aplikasi Capacitor tidak melayani direktori. Kedua platform
memakai aturan yang sama:

- Android `WebViewLocalServer.handleLocalRequest`: bila segmen terakhir URL tidak
  mengandung titik, yang dikirim adalah `<akar>/index.html`.
- iOS `CapacitorRouter.route`: bila `pathExtension` kosong, hasilnya
  `basePath + "/index.html"`.

Jadi `pemilik/` mengembalikan `index.html` akar — halaman pembuka itu sendiri.
Perbaikannya: tautan harus menunjuk berkas, mis. `pemilik/index.html`.

`apk/siapkan.mjs` kini punya penjaga yang menghentikan build (exit 1) bila ada
`href`/`src` internal berakhir garis miring, dan `uji/uji-pembuka-apk.py`
menjalankan server yang meniru aturan Capacitor itu lalu benar-benar mengklik
kedua tombol. Catatan: tautan ke folder tetap **sah** di GitHub Pages, karena
server statis biasa melayani `index.html` di dalam folder — jadi masalah ini
hanya muncul di dalam aplikasi.

### Bahan Google Play Store

`buat-aset-playstore.py` menghasilkan `playstore/` (ikon 512, feature graphic
1024×500, dan tangkapan layar 1080×1920) dengan menyuntikkan data contoh ke
`localStorage` lalu memotret lewat Playwright pada viewport 480×853 dengan
`device_scale_factor` 2.25. Tangkapan Play Store wajib **tepat 1080×1920**
(rasio 9:16), jadi hasilnya dinormalkan ke ukuran itu. Teks listing, jawaban
Data safety, dan catatan rilis ada di `playstore/teks-listing.md`.

## Yang belum dikerjakan (butuh keputusan pemilik)

- **Menu publik sudah bisa dibuka pelanggan**, dengan satu langkah manual: pemilik
  menekan **Terbitkan menu** lalu mengunggah `menu-<id>.json` ke folder `menu/`
  (lihat `PANDUAN-MENU-PUBLIK.md`). Otomatis sepenuhnya butuh hosting/token tulis
  ke repositori — belum dipasang karena agen tidak memegang rahasia itu.

- **Cara 1 (sinkron) sudah ada tetapi belum dipakai.** `sinkron/server.mjs` dan tab
  Sinkron siap; pengelola masih perlu menjalankan servernya dan membagi kunci.
  Bila nanti ingin hosting permanen, pindah ke Supabase/Firebase — jangan buang
  struktur `Data`, cukup ganti lapisan penyimpanannya.

- **Penandatanganan APK & IPA menunggu rahasia dari pengguna.** Kode dan alur sudah
  siap; yang kurang hanya 4 rahasia Android (atau akun Apple Developer untuk IPA
  bertanda tangan). Agen tidak bisa menulis Secrets karena tokennya 403.

- **Unggahan ke Google Play butuh akun pengembang milik pengguna.** Semua bahan
  teknis sudah siap (`playstore/`, `PANDUAN-PLAY-STORE.md`, AAB). Yang tersisa:
  membuat akun Play Console (±25 USD, sekali bayar), menerima perjanjian Google,
  mengisi email kontak pengembang, lalu mengunggah AAB dan menekan "Start rollout".
  Ini hanya bisa dilakukan pemilik akun — agen tidak punya akses ke pembayaran atau
  akun Google.

## Video promosi & audit kualitas (2026-12-09)

Video promosi dibuat dari **studio HTML** (`media/promotional-video/studio.html`)
yang dirender bingkai demi bingkai lewat Chromium, lalu disusun ffmpeg.
Tangkapan aplikasi asli ada di `media/promotional-video/shots/` — jangan
menggambar ulang UI secara manual.

```bash
python3 scripts/video/build-video.py            # utama + 16:9 + 9:16
python3 scripts/video/build-video.py --mode main
python3 scripts/video/build-video.py --reuse    # bingkai lama, campur audio & encode saja
```

Aturan yang mudah dilanggar:

- **Audio dinormalisasi ke −14 LUFS** di `normalkan_audio()`. `ebur128`
  mencetak nilai berjalan tiap 0,1 dtk; ambil kemunculan **terakhir**
  (`re.findall(...)[-1]`), bukan yang pertama — yang pertama masih −70 LUFS
  dan membuat seluruh video tetap keras.
- **Jangan menaikkan gain tanh** untuk mengejar loudness; normalisasi linier
  sesudahnya sudah cukup dan menjaga dinamika.
- Mockup desktop 16:9 memakai **1080×675** (bukan 1280×596) agar dasbor tidak
  terpotong. Varian 9:16 memakai tinggi layar 580.
- `frames/` dan `audio/mix-*.wav` diabaikan git (ratusan MB); `shots/`,
  narasi, MP4, dan dokumen tetap di-commit.
- Video utama: 85,97 dtk, 1920×1080, 30 fps, ±13 MB. Potongan: 17,93 dtk,
  16:9 dan 9:16, ±3,7 MB.
- Subtitle, naskah, storyboard, kredit musik, dan catatan produksi ada di
  `media/promotional-video/`.

Audit web: `python3 scripts/quality-check/audit-web.py` (6 halaman × 7 lebar;
galat konsol, alt, label, target sentuh, overflow, LCP, tautan rusak). Hasil
JSON di `reports/audit-web.json`.

Uji satuan rumus uang: `python3 uji/uji-hitung.py` (51 uji).
`uji/uji-logo.py` sekarang menghitung akar repo dari `__file__`, jadi tidak
lagi bergantung pada `/workspace/repo`.

Dokumen: `docs/audit/`, `docs/design/`, `docs/testing/`, `docs/release/`,
`reports/FINAL_REPORT.md`.

## Sesi 4 — operasional lanjutan (2026-12-10)

Skema localStorage kini **versi 4**: `catatan, stokLog, utang, pemasok,
pembelian, pelanggan, audit` (migrasi v3→v4 disimpan). Jangan menurunkan versi
atau membuang migrasi tanpa memperbarui `uji/uji-stok.py` dan
`uji/uji-pemasok.py`.

- **Pemasok & pembelian**: kartu di tab Menu; pembelian menambah stok dan
  `stokLog`, tetapi **tidak** otomatis menjadi pengeluaran harian (hindari
  hitung ganda). Saran restock dari `stok` vs `stokMin`.
- **Pelanggan & poin**: kartu di tab Warung; kasir punya pilihan pelanggan.
  Poin = `floor(total / 10.000)` dari penjualan kasir, bukan hitungan lama.
- **Audit lokal**: `audit[]` di data pemilik dan admin, maksimal 200 entri.
  Pelaku dari `Masuk.sesiAktif(peran)`. Bukan audit server; jangan diklaim
  tahan manipulasi.
- **Multi-tenant API v1** di `sinkron/server.mjs`: `KUNCI_ADMIN` membuat tenant
  (`POST /api/v1/tenant`), data di `tenant-<id>.json`, kunci tulis/baca per
  tenant. Kunci disimpan sebagai hash scrypt; registry lama dimigrasikan saat
  dimuat. Jalur tenant juga mencakup `menu-publik`, `menu`, `pesanan`, dan
  `pesanan-ubah`; menu/berkas pesanan disimpan per tenant. Jalur lama `/api/laporan` tetap. `Sinkron` punya isian `tenant`.
  Uji isolasi: `uji/uji-multitenant.py`.
- **Developer Center** di `warung-go-digital/dev/` (noindex). Ekspor
  diagnostik hanya hitungan, tanpa nama/WA pelanggan atau kunci. Uji
  `uji/uji-dev.py`.
- Uji baru: `uji-pemasok` 25, `uji-audit` 13, `uji-audit-admin` 11,
  `uji-pelanggan` 17, `uji-dev` 14, `uji-multitenant` 42, `uji-tenant-klien` 12, `uji-tenant-admin` 16, `uji-paket` 25.
- **Tenant SaaS**: tab **Tenant** di `admin/` memuat daftar, membuat tenant,
  menyalin kunci sekali, dan menghapus tenant. `DELETE /api/v1/tenant/:id`
  khusus admin; kunci admin hanya di `sessionStorage`.
- **Produksi**: `sinkron/Dockerfile` + `docker-compose.yml` + `Caddyfile`;
  data di volume `wgd_data`, HTTPS oleh Caddy, `/health` untuk healthcheck.
  `TRUST_PROXY=1` hanya di belakang Caddy. Panduan:
  `sinkron/PANDUAN-PRODUKSI.md`. Cadangan: `sinkron/backup.sh`.
- **Multi-outlet** sudah ada di aplikasi Pemilik (lihat bagian di bawah).
  Yang belum: deployment ke host/domain nyata dan backend Supabase/Firebase.
  Jalur tenant v1 sudah mencakup menu dan pesanan per outlet.


### Laporan mingguan, panduan awal, dan kuitansi

- **Laporan mingguan** ada di tab Riwayat. Helper di `bersama/data.js`:
  `awalMinggu(tgl)`, `akhirMinggu(tgl)`, `ringkasRentang(daftar, a, b)`, dan
  `mingguTerakhir(daftar, n)`. Minggu dihitung **Senin–Minggu** dan `tgl` tetap
  string `YYYY-MM-DD` waktu lokal. Jangan menghitung ulang rentang di tempat
  lain. Daftar **selalu dimulai dari minggu berjalan** (bukan dari catatan
  terbaru), supaya pemilik yang lama tidak mencatat tetap melihat minggu ini;
  catatan bertanggal lebih baru tetap dipakai bila ada. `hariTercatat` dihitung
  dari **tanggal unik**, bukan jumlah catatan.
- **Panduan awal** (`htmlPanduan()` di `pemilik/app.js`) punya empat langkah:
  data warung, menu, catatan pertama, laporan terkirim. Kemajuannya dihitung
  dari **data** (bukan dari klik): `warung().nama`, `warung().menu.length`,
  `catatan().length`, `db().meta.terkirim`. Kartu tampil di tab Warung dan
  Catat selama belum selesai; tombol "Sembunyikan" menyimpan
  `wgd-pemilik-panduan-v1 = { sembunyi: true }`, dan "Tampilkan panduan" di tab
  Warung mengembalikannya. Bila keempat langkah selesai, kartu hilang sendiri
  (termasuk tombol tampilkan).
- **Satu jalur cetak**: `bukaCetak(judul, isi)` di `pemilik/app.js` membuka
  jendela kecil, menulis dokumen, lalu memanggil `print()`. Struk kasir
  (`#cetakStruk`), kuitansi per penjualan (`[data-cetak-jual]`), dan kuitansi
  harian (`#cetakHarian`) semuanya memakainya. Jangan menambah `window.open` +
  `document.write` baru; dokumen cetak sengaja tetap terang agar hemat tinta.
  Gaya cetak memakai `@page { margin: 6mm }`, `overflow-wrap: anywhere`, dan
  nominal `white-space: nowrap` agar nama panjang tidak meluber. Nama pelanggan
  ikut tercetak bila ada; `htmlStruk` harus tahan `sale.item` yang tidak ada
  (data lama).
- Tombol kuitansi ada di setiap baris tabel Riwayat (`[data-kuitansi="tgl"]`)
  dan membuka ringkasan hari itu; catatan manual tanpa penjualan kasir tetap
  bisa dicetak sebagai kuitansi harian.
- Uji: `uji/uji-mingguan.py` 27, `uji/uji-panduan.py` 23,
  `uji/uji-kuitansi.py` 28.

### Multi-outlet (satu usaha, beberapa lokasi)

Aplikasi Pemilik kini bisa menangani lebih dari satu outlet tanpa memisahkan
aplikasi. Aturannya:

- Outlet utama tetap di `db.warung`; outlet tambahan di `db.outlets[]`. Data
  lama tidak perlu dimigrasikan dan tetap terbaca. **Jangan** memindahkan
  outlet utama ke `outlets` tanpa alasan — cadangan lama dan uji lama
  mengandalkan `db.warung`.
- Outlet aktif disimpan di `localStorage` `wgd-pemilik-outlet-v1` dan dipilih
  lewat `<select id="outletAktif">` di bilah atas. Pemilih hanya tampil bila
  ada lebih dari satu outlet.
- Setiap `catatan` menyimpan `outletId`. Catatan lama tanpa `outletId`
  dianggap milik outlet utama. `catatan()` di `pemilik/app.js` menyaring
  berdasarkan outlet aktif; jangan membaca `db().catatan` langsung untuk
  tampilan.
- Menu dan stok ikut per outlet karena `warung()` mengembalikan outlet aktif.
  Menambah outlet menyalin menu utama dengan **id menu baru** dan `stok: null`,
  supaya stok tidak ikut tercampur.
- Laporan membawa `warung.indukId` (id outlet utama) dan `warung.outletId`.
  `Data.bacaLaporan` mempertahankan kedua bidang itu.
- Outlet utama tidak bisa dihapus. Outlet yang masih punya catatan juga
  ditolak; hapus catatannya dulu agar tidak ada data yang hilang diam-diam.
- Server tenant menyimpan laporan **per `warung.id`** (bukan menimpa seluruh
  tenant), sehingga kiriman outlet B tidak menghapus catatan outlet A. Menu
  tenant disimpan sebagai peta `{ [warungId]: { warung, diterima } }` dan
  dibaca lewat `GET /api/v1/tenant/<id>/menu?id=<warungId>`.
- `PesananPemilik` dan lencana tab Pesanan menyaring pesanan outlet aktif.
- Uji: `python3 uji/uji-multi-outlet.py` (26 uji) — isolasi catatan/menu,
  laporan `outletId`/`indukId`, dan dua outlet di server tenant.

## Sesi 10 — direktori publik, pencarian menu, harga server (2026-12-18)

Status: **PARTIAL**, belum di-commit/push.

- Halaman baru `warung-go-digital/jelajah.html` (+ `jelajah.css/js`). Sumbernya
  `warung-go-digital/menu/index.json`, yang **sengaja kosong**. Jangan menambah
  warung contoh ke manifest itu; uji menyuntikkan contoh lewat route.
- `index.html`: tautan **Jelajahi** di nav desktop, menu seluler, dan footer;
  CTA hero sekunder menjadi "Jelajahi Warung".
- `app/menu.html` + `app/menu.js`: pencarian menu, chip kategori, keranjang
  bertahan (`wgd-keranjang-v1`), pilihan layanan, bilah keranjang disembunyikan
  di tab Bayar. `select` memakai gaya gelap; chip minimal 40 px.
- `sinkron/server.mjs`: harga pesanan dihitung dari menu server
  (`petaHargaMenu`). Nama menu tak dikenal ditolak 400; tanpa menu sama sekali
  pesanan ditandai `hargaSumber: "klien"`. `layanan` disaring dan disimpan.
- `app/app.js`, `app/terbit.js`: berkas menu membawa `layanan`.
- `pemilik/app.js`: kartu pesanan menampilkan layanan dan lencana
  "Harga belum diverifikasi server" bila `hargaSumber === 'klien'`.
- `sw.js` naik ke `wgd-v44`; `jelajah.*`, `menu/index.json`, dan halaman
  status masuk cache inti.
- Uji baru: `uji/uji-jelajah.py` 29, `uji/uji-shopper.py` 29,
  `uji/uji-harga-pesanan.py` 30, `uji/uji-status-pesanan.py` 29. Seluruh
  suite terkait dijalankan ulang, 0 gagal.
- Token baru `--sp-*`, `--dur-*`, `--z-*` hanya menamai nilai yang sudah ada;
  jangan mengubah nilai lama agar tata letak tidak bergeser.
- Dokumen: `docs/design/WEBSITE_REDESIGN.md`, `docs/design/REFERENCE_ANALYSIS.md`,
  `docs/testing/REDESIGN_QA.md`, `docs/roadmap/PHASE_STATUS.md`.
- Performa sebelum/sesudah: `reports/perf/`; tangkapan layar: `reports/redesign/`.

### Status pesanan pelanggan (token acak)

- Setiap pesanan membawa `token` acak 24 karakter (base64url) dari
  `Pesanan.buat`. Token inilah kunci status; id pesanan saja **tidak cukup**
  karena id dibuat dari waktu dan mudah ditebak.
- Server menyimpan token tetapi **tidak** mengirimkannya pada
  `GET /api/pesanan` milik pemilik. Hanya respons pembuatan pesanan yang
  mengembalikan token.
- Endpoint publik: `GET /api/pesanan/status?id=<id>&token=<token>` dan
  `/api/v1/tenant/<tenant>/pesanan/status?id=<id>&token=<token>`.
  Token boleh lewat query (kompatibilitas) atau header `x-pesanan-token`
  (dipakai klien, agar token tidak tercatat di log akses). Token salah atau
  id tak dikenal sama-sama dibalas 404 generik.
- Menimpa pesanan dengan id sama wajib membawa token yang cocok. Tanpa
  pemeriksaan ini, siapa pun yang menebak id bisa menimpa pesanan orang lain.
- Pelanggan menyimpan 10 pesanan terakhir di `wgd-pesanan-saya-v1`
  (`Pesanan.daftarSaya`, `Pesanan.perbaruiSaya`). Tab Bayar menampilkan kartu
  **Pesanan saya** dengan tombol **Perbarui**; status yang dikenal:
  `menunggu`, `dibayar-klaim`, `lunas`, `batal`.
- **Tautan status** (`app/status.html` + `status.css` + `status.js`) bisa
  dibuka tanpa data perangkat. Id, token, alamat server, tenant, dan nama
  warung ditaruh di **hash** (`#id=…&token=…&server=…`), bukan query, agar
  token tidak terkirim ke server halaman. Halaman menyegarkan sendiri tiap
  30 detik dan punya tombol Perbarui.
- Kartu **Pesanan saya** punya tombol **Buka** dan **Salin** tautan status.
  Tautan hanya dibuat bila alamat server diketahui.
- Uji: `python3 uji/uji-status-pesanan.py` (29 uji) dan tambahan di
  `uji/uji-harga-pesanan.py` (30 uji). Uji status mencakup tautan yang dibuka
  di konteks peramban baru (tanpa localStorage), token salah, serta emulasi
  iPhone 13 dan Pixel 5 (sentuh, target 40 px, tanpa geser samping).
