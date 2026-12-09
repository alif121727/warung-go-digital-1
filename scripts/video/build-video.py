#!/usr/bin/env python3
"""Bangun video promosi Warung Go Digital dari studio HTML.

Alur:
  1. Narasi dibuat dengan edge-tts (suara Indonesia, gratis, tanpa kunci API).
  2. Durasi tiap adegan dihitung dari panjang narasi.
  3. Studio (studio.html) dirender bingkai demi bingkai lewat Chromium.
  4. Musik & efek suara orisinal disintesis (music.py), lalu dicampur.
  5. FFmpeg menyusun MP4 H.264 + AAC.

Jalankan:
    python3 scripts/video/build-video.py                # utama + 2 potongan pendek
    python3 scripts/video/build-video.py --mode main     # hanya video utama
    python3 scripts/video/build-video.py --mode short    # hanya potongan 16:9 & 9:16
    python3 scripts/video/build-video.py --frames 15     # uji cepat (fps rendah)

Butuh server statis di port 12000 (lihat AGENTS.md).
"""
import argparse
import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
import wave
from datetime import datetime

import numpy as np

AKAR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MEDIA = os.path.join(AKAR, "media", "promotional-video")
AUDIO = os.path.join(MEDIA, "audio")
FRAMES = os.path.join(MEDIA, "frames")
SHOTS = os.path.join(MEDIA, "shots")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import music as musik  # noqa: E402

BASE = os.environ.get("WGD_BASE", "http://localhost:12000")
STUDIO = BASE + "/media/promotional-video/studio.html"
SUARA = "id-ID-ArdiNeural"
FPS = 30

# ── Naskah ────────────────────────────────────────────────────
NARASI = {
    "main": [
        ("masalah", "Setiap hari, warung kecil mencatat penjualan di buku. "
                    "Stok tidak terpantau, promosi hanya dari mulut ke mulut, "
                    "dan pembeli sulit menemukan menu."),
        ("solusi", "Warung Go Digital mengubah cara warung Anda berjualan. "
                   "Satu platform untuk mencatat, mempromosikan, dan melayani pelanggan."),
        ("qr", "Pelanggan cukup memindai satu kode QR. Menu digital langsung terbuka, "
               "lengkap dengan harga, rating, dan tombol pesan lewat WhatsApp."),
        ("app", "Di aplikasi Pemilik, catat penjualan harian dalam hitungan detik. "
                "Pantau produk terlaris, catat pengeluaran, dan lihat laporan laba secara otomatis. "
                "Semua rekap tersusun rapi dan siap diekspor."),
        ("admin", "Panel Pengelola menampilkan rekap seluruh mitra. "
                  "Pendapatan, transaksi, dan performa warung dalam satu dasbor."),
        ("paket", "Mulai gratis. Naik ke paket Hemat tiga puluh lima ribu, "
                  "atau Plus seratus ribu sekali bayar. "
                  "Langganan bulanan hanya lima belas ribu rupiah."),
        ("manfaat", "Lebih rapi, lebih cepat, lebih terpercaya. "
                    "Warung Anda siap bersaing di era digital."),
        ("penutup", "Warung Go Digital. Warung lebih modern, bisnis lebih terarah. "
                    "Kunjungi alif satu dua satu tujuh dua tujuh titik github titik io."),
    ],
    "short": [
        ("solusi", "Warung Go Digital. Etalase digital untuk UMKM."),
        ("qr", "Pindai QR, menu langsung terbuka."),
        ("app", "Catat penjualan, pantau produk, lihat laporan."),
        ("penutup", "Warung lebih modern, bisnis lebih terarah."),
    ],
}

MIN_DUR = {
    "main": {"masalah": 6.0, "solusi": 6.0, "qr": 7.0, "app": 9.0,
             "admin": 6.0, "paket": 7.0, "manfaat": 6.0, "penutup": 8.0},
    "short": {"solusi": 2.8, "qr": 2.8, "app": 3.0, "penutup": 3.0},
}

# Angka yang ditampilkan di video — dihitung dari data contoh aplikasi,
# bukan klaim kinerja pelanggan. Lihat docs/audit/FULL_PROJECT_AUDIT.md.
ANGKA = {"omzet": 195000, "rating": 4.48, "transaksi": 35,
         "mitra": 6, "omzetMitra": 12650000, "hari": 21}


