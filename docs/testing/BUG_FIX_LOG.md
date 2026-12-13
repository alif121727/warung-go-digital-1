# Catatan Perbaikan Bug

## 2026-12-09

### BUG-01 — Tautan `javascript:` pada tombol bayar menu

- **Gejala:** data menu berisi `tautan` berbahaya bisa menjadi `href` aktif.
- **Sebab:** `esc()` meng-escape HTML, bukan skema URL.
- **Perbaikan:** `tautanAman()` di `app/menu.js`; penyaringan yang sama di
  `sinkron/server.mjs`.
- **Verifikasi:** `uji-menu-publik.py` memuat menu dengan `tautan:
  "javascript:alert(1)"`; tidak ada `href` berbahaya.

### BUG-02 — Kunci server dibandingkan dengan `!==`

- **Sebab:** perbandingan string biasa.
- **Perbaikan:** `kunciCocok()` + `crypto.timingSafeEqual`.
- **Verifikasi:** `uji-sinkron.py` (kunci salah ditolak, kunci benar diterima).

### BUG-03 — `POST /api/pesanan` bisa dibanjiri

- **Perbaikan:** pembatas 20 permintaan/10 menit per IP, batas ukuran badan,
  validasi 60 item.
- **Verifikasi:** `uji-pesanan.py`; kiriman berlebih dibalas 429.

### BUG-04 — `/api/status` tanpa kunci

- **Perbaikan:** wajib kunci baca/tulis.
- **Verifikasi:** `uji-sinkron.py`.

### BUG-05 — Video pembuka diunduh saat parse

- **Gejala:** beranda menarik 16,11 MB; dua `ERR_ABORTED` untuk
  `pembuka-hd.mp4`.
- **Sebab:** `src` dipasang di HTML; peramban mulai mengunduh segera.
- **Perbaikan:** `pembuka.js` memasang `src` setelah `load` + 350 ms; batal
  bila "Lewati" ditekan.
- **Verifikasi:** audit ulang: transfer awal 2,43 MB, 0 permintaan gagal,
  LCP 212 ms.

### BUG-06 — Bilah tab menu menutupi tombol aksi

- **Gejala:** di 390 px, tombol "Pesan via WhatsApp"/"Lihat Lokasi" tertutup
  separuh oleh tab Menu/Nilai/Bayar.
- **Sebab:** tombol membungkus dua baris + `.tabbar` `margin-top: -34px`.
- **Perbaikan:** tombol `nowrap` + `flex: 1 1 0`; tab `margin: 14px auto 0`.
- **Verifikasi:** tangkapan 390×844; `uji-menu-publik.py`.

### BUG-07 — Tombol tong sampah tanpa nama aksesibel

- **Perbaikan:** `aria-label="Kosongkan semua data"`.
- **Verifikasi:** audit `tombol_tanpa_nama` kosong.

### BUG-08 — Input berkas impor tanpa label

- **Perbaikan:** `aria-label` di `app/index.html` dan `admin/index.html`.
- **Verifikasi:** audit `input_tanpa_label` kosong.

### BUG-09 — Tombol lompat adegan 6 px

- **Perbaikan:** pseudo-elemen `inset: -11px -3px` (area tekan ±28 px).
- **Catatan:** alat ukur tetap melaporkan kotak visual 6 px; area klik sudah
  diperbesar tanpa mengubah tampilan garis.

### BUG-10 — `build-video.py` memakai `FPS` sebelum dideklarasikan

- **Gejala:** `SyntaxError`/`NameError` saat render.
- **Perbaikan:** `render_video(..., fps=FPS)` sebagai parameter bawaan.
- **Verifikasi:** render 6 fps dan 30 fps berhasil.

### BUG-11 — Uji `gabungCatatan` bergantung urutan

- **Gejala:** uji gagal padahal fungsi benar (tanggal sama ditimpa).
- **Sebab:** uji memilih `r["gabung"][0]`, sedangkan urutan hasil bukan
  jaminan.
- **Perbaikan:** uji memilih entri berdasarkan `tgl == "2026-12-01"`.
- **Verifikasi:** `uji-hitung.py` lulus.

### BUG-12 — Naskah video mengklaim "kelola stok"

- **Gejala:** narasi menyebut fitur yang belum ada.
- **Perbaikan:** diganti "catat pengeluaran".
- **Verifikasi:** naskah di `narration-id.txt` diperiksa ulang.

### BUG-13 — Judul adegan 1 terpotong di video

- **Gejala:** "Promosi mulut ke mulut" membungkus menjadi baris yang
  bertabrakan.
- **Perbaikan:** dipecah menjadi dua baris yang disengaja ("Promosi" /
  "mulut ke mulut.") dan maskot dekoratif dihapus dari komposisi.
- **Verifikasi:** bingkai 3 detik.

### BUG-14 — Potongan vertikal menyisakan celah besar

