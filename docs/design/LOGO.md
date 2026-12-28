# Logo Warung Go Digital

Berlaku sejak versi aplikasi **1.5.0**. Lambang lama (ponsel + pola QR + cincin)
diganti karena pada 16–32 px bentuk-bentuk itu saling menumpuk dan terbaca
sebagai gumpalan.

## Gagasan

**Warung yang omzetnya menembus atap.**

Satu tenda bergelombang, satu papan jendela putih, dan satu panah oren yang naik
dari papan lalu menembus tenda. Tiga arti dalam satu bentuk:

| Bentuk | Arti |
| --- | --- |
| Tenda + konter | warung, tempat dagang sehari-hari |
| Papan jendela | layar/etalase digital |
| Panah naik | omzet dan usaha yang tumbuh |

## Geometri

Digambar di petak 100 × 100 (`buat-logo.py`), lalu diperbesar tanpa distorsi.

| Bagian | Ukuran |
| --- | --- |
| Tenda | x 12–88, puncak y 16, dasar y 34, tiga gelombang turun 6,5 |
| Papan jendela | x 21–79, y 43–71, sudut 5, garis 3,4 |
| Konter | x 12–88, y 74–83 |
| Panah | (31,65) → (43,52) → (52,58) → (68,34), tebal 7,4, titik awal r 6 |

Panah sengaja keluar dari papan dan masuk ke tenda. Di ukuran kecil bagian itu
menyatu menjadi bentuk tenda, jadi lambang tetap tenang.

## Palet

| Warna | Nilai | Pakai |
| --- | --- | --- |
| Oren | `#f7871b` | lencana, panah |
| Oren terang | `#ffc061` | aksen teks di latar gelap |
| Oren tua | `#d95c07` | teks "GO DIGITAL" pada kunci merek |
| Hitam | `#111111` | tenda, konter, garis |
| Putih | `#ffffff` | papan jendela, teks pada latar gelap |

Tidak ada warna lain. Uji `uji/uji-logo.py` menolak rona di luar keluarga oren
(18–54°) atau abu-abu netral.

## Berkas

| Berkas | Pakai |
| --- | --- |
| `logo-lambang.svg` + `png/logo-lambang-*` | ikon PWA, APK, Play Store, avatar |
| `logo-lambang-hitam.svg`, `logo-lambang-putih.svg` | lencana alternatif |
| `lambang-oren.svg`, `lambang-hitam.svg`, `lambang-putih.svg` | tanpa lencana, untuk latar tertentu |
| `logo-utama*.svg` | kunci horizontal (situs, dokumen) |
| `logo-tumpuk*.svg` | kunci bertumpuk (sampul, poster) |
| `logo-mono-*.svg` | satu warna: cetak, cap, bordir, tanda air |
| `lambang-bilah.svg` | lambang 100 × 100 untuk header situs dan aplikasi |
| `favicon.svg`, `favicon.ico` | tab peramban |
| `warung-go-digital/ikon/*` | manifest PWA + Capacitor (dibuat `buat-ikon.py`), termasuk `lambang-android-512.png` (lambang transparan) |

## Aturan pakai

- Ruang kosong di sekeliling lencana minimal selebar satu gelombang tenda.
- Ukuran terkecil lencana: 16 px (favicon). Di header situs dan aplikasi pakai
  `lambang-bilah.svg`, lambang yang sama dengan ikon aplikasi.
- Jangan memelarkan, memutar permanen, mengganti warna, atau menambah bayangan
  tebal. Satu-satunya gerak yang diizinkan: sapuan kilau saat kursor menyentuh
  logo di web, dan animasi muncul di layar pembuka APK. Keduanya berhenti bila
  pengguna memilih "kurangi gerak".
- Di latar gelap pakai `logo-utama-gelap.svg` / `lambang-putih.svg`; jangan
  memberi kotak putih di belakang lambang.
- Untuk cetak satu tinta pakai `logo-mono-*.svg`; panah di dalamnya berwarna
  latar, jadi jangan dicetak di atas latar berwarna lain.

## Sinkronisasi web dan aplikasi

Lambang di header **tidak disalin manual**. Berkas HTML memuat penanda:

```html
<!--LAMBANG:MULAI--><svg …>…</svg><!--LAMBANG:AKHIR-->
```

`python3 buat-logo.py` menulis ulang blok itu di:

- `warung-go-digital/index.html` (header + footer)
- `warung-go-digital/pemilik/index.html` (bilah atas)
- `warung-go-digital/admin/index.html` (bilah atas)
- `warung-go-digital/app/index.html` (Panel Mitra)

Lambang bilah memuat lencana oren di dalam SVG, jadi warnanya sama di tema
terang maupun gelap dan tidak lagi bergantung pada `currentColor`. Bentuknya
sama persis dengan ikon aplikasi.

Layar pembuka APK (`apk/siapkan.mjs`) memakai `ikon/ikon-192.png`, yaitu ikon
aplikasi yang sama, sehingga tidak ada dua versi logo di dalam APK.

## Regenerasi

```bash
python3 buat-logo.py      # SVG, PNG, favicon, ikon PWA, sinkron HTML
python3 buat-ikon.py      # salin ikon ke warung-go-digital/ikon/
node apk/siapkan.mjs      # segarkan apk/www
python3 uji/uji-logo.py   # 119 pemeriksaan
```

Ikon Android (adaptif, bulat, splash) dibuat dari `ikon/lambang-android-512.png`
— lambang transparan tanpa lencana — oleh `apk/siapkan-aset-android.py` saat
alur kerja CI membangun APK. Latar ikon adaptif `#f7871b`, latar splash
`#071a17`, sama dengan warna merek di web. `ikon/ikon-maskable-512.png` tetap
dipakai untuk ikon PWA Android di peramban.