def jalankan(cmd, **kw):
    print("  $", " ".join(cmd))
    return subprocess.run(cmd, check=True, **kw)


def durasi_audio(jalur):
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", jalur])
    return float(out.strip())


def buat_narasi(mode):
    """Hasilkan MP3 narasi per adegan; pakai cache bila teksnya sama."""
    import edge_tts

    os.makedirs(AUDIO, exist_ok=True)
    hasil = []
    for i, (sid, teks) in enumerate(NARASI[mode]):
        mp3 = os.path.join(AUDIO, f"{mode}-{i:02d}-{sid}.mp3")
        txt = mp3 + ".txt"
        laju = "+12%" if mode == "short" else "+4%"
        if os.path.exists(mp3) and os.path.exists(txt) and open(txt).read() == laju + "|" + teks:
            print(f"  narasi {sid}: cache")
        else:
            print(f"  narasi {sid}: membuat suara…")

            laju = "+12%" if mode == "short" else "+4%"

            async def buat():
                c = edge_tts.Communicate(teks, SUARA, rate=laju)
                await c.save(mp3)

            asyncio.run(buat())
            open(txt, "w").write(laju + "|" + teks)
        hasil.append({"id": sid, "teks": teks, "mp3": mp3, "dur": durasi_audio(mp3)})
    return hasil


def hitung_timeline(mode, narasi):
    adegan = []
    for n in narasi:
        jeda = 0.9 if mode == "short" else 1.45
        dur = max(MIN_DUR[mode][n["id"]], n["dur"] + jeda)
        adegan.append({"id": n["id"], "dur": round(dur, 3)})
    mulai = 0.0
    for a, n in zip(adegan, narasi):
        a["mulai"] = round(mulai, 3)
        a["narasi_mulai"] = round(mulai + 0.62, 3)
        a["narasi_dur"] = round(n["dur"], 3)
        mulai += a["dur"]
    return {"layout": "tall" if mode == "short-tall" else "wide",
            "scenes": [{"id": a["id"], "dur": a["dur"]} for a in adegan],
            "angka": ANGKA,
            "rinci": adegan,
            "total": round(mulai, 3)}


def render_bingkai(timeline, keluar, fps=FPS):
    """Tangkap setiap bingkai dari studio. studio.js tidak memakai waktu nyata."""
    from playwright.sync_api import sync_playwright

    os.makedirs(keluar, exist_ok=True)
    for f in os.listdir(keluar):
        os.remove(os.path.join(keluar, f))

    layout = timeline["layout"]
    W, H = (1080, 1920) if layout == "tall" else (1920, 1080)
    total = timeline["total"]
    jumlah = int(round(total * fps))

    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
        pg.add_init_script("window.WGD_TIMINGS = " + json.dumps(timeline, ensure_ascii=False))
        pg.goto(STUDIO, wait_until="load")
        pg.wait_for_function("() => document.fonts && document.fonts.status === 'loaded'")
        pg.wait_for_timeout(500)
        for i in range(jumlah):
            t = i / fps
            pg.evaluate("(t) => window.renderAt(t)", t)
            pg.screenshot(path=os.path.join(keluar, f"f{i:05d}.jpg"),
                          type="jpeg", quality=93)
            if i % 150 == 0:
                print(f"    bingkai {i}/{jumlah} ({t:.1f}s)")
        b.close()
    print(f"  {jumlah} bingkai → {keluar}")
    return jumlah


def baca_wav_mono(jalur):
    with wave.open(jalur, "rb") as w:
        assert w.getsampwidth() == 2
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
        if w.getnchannels() == 2:
            data = data.reshape(-1, 2).mean(axis=1)
        return data.astype(np.float32) / 32768.0


def siapkan_narasi_wav(n):
    wav = n["mp3"].replace(".mp3", ".wav")
    if not os.path.exists(wav) or os.path.getmtime(wav) < os.path.getmtime(n["mp3"]):
        jalankan(["ffmpeg", "-y", "-loglevel", "error", "-i", n["mp3"],
                  "-ar", str(musik.SR), "-ac", "1", wav])
    return baca_wav_mono(wav)


def ukur_loudness(berkas):
    keluaran = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", berkas,
         "-filter_complex", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    # Ambil kemunculan TERAKHIR: ebur128 mencetak nilai berjalan tiap 0,1 dtk,
    # dan ringkasan akhir ada di bawah. Yang pertama masih -70 LUFS.
    i = re.findall(r"I:\s+(-?[\d.]+) LUFS", keluaran)
    tp = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", keluaran)
    return (float(i[-1]) if i else -23.0,
            float(tp[-1]) if tp else 0.0)