- **Gejala:** ponsel terdorong ke bawah, teks dan visual berjauhan.
- **Sebab:** `.visual` memakai `height: 100%`.
- **Perbaikan:** `html[data-layout=tall] .visual { height: auto }`, ponsel
  420×860, judul 68 px.
- **Verifikasi:** bingkai 6 detik pada 1080×1920.

### BUG-15 — Halaman memuat ulang sendiri saat kunjungan pertama

- **Gejala:** `uji-pembuka.py` gagal dengan "Execution context was destroyed,
  most likely because of a navigation" setelah perbaikan video pembuka.
- **Sebab:** `updatefound` juga menyala pada pemasangan service worker
  pertama. `clients.claim()` di `sw.js` mengisi `navigator.serviceWorker.controller`,
  lalu pemeriksaan `if (state === 'activated' && controller)` bernilai benar
  dan memanggil `location.reload()`.
- **Perbaikan:** `pasang.js` mencatat `adaPengendali` **sebelum** mendaftar,
  dan hanya memuat ulang bila halaman memang sudah dikendalikan sebelumnya.
- **Verifikasi:** `uji-pembuka.py` 38/38 lulus; audit tidak menemukan navigasi
  ganda.

### BUG-16 — Normalisasi audio membaca angka -70 LUFS

- **Gejala:** semua video diberi gain +0,2 dB, loudness tetap -10,8 LUFS.
- **Sebab:** `ebur128` mencetak nilai berjalan tiap 0,1 dtk; `re.search`
  mengambil kemunculan pertama (masih senyap, -70 LUFS), bukan ringkasan.
- **Perbaikan:** `re.findall(...)[-1]`.
- **Verifikasi:** ketiga video kini -14 LUFS; gain tercatat -3,2 dB / -2,9 dB.

### BUG-17 — `uji-logo.py` menunjuk `/workspace/repo`

- **Gejala:** `FileNotFoundError` saat dijalankan dari lokasi repo sekarang.
- **Perbaikan:** `AKAR` dihitung dari `__file__`.
- **Verifikasi:** 118/118 lulus.

### BUG-18 — Dasbor terpotong di mockup desktop video

- **Gejala:** grafik admin dan KPI terpotong di bingkai 16:9.
- **Sebab:** bingkai 1288×596 (2,16:1) memotong tangkapan 1,6:1.
- **Perbaikan:** desktop 1080×675 (1,6:1), tinggi layar 675 px.
- **Verifikasi:** bingkai 40 dan 50 dtk menunjukkan dasbor utuh.

### BUG-19 — Judul bilah atas terpotong jadi "Ringkas…" di HP

- **Gejala:** di 390 px, `#judul` berisi "Ringkasan Usaha" tetapi terpotong
  karena kotak pencarian dan tiga tombol berebut ruang.
- **Perbaikan:** `pasangJudul()` di `app/app.js` memakai label modul
  ("Dasbor", "Transaksi") di bawah 620 px dan judul penuh di layar lebar;
  pendengar `resize` lama dilepas agar tidak menumpuk.
- **Verifikasi:** 390 px → "Dasbor", 1440 px → "Ringkasan Usaha".

### BUG-20 — Potongan 9:16 menyisakan separuh layar kosong

- **Gejala:** bingkai desktop 16:9 di video vertikal hanya mengisi bagian atas.
- **Perbaikan:** `studio.html` memuat bingkai ponsel dengan tangkapan aplikasi
  versi 390 px (`shots/app-mobile-*.png`); `studio.css` menyembunyikan desktop
  dan memusatkan adegan pada `data-layout="tall"`.
- **Verifikasi:** bingkai 12 dtk terisi penuh dari judul sampai kartu.

### BUG-21 — Kilatan cahaya saat kursor menyentuh kartu

- **Gejala:** permukaan kartu harga/fitur sempat tampak lebih terang seketika
  saat kursor masuk, lalu meredup.
- **Sebab:** cincin `.ax-ringkas` dan kilau `.ax-glide` memakai pseudo-elemen
  `::after` yang sama. Aturan cincin memberi `opacity: 0`; hover menaikkannya
  ke 1 tanpa transisi, sehingga gradasi putih 28% muncul dalam satu bingkai.
- **Perbaikan:** cincin pindah ke `::before`, kilau tetap di `::after` dengan
  `opacity: 0` + transisi 0,38 dtk, intensitas putih 14%, cincin 1 px 55%.
- **Verifikasi:** opacity kilau 0 pada 16 ms (sebelumnya 1), 0,41 pada 60 ms,
  0,99 pada 320 ms; sapuan tetap berjalan. Dijaga 5 uji baru di
  `uji/uji-animasi.py` (197/197).

### BUG-22 — Dua tautan navigasi aktif sekaligus

- **Gejala:** garis bawah muncul di "Paket" dan "Cerita" (atau "Target" dan
  "Aplikasi") pada saat yang sama.
- **Sebab:** pengamat menyalakan tautan tiap bagian yang menyentuh pita,
  tanpa mematikan yang lain; `#unduh-apk` juga dianggap bagian.
