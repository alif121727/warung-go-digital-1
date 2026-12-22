#!/usr/bin/env python3
"""Uji huruf (font) yang disajikan sendiri.

Menjaga: tidak ada permintaan ke Google Fonts, semua keluarga termuat dari
berkas lokal, preload ada di halaman yang tepat, dan berkas WOFF2 sah.
"""
import sys, os, glob, subprocess, zipfile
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

sw = open(os.path.join(SITUS, "sw.js"), encoding="utf-8").read()
cek("statis: service worker punya versi", bool(__import__("re").search(r"wgd-v\d+", sw)))
cek("statis: lima huruf masuk cache inti",
    all(f"./font/{os.path.basename(f)}" in sw for f in berkas),
    [os.path.basename(f) for f in berkas])

siapkan = open(os.path.join(AKAR, "apk", "siapkan.mjs"), encoding="utf-8").read()
cek("statis: APK menyalin folder font", "'font'" in siapkan or '"font"' in siapkan)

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
        pg.on("response", lambda r: woff.append((r.url, r.status, (r.headers or {}).get("content-type", ""))) if r.url.endswith(".woff2") else None)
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
        cek(f"{nama}: WOFF2 lokal 200", bool(woff) and all(s == 200 for _, s, _ in woff),
            [u.split("/")[-1] for u, _, _ in woff])
        cek(f"{nama}: WOFF2 bukan HTML",
            all("text/html" not in ct for _, _, ct in woff),
            sorted({ct for _, _, ct in woff}))
        cek(f"{nama}: tanpa galat JS", not galat, galat[:2])
        pg.close()

    # ── isi berkas: empat bita pertama harus wOF2 ─────────
    pg = c.new_page()
    pg.goto(B, wait_until="load")
    pg.wait_for_timeout(600)
    awal = pg.evaluate("""async () => {
      const r = await fetch('font/inter-latin.woff2');
      const b = new Uint8Array(await r.arrayBuffer());
      return String.fromCharCode(...b.slice(0, 4));
    }""")
    cek("berkas: isi WOFF2 sah", awal == "wOF2", awal)
    pg.close()

    # ── cache inti: huruf ikut tersimpan, tidak membengkak ──
    pg = c.new_page()
    pg.goto(B, wait_until="load")
    pg.wait_for_timeout(1200)
    pg.evaluate("async () => { if (navigator.serviceWorker) await navigator.serviceWorker.ready; }")
    pg.wait_for_timeout(1500)
    isi = pg.evaluate("""async () => {
      const nama = await caches.keys();
      const inti = nama.find((k) => k.endsWith('-inti'));
      if (!inti) return { ada: false, nama };
      const c = await caches.open(inti);
      const req = await c.keys();
      const urls = req.map((r) => new URL(r.url).pathname);
      let byte = 0;
      for (const r of req) {
        const res = await c.match(r);
        if (res) byte += (await res.clone().arrayBuffer()).byteLength;
      }
      const font = urls.filter((u) => u.includes('/font/'));
      return { ada: true, inti, urls, byte, font, jumlah: urls.length };
    }""")
    cek("cache: cache inti ada", isi["ada"], isi.get("inti"))
    cek("cache: lima huruf tersimpan",
        len([u for u in isi.get("font", []) if u.endswith(".woff2")]) == 5,
        isi.get("font"))
    cek("cache: CSS huruf tersimpan",
        any(u.endswith("/bersama/font-lokal.css") for u in isi.get("urls", [])))
    cek("cache: inti tidak membengkak", isi.get("byte", 0) < 4 * 1024 * 1024,
        f"{round(isi.get('byte', 0) / 1024)} KB / {isi.get('jumlah')} berkas")

    # ── cache versi lama dibuang saat aktivasi ────────────
    dibuat = pg.evaluate("""async () => {
      await caches.open('wgd-v40-inti');
      await caches.open('wgd-v40-aset');
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.unregister();
      return (await caches.keys()).filter((k) => k.startsWith('wgd-v40')).length;
    }""")
    cek("cache lama: dibuat untuk uji", dibuat == 2, dibuat)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(900)
    pg.evaluate("async () => { if (navigator.serviceWorker) await navigator.serviceWorker.ready; }")
    pg.wait_for_timeout(1800)
    sisa = pg.evaluate("() => caches.keys()")
    cek("cache lama: dibuang saat aktivasi",
        not any(k.startswith("wgd-v40") for k in sisa), sisa)
    pg.close()

    # ── APK: seluruh huruf dan lisensi ikut disalin ───────
    apk = subprocess.run(["node", "apk/siapkan.mjs"], cwd=AKAR,
                         capture_output=True, text=True)
    cek("apk: siapkan.mjs berhasil", apk.returncode == 0, apk.stderr[-200:])
    apk_font = glob.glob(os.path.join(AKAR, "apk", "www", "font", "*.woff2"))
    cek("apk: lima huruf disalin", len(apk_font) == 5,
        [os.path.basename(f) for f in apk_font])
    apk_ofl = glob.glob(os.path.join(AKAR, "apk", "www", "font", "OFL-*.txt"))
    cek("apk: lisensi disalin", len(apk_ofl) == 4, len(apk_ofl))
    apk_html = open(os.path.join(AKAR, "apk", "www", "pemilik", "index.html"),
                    encoding="utf-8").read()
    cek("apk: halaman memuat CSS huruf", "../bersama/font-lokal.css" in apk_html)

    # ── paket ZIP: huruf dan lisensi ikut terdistribusi ───
    paket = subprocess.run([sys.executable, "buat-paket.py"], cwd=AKAR,
                           capture_output=True, text=True, timeout=240)
    cek("paket: buat-paket.py berhasil", paket.returncode == 0, paket.stderr[-200:])
    zpath = os.path.join(AKAR, "warung-go-digital-siap-pakai.zip")
    if os.path.exists(zpath):
        with zipfile.ZipFile(zpath) as z:
            nama_zip = z.namelist()
        cek("paket: lima huruf ikut",
            len([n for n in nama_zip if n.startswith("warung-go-digital/font/")
                 and n.endswith(".woff2")]) == 5)
        cek("paket: lisensi ikut",
            any(n.endswith("font/LISENSI.md") for n in nama_zip)
            and len([n for n in nama_zip if n.endswith(".txt")
                     and "/font/OFL-" in n]) == 4)
    else:
        cek("paket: ZIP terbentuk", False, zpath)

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