def normalkan_audio(berkas, target=-14.0, puncak_max=-1.5):
    """Skalakan linier ke target LUFS; tidak mengubah dinamika."""
    i, tp = ukur_loudness(berkas)
    gain = target - i
    if tp + gain > puncak_max:
        gain = puncak_max - tp
    if abs(gain) < 0.05:
        return
    sementara = berkas + ".tmp.wav"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", berkas,
                    "-af", f"volume={gain:.2f}dB", "-ar", "48000", sementara],
                   check=True)
    os.replace(sementara, berkas)
    print(f"  audio: {i:.1f} LUFS -> {i + gain:.1f} LUFS ({gain:+.1f} dB)")


def campur_audio(timeline, narasi, keluar):
    total = timeline["total"]
    n = int(musik.SR * (total + 1.5))
    kanal = np.zeros((n, 2), dtype=np.float32)

    # Musik latar + ducking saat narasi berbicara.
    bed = musik.buat_musik(total + 0.5)
    bed = np.pad(bed, ((0, max(0, n - len(bed))), (0, 0)))[:n]
    duck = np.ones(n, dtype=np.float32)

    for a, nr in zip(timeline["rinci"], narasi):
        x = siapkan_narasi_wav(nr)
        pos = int(a["narasi_mulai"] * musik.SR)
        akhir = min(n, pos + len(x))
        kanal[pos:akhir, 0] += x[:akhir - pos] * 1.0
        kanal[pos:akhir, 1] += x[:akhir - pos] * 1.0
        # Selubung ducking: turun 0,45 selama narasi + 0,25 s ekor.
        e0 = pos
        e1 = min(n, pos + len(x) + int(0.25 * musik.SR))
        duck[e0:e1] = 0.42

    # Haluskan selubung ducking (rata-rata bergerak 180 ms).
    k = int(0.18 * musik.SR)
    kernel = np.ones(k, dtype=np.float32) / k
    duck = np.convolve(duck, kernel, mode="same")

    kanal += bed * duck[:, None] * 0.30

    # Efek suara di transisi adegan dan momen merek.
    whoosh = musik.buat_sfx("whoosh", 0.7)
    chime = musik.buat_sfx("chime", 1.4)
    for i, a in enumerate(timeline["rinci"]):
        pos = int((a["mulai"] - 0.18) * musik.SR)
        if 0 <= pos < n:
            akhir = min(n, pos + len(whoosh))
            kanal[pos:akhir] += whoosh[:akhir - pos] * 0.22
    for detik in (timeline["rinci"][0]["mulai"] + 0.55,
                  timeline["rinci"][-1]["mulai"] + 0.4):
        pos = int(detik * musik.SR)
        akhir = min(n, pos + len(chime))
        if pos < n:
            kanal[pos:akhir] += chime[:akhir - pos] * 0.55

    # Normalisasi lembut.
    puncak = float(np.max(np.abs(kanal))) or 1.0
    kanal = np.tanh(kanal / puncak * 1.30) * 0.95
    musik.tulis_wav(keluar, kanal)
    normalkan_audio(keluar)
    return keluar


def render_video(folder, timeline, audio, keluar, fps=FPS):
    jumlah = int(round(timeline["total"] * fps))
    jalankan([
        "ffmpeg", "-y", "-loglevel", "error",
        "-framerate", str(fps), "-i", os.path.join(folder, "f%05d.jpg"),
        "-i", audio,
        "-frames:v", str(jumlah),
        "-c:v", "libx264", "-preset", "slow", "-crf", "22",
        "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.1",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-shortest", "-movflags", "+faststart",
        keluar,
    ])
    print("  video:", keluar, round(os.path.getsize(keluar) / 1e6, 2), "MB")


