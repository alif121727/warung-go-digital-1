# Storyboard — Video Promosi Warung Go Digital

Durasi sasaran: 80–90 detik · 1920×1080 · 30 fps · H.264/AAC · Bahasa Indonesia.

Video dibuat dari **tangkapan layar aplikasi yang sebenarnya** (Playwright),
bukan gambar karangan. Adegan, teks, dan angka diambil dari `timeline.json`
yang dihitung dari panjang narasi.

| # | Adegan | Isi visual | Gerak | Narasi (ringkas) |
|---|---|---|---|---|
| 1 | Masalah | Buku catatan warung, catatan "Rp 87.000 omzet hari ini?", "Stok habis", "Menu?" | Buku masuk miring, catatan melayang satu per satu, judul muncul berjenjang | Warung mencatat di buku; stok tak terpantau; promosi dari mulut ke mulut |
| 2 | Solusi | Logo warung berpelat amber, cincin berputar, nama merek, tiga lencana | Logo pop, cincin berputar, lencana muncul berurutan | Satu platform untuk mencatat, mempromosikan, melayani |
| 3 | QR menu | Ponsel berisi menu publik asli, QR asli, tiga callout | Ponsel masuk dari kanan, QR pop, callout muncul | Pindai satu QR; menu, harga, rating, pesan WhatsApp |
| 4 | Aplikasi | Jendela desktop berisi dasbor Panel Mitra asli; bilah sisi berganti ke Transaksi | Jendela masuk, KPI beranimasi, layar berganti | Catat penjualan, pantau produk terlaris, catat pengeluaran, laporan laba |
| 5 | Panel Pengelola | Dasbor pengelola asli: total mitra, omzet, transaksi, tren | Angka beranimasi, grafik tumbuh | Rekap seluruh mitra dalam satu dasbor |
| 6 | Paket | Tiga kartu harga: Gratis, Hemat, Plus + langganan | Kartu muncul berjenjang, kartu tengah disorot | Gratis; Hemat 35 ribu; Plus 100 ribu; langganan 15 ribu |
| 7 | Manfaat | Empat kartu: rapi, cepat, terpercaya, siap digital | Kartu muncul, ikon pop | Lebih rapi, lebih cepat, lebih terpercaya |
| 8 | Penutup | Logo, nama, tagline, URL, tombol "Mulai Gratis Hari Ini", WhatsApp | Logo pop, teks muncul, kartu URL | Warung lebih modern, bisnis lebih terarah; kunjungi situs |

## Palet & tipografi

- Latar `#07100b` → `#0d1a12`, aurora hijau, garis kisi halus.
- Aksen amber `#f5a524`, daun `#3ba55d`, mint `#6ee08c`, krem `#f6f0e2`.
- Judul Bricolage Grotesque 800; aksen Instrument Serif italic; label
  JetBrains Mono.

## Transisi

Tumpang tindih 0,55 detik. Adegan baru masuk dengan `opacity` + `translateY`
14–44 px; adegan lama memudar setelah adegan baru mulai. Tidak ada bingkai
hitam di antara adegan (diuji dengan sampling piksel).

## Potongan tambahan

| Berkas | Durasi | Isi |
|---|---|---|
| `warung-go-digital-promo-15s.mp4` | 17,9 s | Solusi → QR → aplikasi → penutup |
| `warung-go-digital-promo-9x16.mp4` | 17,9 s | Sama, tata letak vertikal 1080×1920 |

## Berkas

- `warung-go-digital-promo.mp4` — video utama.
- `warung-go-digital-promo-15s.mp4` — potongan pendek 16:9.
- `warung-go-digital-promo-9x16.mp4` — potongan vertikal.
- `narration-id.txt`, `subtitles-id.srt` — naskah & subtitle.
- `timeline.json` — durasi & teks tiap adegan.
- `../thumbnails/warung-go-digital-thumbnail-16x9.jpg` — sampul.
