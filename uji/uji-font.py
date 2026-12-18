#!/usr/bin/env python3
"""Uji huruf (font) yang disajikan sendiri.

Menjaga: tidak ada permintaan ke Google Fonts, semua keluarga termuat dari
berkas lokal, preload ada di halaman yang tepat, dan berkas WOFF2 sah.
"""
import sys, os, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright

B = "http://localhost:12000/warung-go-digital/"
AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITUS = os.path.join(AKAR, "warung-go-digital")
lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<56} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<56} {bukti}")


# ── statis: tidak ada rujukan Google Fonts ─────────────────
html = glob.glob(os.path.join(SITUS, "**", "*.html"), recursive=True)
css = glob.glob(os.path.join(SITUS, "**", "*.css"), recursive=True)
js = glob.glob(os.path.join(SITUS, "**", "*.js"), recursive=True)
rujukan = []
for f in html + css + js:
    isi = open(f, encoding="utf-8", errors="ignore").read()
    if "fonts.googleapis.com" in isi or "fonts.gstatic.com" in isi:
        rujukan.append(os.path.relpath(f, SITUS))
cek("statis: tidak ada rujukan Google Fonts", not rujukan, rujukan[:3])

berkas = sorted(glob.glob(os.path.join(SITUS, "font", "*.woff2")))
cek("statis: lima berkas WOFF2", len(berkas) == 5, [os.path.basename(x) for x in berkas])
sah = []
for f in berkas:
    with open(f, "rb") as fh:
        sah.append(fh.read(4) == b"wOF2")
cek("statis: semua berkas berformat WOFF2", all(sah) and len(sah) == 5, sah)
cek("statis: ukuran total di bawah 300 KB",
    sum(os.path.getsize(f) for f in berkas) < 300 * 1024,
    f"{round(sum(os.path.getsize(f) for f in berkas) / 1024)} KB")

lisensi = glob.glob(os.path.join(SITUS, "font", "OFL-*.txt"))
cek("statis: lisensi OFL disertakan", len(lisensi) == 4,
    [os.path.basename(x) for x in lisensi])

css_lokal = open(os.path.join(SITUS, "bersama", "font-lokal.css"), encoding="utf-8").read()
cek("statis: lima @font-face", css_lokal.count("@font-face") == 5)
cek("statis: font-display swap", css_lokal.count("font-display: swap") == 5)
cek("statis: memakai berkas lokal", "../font/" in css_lokal and "http" not in css_lokal)

HALAMAN = [
    # (jalur, preload yang diharapkan, keluarga yang dipakai)
    ("", "font/bricolage-grotesque-latin.woff2", ["Bricolage Grotesque", "Instrument Serif", "JetBrains Mono"]),
    ("unduh.html", "font/bricolage-grotesque-latin.woff2", ["Bricolage Grotesque", "Instrument Serif", "JetBrains Mono"]),
    ("privasi.html", "font/bricolage-grotesque-latin.woff2", ["Bricolage Grotesque", "JetBrains Mono"]),
    ("logo.html", "font/bricolage-grotesque-latin.woff2", ["Bricolage Grotesque", "JetBrains Mono"]),
    ("app/", "../font/inter-latin.woff2", ["Inter", "Bricolage Grotesque", "JetBrains Mono"]),
    ("app/menu.html", "../font/bricolage-grotesque-latin.woff2", ["Inter", "Bricolage Grotesque"]),
    ("pemilik/", "../font/inter-latin.woff2", ["Inter", "JetBrains Mono"]),
    ("admin/", "../font/inter-latin.woff2", ["Inter", "JetBrains Mono"]),
]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    c = b.new_context(viewport={"width": 390, "height": 844})

    for jalur, preload, keluarga in HALAMAN:
        pg = c.new_page()
        galat, luar, woff = [], [], []
        pg.on("pageerror", lambda e: galat.append(str(e)))
        pg.on("console", lambda m: galat.append(m.text) if m.type == "error" else None)
        pg.on("request", lambda r: luar.append(r.url) if not r.url.startswith("http://localhost:12000/") else None)
        pg.on("response", lambda r: woff.append((r.url, r.status)) if r.url.endswith(".woff2") else None)
        pg.goto(B + jalur, wait_until="load")
        pg.wait_for_timeout(700)

        hasil = pg.evaluate("""async (keluarga) => {
          await document.fonts.ready;
          const muat = await Promise.all(keluarga.map((k) => document.fonts.load('400 16px "' + k + '"')));
          const siap = {};
          for (const k of keluarga) siap[k] = document.fonts.check('400 16px "' + k + '"');
          const body = getComputedStyle(document.body).fontFamily;
          const preload = [...document.querySelectorAll('link[rel=preload][as=font]')].map((l) => l.getAttribute('href'));
          return { siap, body, preload, jumlah: document.fonts.size, muat: muat.map((m) => m.length) };
        }""", keluarga)

        nama = jalur or "index.html"
        cek(f"{nama}: keluarga termuat", all(hasil["siap"].values()), hasil["siap"])
        cek(f"{nama}: preload huruf utama", preload in hasil["preload"], hasil["preload"])
        cek(f"{nama}: tanpa permintaan keluar", not luar, luar[:2])
        cek(f"{nama}: WOFF2 lokal 200", bool(woff) and all(s == 200 for _, s in woff),
            [u.split("/")[-1] for u, _ in woff])
        cek(f"{nama}: tanpa galat JS", not galat, galat[:2])
        pg.close()

    # ── offline: huruf tetap tersedia setelah service worker aktif ──
    pg = c.new_page()
    pg.goto(B, wait_until="load")
    pg.wait_for_timeout(1500)
    pg.evaluate("async () => { if (navigator.serviceWorker) await navigator.serviceWorker.ready; }")
    pg.wait_for_timeout(1500)
    c.set_offline(True)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1200)
    hasil = pg.evaluate("""async () => {
      await document.fonts.ready;
      await document.fonts.load('400 16px "Bricolage Grotesque"');
      return document.fonts.check('400 16px "Bricolage Grotesque"');
    }""")
    cek("offline: huruf utama tetap termuat", hasil is True, hasil)
    c.set_offline(False)
    pg.close()
    b.close()

print("=" * 64)
print(f"HASIL FONT: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