def srt_dari(timeline, narasi):
    """Bagi narasi per kalimat, sebarkan sesuai panjang huruf."""
    baris = []
    for a, nr in zip(timeline["rinci"], narasi):
        kalimat = [s.strip() for s in nr["teks"].replace("?", "?|").replace("!", "!|")
                   .replace(".", ".|").split("|") if s.strip()]
        total_huruf = sum(len(s) for s in kalimat) or 1
        t0 = a["narasi_mulai"]
        for s in kalimat:
            d = nr["dur"] * len(s) / total_huruf
            baris.append((t0, t0 + d, s))
            t0 += d
    out = []
    for i, (a, b, teks) in enumerate(baris, 1):
        def wak(t):
            ms = int(round(t * 1000))
            h, ms = divmod(ms, 3600000)
            m, ms = divmod(ms, 60000)
            s, ms = divmod(ms, 1000)
            return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"
        out.append(f"{i}\n{wak(a)} --> {wak(b)}\n{teks}\n")
    return "\n".join(out)


def simpan_thumbnail(video, detik, keluar):
    jalankan(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(detik),
              "-i", video, "-frames:v", "1", "-vf", "scale=1280:720",
              keluar])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", default="all", choices=["all", "main", "short"])
    ap.add_argument("--fps", type=int, default=FPS)
    ap.add_argument("--reuse", action="store_true",
                    help="pakai bingkai lama; hanya campur audio & encode")
    args = ap.parse_args()

    fps = args.fps
    os.makedirs(AUDIO, exist_ok=True)
    os.makedirs(os.path.join(MEDIA, "..", "thumbnails"), exist_ok=True)

    tugas = []
    if args.mode in ("all", "main"):
        tugas.append(("main", "wide"))
    if args.mode in ("all", "short"):
        tugas.append(("short", "wide"))
        tugas.append(("short", "tall"))

    ringkasan = {}
    for mode, layout in tugas:
        nama_mode = mode if layout == "wide" else mode + "-tall"
        print(f"\n=== {nama_mode} ===")
        narasi = buat_narasi(mode)
        timeline = hitung_timeline(mode, narasi)
        if layout == "tall":
            timeline["layout"] = "tall"
        print(f"  durasi total: {timeline['total']:.1f}s, {len(timeline['scenes'])} adegan")

        folder = os.path.join(FRAMES, nama_mode)
        perlu = int(round(timeline["total"] * fps))
        ada = len([n for n in os.listdir(folder) if n.endswith(".jpg")]) if os.path.isdir(folder) else 0
        if args.reuse and ada >= perlu:
            print(f"  pakai {ada} bingkai lama")
        else:
            render_bingkai(timeline, folder, fps=fps)

        audio = os.path.join(AUDIO, f"mix-{nama_mode}.wav")
        campur_audio(timeline, narasi, audio)

        if mode == "main":
            video = os.path.join(MEDIA, "warung-go-digital-promo.mp4")
        elif layout == "tall":
            video = os.path.join(MEDIA, "warung-go-digital-promo-9x16.mp4")
        else:
            video = os.path.join(MEDIA, "warung-go-digital-promo-15s.mp4")
        render_video(folder, timeline, audio, video, fps=fps)

        if mode == "main":
            simpan_thumbnail(video, max(0.0, timeline["total"] - 3.2),
                             os.path.join(MEDIA, "..", "thumbnails",
                                          "warung-go-digital-thumbnail-16x9.jpg"))
            open(os.path.join(MEDIA, "subtitles-id.srt"), "w", encoding="utf-8").write(
                srt_dari(timeline, narasi))
            with open(os.path.join(MEDIA, "narration-id.txt"), "w", encoding="utf-8") as f:
                f.write("NASKAH NARASI — WARUNG GO DIGITAL\n")
                f.write(f"Suara: {SUARA} (edge-tts, gratis) · Kecepatan +4%\n\n")
                for a, nr in zip(timeline["rinci"], narasi):
                    f.write(f"[{a['mulai']:6.1f}s] {nr['teks']}\n\n")
            with open(os.path.join(MEDIA, "timeline.json"), "w", encoding="utf-8") as f:
                json.dump(timeline, f, ensure_ascii=False, indent=2)

        ringkasan[nama_mode] = {
            "video": os.path.relpath(video, AKAR),
            "durasi": timeline["total"],
            "ukuran_mb": round(os.path.getsize(video) / 1e6, 2),
        }

    print("\nRINGKASAN")
    print(json.dumps(ringkasan, ensure_ascii=False, indent=2))
    with open(os.path.join(MEDIA, "render-summary.json"), "w", encoding="utf-8") as f:
        json.dump({"dibuat": datetime.now().isoformat(timespec="seconds"),
                   "hasil": ringkasan}, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