- **Perbaikan:** hanya satu tautan aktif, dipilih dari rasio irisan terbesar,
  dan hanya untuk tautan yang menunjuk `<section>`.
- **Verifikasi:** `#layanan`→Paket, `#cara`→Cara Kerja, `#target`→Target,
  `#kontak`→Kontak; tidak ada dua garis aktif.

### BUG-23 — Migrasi skema tidak tersimpan

- **Gejala:** data lama tetap berlabel versi 1 setelah dimuat; migrasi
  dijalankan ulang setiap muat dan koleksi baru tidak tersimpan.
- **Sebab:** `migrasi()` mengubah `meta.versi` di memori, tetapi `load()`
  langsung `return` tanpa `simpanSegera()`.
- **Perbaikan:** simpan hasil migrasi sebelum kembali; versi tidak pernah
  diturunkan.
- **Verifikasi:** `uji/uji-stok.py` menulis data versi 1, memuat ulang, lalu
  memeriksa `meta.versi === 2` dan `stokLog` ada.

### BUG-24 — Data korup ditimpa tanpa salinan

- **Gejala:** JSON localStorage yang rusak membuat aplikasi mulai kosong dan
  menimpa data lama, sehingga isinya hilang permanen.
- **Perbaikan:** salinan mentah disimpan ke `<kunci>-rusak-<waktu>` sebelum
  data kosong dipakai.
- **Verifikasi:** `uji/uji-stok.py` memeriksa kunci `-rusak-` dan aplikasi
  tetap terbuka.

### BUG-25 — Stok melenceng saat catatan diedit/dihapus

- **Gejala:** menjual barang mengurangi stok, tetapi mengubah jumlah atau
  menghapus catatan tidak mengembalikan selisihnya.
- **Perbaikan:** `terapkanStok(lama, baru, tgl)` menghitung selisih jumlah
  terjual per item dan mencatat pergerakan `keluar`/`masuk`; dipanggil dari
  `simpanCatatan` dan `hapusCatatan`.
- **Verifikasi:** `uji/uji-stok.py` — 2→4 menjual 2 lagi (13→11), 4→2
  mengembalikan 2 (11→13), hapus mengembalikan 2 (13→15).

### BUG-26 — Kuota penuh tidak memberi pesan

- **Gejala:** penyimpanan penuh membuat perubahan hilang tanpa pemberitahuan.
- **Perbaikan:** `simpanSegera()` memancarkan `wgd-penyimpanan-gagal`; aplikasi
  Pemilik menampilkan pesan untuk mencadangkan data dan menghapus foto lama.

### BUG-27 — Petunjuk uang kurang tidak berubah setelah diisi

- **Gejala:** setelah uang diterima diisi cukup, tombol simpan aktif tetapi
  teks "Uang diterima masih kurang" tetap tampil.
- **Sebab:** handler input hanya memperbarui total, kembalian, dan status
  tombol; paragraf petunjuk tidak punya `id` sehingga tidak ikut diperbarui.
- **Perbaikan:** paragraf diberi `id="kasirHint"` dan isinya diperbarui di
  kedua handler (diskon dan uang diterima).
- **Verifikasi:** `uji/uji-pos.py` memeriksa pesan kurang lalu memastikan
  tombol aktif setelah uang cukup.

### BUG-28 — Baris keranjang berantakan di 390 px

- **Gejala:** tombol hapus terlempar ke baris baru sendirian di kiri, membuat
  kartu kasir terlihat patah.
- **Perbaikan:** kontrol jumlah dan tombol hapus dibungkus `.kasir-row__aksi`;
  subtotal diberi lebar minimum dan rata kanan.
- **Verifikasi:** tangkapan `docs/visual/pemilik-kasir-2026-12-09.jpg` dan uji
  anti-geser `uji/uji-pos.py`.

### BUG-29 — Akun seolah hilang setiap membuka APK/web lagi

- **Gejala:** pengguna harus membuat akun baru setiap memasang APK baru atau
  membuka aplikasi lagi; akun yang sudah dibuat tidak ditemukan.
- **Sebab utama:** APK debug dari CI memakai `debug.keystore` baru di setiap
  runner, sehingga tanda tangan berubah dan Android memaksa hapus-pasang.
  `localStorage` — termasuk `wgd-akun-v1` — ikut terhapus. Penyebab lain:
  akun hanya tersimpan per origin/perangkat, dan sesi lama hanya 12 jam.
- **Perbaikan:** alur kerja menyimpan `~/.android/debug.keystore` lewat
  `actions/cache`; sesi "Tetap masuk" 30 hari; nama pengguna terakhir diisi
  otomatis; akun pertama bisa dibuat langsung dari layar masuk; kredensial
  bebas (nama 1–40, sandi 1–128) tetapi tetap di-hash PBKDF2.
- **Verifikasi:** `uji/uji-masuk.py` 76/76, termasuk sesi 30 hari, buka
  halaman baru tetap masuk, kredensial bebas, dan akun pertama dari login.
