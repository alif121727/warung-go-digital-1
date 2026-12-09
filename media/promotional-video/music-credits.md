# Kredit & Hak Pakai

## Narasi

- Suara: **Microsoft Edge TTS**, `id-ID-ArdiNeural`, dibuat lewat paket
  `edge-tts` (gratis, tanpa kunci API).
- Naskah: ditulis untuk proyek ini, ada di `narration-id.txt`.
- **Catatan hak pakai:** layanan Edge TTS tunduk pada ketentuan Microsoft.
  Untuk iklan berbayar berskala besar, ganti dengan rekaman suara manusia
  atau layanan TTS berlisensi komersial. Untuk presentasi PKM-K, media sosial,
  dan situs produk, penggunaan ini wajar.

## Musik

- Seluruh musik **disintesis** oleh `scripts/video/music.py` memakai numpy:
  pad akor, bass, arpeggio, dan denyut — tidak ada sampel pihak ketiga.
- Lisensi: karya asli proyek ini, bebas dipakai untuk promosi Warung Go
  Digital tanpa atribusi pihak ketiga.
- Struktur: 8 bagian mengikuti adegan; tempo 92 BPM; akor A minor–F–C–G
  dengan variasi di adegan aplikasi dan penutup.

## Efek suara

- Whoosh transisi, klik, dan nada notifikasi disintesis di `music.py`
  (noise yang difilter + osilator). Tidak ada berkas efek berhak cipta.

## Gambar & mockup

- Logo: `warung-go-digital/logo/` (dibuat `buat-logo.py`).
- Maskot: `warung-go-digital/ilustrasi/` (buatan proyek).
- Tangkapan aplikasi: diambil dari aplikasi ini sendiri lewat
  `scripts/video/capture-shots.py`.
- QR: dibuat `app/qr.js` (encoder ISO/IEC 18004 buatan proyek).
- Tidak ada foto stok, gambar AI, atau aset berlisensi pihak ketiga di dalam
  video.

## Font

- Bricolage Grotesque, Instrument Serif, JetBrains Mono — Google Fonts,
  lisensi SIL Open Font License. Digunakan sesuai lisensi.
