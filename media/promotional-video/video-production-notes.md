# Catatan Produksi Video

## Alat yang dipakai

| Alat | Guna | Lisensi |
|---|---|---|
| Chromium + Playwright | Merender bingkai studio HTML dan memotret aplikasi | BSD/Apache |
| FFmpeg | Menyusun bingkai + audio menjadi MP4 | LGPL/GPL |
| numpy | Sintesis musik & efek suara | BSD |
| edge-tts | Narasi bahasa Indonesia | Gratis, ketentuan Microsoft |
| Python | Orkestrasi | PSF |

Tidak ada Blender/Kdenlive di lingkungan ini. Pendekatan yang dipilih:
**studio HTML/CSS/JS yang dirender bingkai demi bingkai**. Alasannya, tampilan
aplikasi asli adalah HTML; merendernya langsung menghindari mockup palsu dan
menjaga ketajaman teks.

## Pipeline

```
capture-shots.py   → media/promotional-video/shots/*.png
        ↓
studio.html + studio.css + studio.js   (adegan, animasi, angka)
        ↓  Playwright: set __wgdFrame(t) lalu screenshot
frames/<mode>/f%05d.jpg
        ↓
music.py           → audio/main-XX.wav, mix-main.wav
edge-tts           → audio/main-XX.mp3
        ↓
ffmpeg             → warung-go-digital-promo.mp4
```

## Perintah

```bash
cd /workspace/project/warung-go-digital-1
python3 -m http.server 12000 &          # studio & aset harus lewat HTTP

python3 scripts/video/capture-shots.py  # tangkapan aplikasi terbaru
python3 scripts/video/build-video.py    # utama + 15 dtk + 9:16 (30 fps)
python3 scripts/video/build-video.py --mode main
python3 scripts/video/build-video.py --mode short
python3 scripts/video/build-video.py --fps 6   # uji cepat
```

Keluaran:

- `warung-go-digital-promo.mp4` (1920×1080, ±86 dtk)
- `warung-go-digital-promo-15s.mp4` (1920×1080, ±18 dtk)
- `warung-go-digital-promo-9x16.mp4` (1080×1920, ±18 dtk)
- `narration-id.txt`, `subtitles-id.srt`, `timeline.json`
- `../thumbnails/warung-go-digital-thumbnail-16x9.jpg`

## Cara mengubah

- **Naskah/narasi:** `NARASI` di `build-video.py`. Durasi adegan dihitung
  otomatis dari panjang suara. Hapus `audio/main-XX.mp3` + `.txt` bila ingin
  membuat ulang suara.
- **Visual/teks adegan:** `studio.html`; animasi di `studio.js`; gaya di
  `studio.css`.
- **Angka KPI:** objek `ANGKA` di `studio.js` dan `timeline.json`.
- **Musik:** `music.py`; tiap adegan punya bagian sendiri.
- **Tangkapan aplikasi:** `capture-shots.py`. Jalankan ulang setelah UI
  berubah, lalu render video.

## Prinsip animasi

Semua gerak dihitung dari `t` (detik) murni, tanpa `requestAnimationFrame`.
`window.__wgdFrame(t)` menetapkan keadaan adegan; Playwright memotret. Karena
itu hasilnya deterministik: bingkai ke-1000 selalu sama.

Rumus kemunculan:

```js
var p = clamp(lokal / 0.55) * clamp((r.dur + 0.55 - lokal) / 0.55);
```

Adegan baru muncul sambil adegan lama memudar (tumpang tindih 0,55 dtk),
sehingga tidak ada bingkai kosong.

## Kualitas & ukuran

- H.264 High, `yuv420p`, `faststart`, AAC 192 kb/s 48 kHz.
- CRF 22, preset `slow` untuk video utama; CRF 22 untuk potongan pendek.
- 30 fps; potongan pendek memakai bingkai yang sama (tidak ada gerak dipercepat).

## Pemeriksaan yang dilakukan

- Sampel bingkai pada setiap adegan: rata-rata piksel & simpangan baku > 0
  (tidak ada bingkai hitam).
- `ffprobe`: resolusi, fps, durasi, codec.
- Tangkapan bingkai 3 dtk (adegan masalah), 24 dtk (QR), 40 dtk (aplikasi),
  50 dtk (paket) diperiksa mata.
- Video vertikal: bingkai 6, 10, 15, 17,3 dtk diperiksa; celah tata letak
  diperbaiki.

## Keterbatasan

1. **Sumber tangkapan 2x** (2880×1800 untuk desktop, 1170×2532 untuk ponsel),
   sehingga saat diperbesar ke 1080p tetap tajam. Tidak ada rekaman video
   layar sungguhan; gerak UI dibuat dari gambar + animasi CSS.
2. **Narasi sintetis.** Untuk iklan berbayar, ganti dengan suara manusia.
3. **Tidak ada rekaman orang/warung sungguhan.** Adegan masalah memakai
   ilustrasi buku & catatan, bukan footage. Menambahkan footage nyata akan
   menaikkan kredibilitas, tetapi membutuhkan izin model & lokasi.
4. **Musik sederhana** (pad + arpeggio). Bukan skor orkestra.
5. **Belum ada versi 4K.** 1080p sesuai permintaan.
