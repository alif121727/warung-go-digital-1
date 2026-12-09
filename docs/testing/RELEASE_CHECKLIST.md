# Daftar Periksa Rilis

## Sebelum rilis

- [ ] `git status` bersih; tidak ada berkas sementara/rahasia.
- [ ] `python3 uji/uji-hitung.py` lulus 100%.
- [ ] `python3 uji/uji-masuk.py` lulus 40/40.
- [ ] `python3 uji/uji-landing.py` lulus.
- [ ] `python3 uji/uji-animasi.py` lulus.
- [ ] `python3 uji/uji-menu-publik.py` lulus 16/16.
- [ ] `python3 uji/uji-pesanan.py` lulus 40/40.
- [ ] `python3 uji/uji-pembuka.py` lulus 38/38.
- [ ] `python3 uji/uji-tema-gelap.py` lulus 19/19.
- [ ] `python3 uji/uji-kosong.py` lulus 25/25.
- [ ] `python3 scripts/quality-check/audit-web.py` → 0 galat, 0 permintaan
      gagal, 0 overflow, transfer awal ≤ 2,5 MB.
- [ ] Video utama, 15 detik, dan 9:16 ada; durasi & ukuran wajar.
- [ ] `ffprobe` video: H.264, 1920×1080 / 1080×1920, 30 fps, audio AAC.
- [ ] Subtitle & naskah ada; tidak ada klaim fitur palsu.

## Berkas yang harus ikut

- [ ] `warung-go-digital/` (situs + aplikasi).
- [ ] `media/promotional-video/*.mp4`, `*.md`, `*.srt`, `*.txt`,
      `timeline.json`.
- [ ] `media/thumbnails/*.jpg`.
- [ ] `docs/audit`, `docs/design`, `docs/testing`, `docs/development`,
      `docs/release`.
- [ ] `scripts/video/*.py`, `media/promotional-video/studio.*`.
- [ ] `uji/uji-hitung.py`.

## Jangan di-commit

- `warung-go-digital-siap-pakai.zip`, `*.bundle`.
- `media/promotional-video/frames/`, `audio/*.wav`, `*.mp3`.
- `.jalankan.log`, `.jalankan.pid`, `.cache/`.
- Token, `.env`, `sinkron/data/`.

## Deploy

- [ ] GitHub Pages tetap menyajikan `warung-go-digital/`.
- [ ] `canonical` & `sitemap.xml` tidak berubah (kecuali pindah domain).
- [ ] `sw.js` `VERSI` dinaikkan bila aset berubah banyak.
- [ ] Uji buka `https://alif121727.github.io/warung-go-digital-1/` setelah
      deploy; periksa konsol dan satu QR.
- [ ] Jangan menimpa situs live sebelum build lokal lulus.

## Sesudah rilis

- [ ] Catat commit/tag.
- [ ] Perbarui `reports/FINAL_REPORT.md` bila ada perubahan.
- [ ] Simpan tangkapan layar hasil rilis di `reports/`.
