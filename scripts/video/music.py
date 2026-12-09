#!/usr/bin/env python3
"""Musik dan efek suara orisinal untuk video promosi Warung Go Digital.

Semua nada dibangkitkan dengan numpy — tidak ada berkas musik pihak ketiga,
sehingga lisensinya jelas: karya ini sendiri (CC0). Hasilnya WAV 48 kHz stereo.

Dipakai build-video.py:
    from music import buat_musik, buat_sfx
"""
import math
import wave

import numpy as np

SR = 48000


def _t(dur):
    return np.arange(int(SR * dur)) / SR


def _adsr(n, a=0.02, d=0.1, s=0.7, r=0.3):
    total = n
    env = np.ones(total) * s
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na = min(na, total)
    nd = min(nd, total - na)
    nr = min(nr, total - na - nd)
    if na:
        env[:na] = np.linspace(0, 1, na)
    if nd:
        env[na:na + nd] = np.linspace(1, s, nd)
    if nr:
        env[total - nr:] = np.linspace(env[total - nr - 1] if total - nr - 1 >= 0 else s, 0, nr)
    return env


def _pluck(freq, dur, amp=0.2, timbre=0.35):
    t = _t(dur)
    env = np.exp(-t * 7.5)
    wave_ = np.sin(2 * np.pi * freq * t)
    wave_ += timbre * 0.5 * np.sin(2 * np.pi * freq * 2 * t)
    wave_ += timbre * 0.22 * np.sin(2 * np.pi * freq * 3 * t)
    return (wave_ * env * amp).astype(np.float32)


def _pad(freqs, dur, amp=0.09):
    t = _t(dur)
    out = np.zeros_like(t)
    for i, f in enumerate(freqs):
        det = 1 + (i - len(freqs) / 2) * 0.0016
        out += np.sin(2 * np.pi * f * det * t)
        out += 0.3 * np.sin(2 * np.pi * f * 2 * det * t)
    env = _adsr(len(t), a=0.9, d=0.5, s=0.75, r=1.2)
    return (out / len(freqs) * env * amp).astype(np.float32)


def _lowpass(x, cutoff):
    """Redam harmonisa tinggi lewat FFT (jauh lebih cepat daripada loop IIR)."""
    spek = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    spek *= 1 / (1 + (f / cutoff) ** 4)
    return np.fft.irfft(spek, len(x)).astype(np.float32)


def buat_musik(dur, bpm=84):
    """Bed musik teknologi yang tenang: pad, arpeggio, bass, dan ketukan ringan."""
    beat = 60.0 / bpm
    bar = beat * 4
    loop = bar * 8  # 8 birama
    akor = [
        ([110.00, 130.81, 164.81, 196.00, 246.94], 110.00),   # Am9
        ([87.31, 110.00, 130.81, 164.81], 87.31),             # Fmaj7
        ([130.81, 164.81, 196.00, 246.94], 130.81),           # Cmaj7
        ([98.00, 123.47, 146.83, 164.81], 98.00),             # G6
    ]
    n = int(SR * (dur + 1.0))
    buf = np.zeros(n, dtype=np.float32)

    def tambah(sinyal, pos):
        i = int(pos * SR)
        if i >= n:
            return
        j = min(n, i + len(sinyal))
        buf[i:j] += sinyal[:j - i]

    birama = 0
    pos = 0.0
    while pos < dur:
        idx = birama % 4
        freqs, bass = akor[idx]
        # Pad dua birama
        tambah(_pad(freqs, bar * 2), pos)
        # Bass tiap ketukan
        for b in range(8):
            t0 = pos + b * beat
            if t0 >= dur:
                break
            tt = _t(beat * 0.9)
            env = np.exp(-tt * 3.2)
            s = np.sin(2 * np.pi * bass * tt) * env * 0.16
            tambah(s.astype(np.float32), t0)
        # Arpeggio nada kedelapan
        pola = [0, 2, 1, 3, 2, 4 % len(freqs), 1, 3]
        for k in range(16):
            t0 = pos + k * beat / 2
            if t0 >= dur:
                break
            f = freqs[pola[k % len(pola)] % len(freqs)] * 2
            tambah(_pluck(f, 0.55, amp=0.075), t0)
        # Ketukan: kick di 1 & 3, hi-hat di ketukan ganjil, clap di 2 & 4 (setelah 4 birama)
        for b in range(4):
            t0 = pos + b * beat
            if t0 >= dur:
                break
            if b in (0, 2):
                tt = _t(0.28)
                f = np.linspace(90, 42, len(tt))
                s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 16) * 0.3
                tambah(s.astype(np.float32), t0)
            else:
                rng = np.random.default_rng(7 + birama)
                tt = _t(0.18)
                s = rng.normal(0, 1, len(tt)) * np.exp(-tt * 26) * 0.055
                tambah(s.astype(np.float32), t0)
        for k in range(8):
            t0 = pos + k * beat / 2 + beat / 4
            if t0 >= dur:
                break
            rng = np.random.default_rng(31 + birama * 9 + k)
            tt = _t(0.05)
            s = rng.normal(0, 1, len(tt)) * np.exp(-tt * 90) * 0.035
            tambah(s.astype(np.float32), t0)
        pos += bar * 2
        birama += 2

    # Redam harmonisa tinggi agar tidak menusuk di speaker HP.
    buf = _lowpass(buf, 5200).astype(np.float32)

    # Stereo: kanan sedikit tertunda untuk kesan lebar.
    kanan = np.copy(buf)
    d = int(0.011 * SR)
    kanan[d:] = buf[:-d]
    stereo = np.stack([buf, 0.92 * kanan], axis=1)
    puncak = np.max(np.abs(stereo)) or 1
    return (stereo / puncak * 0.85).astype(np.float32)


def buat_sfx(kind, dur=0.6):
    n = int(SR * dur)
    if kind == "whoosh":
        rng = np.random.default_rng(11)
        x = rng.normal(0, 1, n)
        # Sederhana: selubung naik-turun + lowpass berubah.
        t = np.linspace(0, 1, n)
        env = np.sin(np.pi * t) ** 2
        x = _lowpass(x, 900) * env * 0.35
    elif kind == "chime":
        t = _t(dur)
        x = (np.sin(2 * np.pi * 880 * t) + 0.6 * np.sin(2 * np.pi * 1320 * t) +
             0.35 * np.sin(2 * np.pi * 1760 * t)) * np.exp(-t * 4.5) * 0.22
    elif kind == "click":
        t = _t(0.09)
        x = np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 70) * 0.16
    elif kind == "riser":
        t = _t(dur)
        f = np.linspace(180, 1200, len(t))
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / dur) ** 2 * 0.12
    else:
        x = np.zeros(n)
    return np.stack([x, x], axis=1).astype(np.float32)


def tulis_wav(jalur, stereo):
    data = np.clip(stereo, -1, 1)
    pcm = (data * 32767).astype(np.int16)
    with wave.open(jalur, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
