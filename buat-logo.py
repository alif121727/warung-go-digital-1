#!/usr/bin/env python3
"""Membuat logo Warung Go Digital — oren dominan, dengan hitam dan putih.

Gagasan lambang: **warung yang omzetnya menembus atap**. Satu tenda warung
bergelombang, satu papan jendela putih, dan satu panah oren yang naik dari
papan itu lalu menembus tenda. Bentuknya membawa tiga arti sekaligus: warung
(tenda + konter), digital (papan sebagai layar), dan hasil (panah naik).

Kenapa berubah dari lambang lama (ponsel + pola QR + cincin): pada 16–32 px
cincin, tiang, dan pola QR saling menumpuk sehingga lambang terbaca sebagai
gumpalan. Versi baru hanya memakai empat bentuk besar — tenda, konter, papan,
panah — jadi tetap terbaca di favicon, ikon aplikasi, dan bilah atas.

Hasil (di `warung-go-digital/logo/`):

    logo-lambang.svg            lambang utama, lencana oren
    logo-lambang-hitam.svg      lencana hitam
    logo-lambang-putih.svg      lencana putih
    lambang-oren.svg            warung oren tanpa lencana (latar terang)
    lambang-putih.svg           warung putih tanpa lencana (latar gelap)
    lambang-hitam.svg           warung hitam tanpa lencana (latar terang)
    logo-utama.svg              kunci horizontal, latar terang
    logo-utama-gelap.svg        kunci horizontal, latar gelap
    logo-utama-putih.svg        kunci horizontal, latar putih
    logo-tumpuk.svg             kunci bertumpuk, latar terang
    logo-tumpuk-gelap.svg       kunci bertumpuk, latar gelap
    logo-mono-hitam.svg         satu warna, hitam (cetak/watermark)
    logo-mono-putih.svg         satu warna, putih
    lambang-bilah.svg           lambang mandiri untuk bilah atas situs
    favicon.svg, favicon.ico
    png/…                       ekspor PNG untuk app icon, Play Store, dokumen

Selain menulis aset, skrip ini menyegarkan lambang inline di berkas HTML
(blok di antara `<!--LAMBANG:MULAI-->` dan `<!--LAMBANG:AKHIR-->`) supaya
header situs dan header aplikasi selalu memakai bentuk yang sama.

Semua teks diubah jadi kurva memakai font merek (Bricolage Grotesque untuk
"Warung", JetBrains Mono untuk "GO DIGITAL"), jadi SVG-nya mandiri — tidak
bergantung pada font yang terpasang di perangkat pembaca.

Jalankan:  python3 buat-logo.py
Perlu:     pip install fonttools pillow playwright
           Chromium di /usr/bin/chromium (dipakai untuk meraster PNG)
"""

from __future__ import annotations

import pathlib
import re
import shutil
import sys
import urllib.request

try:
    from PIL import Image
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    from fontTools.pens.svgPathPen import SVGPathPen
    from playwright.sync_api import sync_playwright
except ImportError as e:  # pragma: no cover
    sys.exit(f"Kurang pustaka: {e}. Jalankan: pip install fonttools pillow playwright")

AKAR = pathlib.Path(__file__).resolve().parent
KELUARAN = AKAR / "warung-go-digital" / "logo"
PNG = KELUARAN / "png"
FONT_CACHE = AKAR / ".cache" / "font-logo"
CHROMIUM = "/usr/bin/chromium"

# ── palet: oren (utama), hitam, putih ───────────────────────
OREN_TERANG = "#ffc061"
OREN = "#f7871b"
OREN_TUA = "#d95c07"
HITAM = "#111111"          # netral; bukan #0e100f yang berona hijau
PUTIH = "#ffffff"

PETAK = 100.0
TENDA_X0, TENDA_X1 = 12.0, 88.0      # tepi kiri/kanan tenda
TENDA_ATAS, TENDA_BAWAH = 16.0, 34.0  # puncak atap dan garis dasar tenda
GELOMBANG_TURUN = 6.5                  # dalamnya gelombang tenda
SCALLOP_N = 3                          # tiga gelombang — cukup besar di 16 px
KONTER_X, KONTER_W = 12.0, 76.0
KONTER_Y, KONTER_H = 74.0, 9.0
JENDELA_X0, JENDELA_Y0 = 21.0, 43.0
JENDELA_X1, JENDELA_Y1 = 79.0, 71.0
JENDELA_R = 5.0
GARIS = 3.4                            # tebal garis dalam petak 100
PANAH_TEBAL = 7.4
PANAH_TITIK = (31.0, 65.0)
PANAH_JEJAK = ((31.0, 65.0), (43.0, 52.0), (52.0, 58.0), (68.0, 34.0))


def _busur_gelombang(x0: float, x1: float, n: int, r: float,
                     ry: float | None = None) -> str:
    """Busur bergelombang (scallop) dari x0 ke x1, menggantung ke bawah.

    Dipanggil sebagai (kanan, kiri, …), jadi `lebar` bernilai negatif dan
    busurnya berjalan ke kiri. Sweep 1 membuatnya melengkung ke bawah.
    """
    lebar = (x1 - x0) / n
    ry = r if ry is None else ry
    return "".join(f" a{r:.2f} {ry:.2f} 0 0 1 {lebar:.2f} 0" for _ in range(n))


def _tenda() -> str:
    return (f'M{TENDA_X0:g} {TENDA_BAWAH:g} V{TENDA_ATAS:g} H{TENDA_X1:g} '
            f'V{TENDA_BAWAH:g}'
            + _busur_gelombang(TENDA_X1, TENDA_X0, SCALLOP_N,
                               (TENDA_X1 - TENDA_X0) / (2 * SCALLOP_N),
                               GELOMBANG_TURUN) + ' Z')


def _panah(warna: str, tebal: float = PANAH_TEBAL, kelas: str = "") -> str:
    """Panah omzet: satu garis naik, ujung panah, dan titik awal.

    Ujungnya sengaja keluar dari papan jendela dan masuk ke tenda, supaya
    terbaca sebagai "tumbuh menembus atap", bukan sekadar grafik di dalam kotak.
    """
    atribut = f' class="{kelas}"' if kelas else ""
    x, y = PANAH_JEJAK[-1]
    d = "M" + " L".join(f"{px:g} {py:g}" for px, py in PANAH_JEJAK)
    return (f'<path{atribut} d="{d}" fill="none" stroke="{warna}" '
            f'stroke-width="{tebal:g}" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path{atribut} d="M{x - 11:g} {y:g} H{x:g} V{y + 11:g}" fill="none" '
            f'stroke="{warna}" stroke-width="{tebal:g}" stroke-linecap="round" '
            f'stroke-linejoin="round"/>'
            f'<circle{atribut} cx="{PANAH_TITIK[0]:g}" cy="{PANAH_TITIK[1]:g}" '
            f'r="{tebal * 0.82:.2f}" fill="{warna}"/>')


def _bentuk(struktur: str, isi: str = "none", garis: str = HITAM,
            bingkai: bool = True) -> str:
    """Tenda, konter, dan papan jendela — tanpa panah."""
    W = (f'stroke="{garis}" stroke-width="{GARIS:g}" stroke-linejoin="round" '
         f'stroke-linecap="round"')
    isi_atribut = f'fill="{isi}"' if isi and isi != "none" else 'fill="none"'
    papan = ""
    if bingkai:
        papan = (f'<rect x="{JENDELA_X0:g}" y="{JENDELA_Y0:g}" '
                 f'width="{JENDELA_X1 - JENDELA_X0:g}" '
                 f'height="{JENDELA_Y1 - JENDELA_Y0:g}" rx="{JENDELA_R:g}" '
                 f'{isi_atribut} {W}/>')
    return (f'<path d="{_tenda()}" fill="{struktur}" {W}/>'
            f'<rect x="{KONTER_X:g}" y="{KONTER_Y:g}" width="{KONTER_W:g}" '
            f'height="{KONTER_H:g}" rx="3" fill="{struktur}" {W}/>'
            + papan)


FONT_BRICOLAGE = ("https://github.com/google/fonts/raw/main/ofl/bricolagegrotesque/"
                  "BricolageGrotesque%5Bopsz%2Cwdth%2Cwght%5D.ttf")
FONT_JETBRAINS = ("https://github.com/google/fonts/raw/main/ofl/jetbrainsmono/"
                  "JetBrainsMono%5Bwght%5D.ttf")


def ambil_font(url: str, nama: str) -> pathlib.Path:
    FONT_CACHE.mkdir(parents=True, exist_ok=True)
    tujuan = FONT_CACHE / nama
    if not tujuan.exists():
        print(f"  mengunduh {nama} …")
        with urllib.request.urlopen(url) as r, open(tujuan, "wb") as f:
            shutil.copyfileobj(r, f)
    return tujuan


def muat_font(path: pathlib.Path, lokasi: dict):
    f = TTFont(path)
    return instancer.instantiateVariableFont(f, lokasi) if "fvar" in f else f


def lebar_teks(font, teks: str) -> float:
    cmap, hmtx = font.getBestCmap(), font["hmtx"]
    return sum(hmtx[cmap[ord(c)]][0] for c in teks if ord(c) in cmap)


def teks_ke_kurva(font, ukuran: float, x: float, baseline: float, isi: str,
                  warna: str, spasi: float = 0) -> str:
    """Ubah teks jadi kurva SVG (tanpa ketergantungan font)."""
    upem = font["head"].unitsPerEm
    s = ukuran / upem
    gs, cmap, hmtx = font.getGlyphSet(), font.getBestCmap(), font["hmtx"]
    bagian, pos = [], 0.0
    for c in isi:
        g = cmap.get(ord(c))
        if g is None:
            pos += ukuran * 0.3 + spasi
            continue
        pen = SVGPathPen(gs)
        gs[g].draw(pen)
        d = pen.getCommands()
        if d:
            bagian.append(f'<path transform="translate({x + pos * s:.2f} {baseline:.2f}) '
                          f'scale({s:.5f} {-s:.5f})" d="{d}"/>')
        pos += hmtx[g][0] + spasi / s
    return f'<g fill="{warna}">{"".join(bagian)}</g>'


def lambang(cx, cy, sisi, struktur=HITAM, isi=PUTIH, tanda=OREN,
            garis=HITAM, bingkai=True, kelas="") -> str:
    """Warung + panah omzet, digambar dalam petak 100 lalu dipusatkan di (cx, cy).

    `sisi` adalah panjang sisi kotak 100 yang dipetakan; satu angka mengatur
    besar-kecilnya tanpa membuat bentuknya gepeng. `isi="none"` membuat papan
    jendela tembus pandang (dipakai varian satu warna).
    """
    s = sisi / PETAK
    ox, oy = cx - PETAK * s / 2, cy - PETAK * s / 2
    tr = f"translate({ox:.2f} {oy:.2f}) scale({s:.5f})"
    return (f'<g transform="{tr}">{_bentuk(struktur, isi, garis, bingkai)}'
            f'{_panah(tanda, kelas=kelas)}</g>')


def bungkus(w: float, h: float, isi: str) -> str:
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" '
            f'width="{w:.0f}" height="{h:.0f}" role="img" aria-label="Warung Go Digital">'
            f'{isi}</svg>')


def ukur_isi(isi: str, cw: int, ch: int):
    """Ukur kotak isi dengan merender, supaya viewBox bisa dirapatkan."""
    html = (f'<!doctype html><meta charset="utf-8"><style>*{{margin:0;padding:0}}'
            f'html,body{{background:transparent}}</style>{bungkus(cw, ch, isi)}')
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROMIUM, args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": cw, "height": ch})
        pg.set_content(html)
        pg.locator("svg").first.screenshot(path="/tmp/_ukur.png", omit_background=True)
        b.close()
    im = Image.open("/tmp/_ukur.png").convert("RGBA")
    px = im.load()
    W, H = im.size
    xs = [x for y in range(H) for x in range(W) if px[x, y][3] > 12]
    ys = [y for y in range(H) for x in range(W) if px[x, y][3] > 12]
    return min(xs), min(ys), max(xs) + 1, max(ys) + 1


def rapatkan(isi: str, cw: int, ch: int, latar: str | None = None, pad: int = 8) -> str:
    x0, y0, x1, y1 = ukur_isi(isi, cw, ch)
    w, h = x1 - x0 + 2 * pad, y1 - y0 + 2 * pad
    dalam = f'<g transform="translate({pad - x0:.2f} {pad - y0:.2f})">{isi}</g>'
    if latar:
        dalam = f'<rect width="{w:.0f}" height="{h:.0f}" fill="{latar}"/>' + dalam
    return bungkus(w, h, dalam)


def lencana_lambang(ukuran=512, sudut=112, latar=OREN, rel=0.92, uid="L",
                    **warna) -> str:
    """Lambang dalam lencana bersudut membulat — untuk ikon dan avatar."""
    isi = f'<rect width="{ukuran}" height="{ukuran}" rx="{sudut}" fill="{latar}"/>'
    isi += lambang(ukuran / 2, ukuran / 2, ukuran * rel, **warna)
    return bungkus(ukuran, ukuran, isi)


def lambang_telanjang(struktur=OREN, isi=PUTIH, tanda=OREN_TUA, garis=HITAM,
                      bingkai=True, uid="T", **warna) -> str:
    """Lambang tanpa lencana, dipangkas rapat — untuk latar apa pun."""
    kanvas = 512
    isi_lambang = lambang(kanvas / 2, kanvas / 2, kanvas * 0.96, struktur, isi,
                          tanda, garis, bingkai, **warna)
    return rapatkan(isi_lambang, kanvas, kanvas)


def _lencana_di(cx: float, cy: float, sisi: float, **warna) -> str:
    """Lencana oren berisi lambang, dipakai kunci merek."""
    return (f'<rect x="{cx - sisi / 2:.2f}" y="{cy - sisi / 2:.2f}" '
            f'width="{sisi:g}" height="{sisi:g}" rx="{sisi * 0.22:.2f}" '
            f'fill="{OREN}"/>'
            + lambang(cx, cy, sisi * 0.9, **warna))


def kunci(latar=None, tumpuk=False, uid="L", tinta=HITAM, aksen=OREN_TUA,
          **warna) -> str:
    """Kunci merek: lencana lambang + "Warung" + "GO DIGITAL".

    Lencana selalu oren, jadi kunci tetap utuh di latar terang maupun gelap;
    `tinta` hanya mengatur warna tulisan.
    """
    warna_lambang = {"struktur": HITAM, "isi": PUTIH, "tanda": OREN}
    warna_lambang.update(warna)
    if not tumpuk:
        TL, U1, U2, BL = 150, 132, 40, 52
        x1 = 60 + TL + 52
        lt1 = lebar_teks(FONT_B, "Warung") / 1000 * U1
        lt2 = lebar_teks(FONT_M, "GO DIGITAL") / 1000 * U2 + 9 * 5
        tt = U1 * 0.72 + BL + U2 * 0.28
        tengah = 60 + max(TL, tt) / 2
        b1 = tengah + tt / 2 - (BL + U2 * 0.28)
        isi = _lencana_di(60 + TL / 2, tengah, TL, **warna_lambang)
        isi += teks_ke_kurva(FONT_B, U1, x1, b1, "Warung", tinta)
        isi += teks_ke_kurva(FONT_M, U2, x1 + 3, b1 + BL, "GO DIGITAL", aksen, spasi=5)
        return rapatkan(isi, 1500, 1500, latar)
    TL, U1, U2, BL = 200, 150, 44, 58
    lt1 = lebar_teks(FONT_B, "Warung") / 1000 * U1
    lt2 = lebar_teks(FONT_M, "GO DIGITAL") / 1000 * U2 + 9 * 5
    pusat = 60 + max(TL, lt1, lt2) / 2
    b1 = 60 + TL + 72 + U1 * 0.72
    isi = _lencana_di(pusat, 60 + TL / 2, TL, **warna_lambang)
    isi += teks_ke_kurva(FONT_B, U1, pusat - lt1 / 2, b1, "Warung", tinta)
    isi += teks_ke_kurva(FONT_M, U2, pusat - lt2 / 2, b1 + BL, "GO DIGITAL", aksen, spasi=5)
    return rapatkan(isi, 1500, 1400, latar)


def mono(warna, latar=None, ukuran=512, rel=0.78, uid="mono") -> str:
    """Satu warna: siluet warung utuh, panah dicetak dengan warna latar.

    Dipakai untuk cetak satu warna, cap, bordir, dan tanda air — tempat warna
    kedua tidak tersedia. Papan dipisahkan dari tenda oleh garis setebal latar,
    dan panah digambar dengan warna latar, jadi arahnya tetap terbaca tanpa
    menambah tinta kedua.
    """
    sisi = ukuran * rel
    s = sisi / PETAK
    ox = oy = ukuran / 2 - sisi / 2
    tr = f"translate({ox:.2f} {oy:.2f}) scale({s:.5f})"
    latar_panah = latar or PUTIH
    papan = (f'<rect x="{JENDELA_X0:g}" y="{JENDELA_Y0:g}" '
             f'width="{JENDELA_X1 - JENDELA_X0:g}" height="{JENDELA_Y1 - JENDELA_Y0:g}" '
             f'rx="{JENDELA_R:g}" fill="{warna}" stroke="{latar_panah}" '
             f'stroke-width="{GARIS:g}"/>')
    bentuk = (f'<path d="{_tenda()}" fill="{warna}"/>'
              f'<rect x="{KONTER_X:g}" y="{KONTER_Y:g}" width="{KONTER_W:g}" '
              f'height="{KONTER_H:g}" rx="3" fill="{warna}"/>'
              + papan)
    isi = f'<rect width="{ukuran}" height="{ukuran}" rx="112" fill="{latar}"/>' if latar else ""
    isi += f'<g transform="{tr}">{bentuk}{_panah(latar_panah)}</g>'
    return bungkus(ukuran, ukuran, isi)


def lambang_bilah() -> str:
    """Lambang untuk bilah atas situs dan header aplikasi.

    Memakai lambang penuh yang sama dengan ikon aplikasi, hanya diperbesar
    sedikit di dalam petak 100 (rel 0.94) agar tepi lencana tetap terlihat.
    Lencana oren sudah termasuk di dalam SVG, jadi warnanya sama di tema terang
    maupun gelap. Berkas inilah yang disalin ke HTML oleh
    `sinkron_lambang_html()`.
    """
    return lencana_lambang(ukuran=100, sudut=22, rel=0.94, uid="bilah")


# ── sinkron lambang inline di HTML ──────────────────────────
HTML_LAMBANG = (
    "warung-go-digital/index.html",
    "warung-go-digital/pemilik/index.html",
    "warung-go-digital/admin/index.html",
    "warung-go-digital/app/index.html",
)
POLA_LAMBANG = re.compile(r"(<!--LAMBANG:MULAI-->).*?(<!--LAMBANG:AKHIR-->)", re.S)


def sinkron_lambang_html(svg: str) -> int:
    """Ganti isi blok lambang di HTML dengan lambang mandiri yang baru.

    Bentuknya identik di semua berkas dan tidak memakai `id`, jadi aman
    ditempel beberapa kali dalam satu halaman.
    """
    jumlah = 0
    for nama in HTML_LAMBANG:
        berkas = AKAR / nama
        if not berkas.exists():
            continue
        teks = berkas.read_text(encoding="utf-8")
        baru, n = POLA_LAMBANG.subn(lambda m: f"{m.group(1)}{svg}{m.group(2)}", teks)
        if n and baru != teks:
            berkas.write_text(baru, encoding="utf-8")
            print(f"  inline/{nama}: {n} lambang")
        jumlah += n
    return jumlah


def ukuran_viewbox(svg: str):
    v = re.search(r'viewBox="([\d.\- ]+)"', svg).group(1).split()
    return float(v[2]), float(v[3])


def raster(svg: str, tujuan: pathlib.Path, lebar: int, tinggi: int | None = None):
    w, h = ukuran_viewbox(svg)
    tinggi = tinggi or max(1, round(lebar * h / w))
    dipaksa = re.sub(r'(<svg[^>]*?)\s+width="[^"]*"\s+height="[^"]*"', r"\1", svg, count=1)
    dipaksa = dipaksa.replace("<svg", f'<svg style="width:{lebar}px;height:{tinggi}px;display:block"', 1)
    html = (f'<!doctype html><meta charset="utf-8"><style>*{{margin:0;padding:0}}'
            f'html,body{{background:transparent}}</style>{dipaksa}')
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROMIUM, args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": lebar, "height": tinggi})
        pg.set_content(html)
        pg.wait_for_timeout(60)
        pg.locator("svg").first.screenshot(path=str(tujuan), omit_background=True)
        b.close()
    im = Image.open(tujuan)
    if im.size != (lebar, tinggi):
        raise RuntimeError(f"{tujuan.name}: {im.size} != {(lebar, tinggi)}")


def main() -> None:
    global FONT_B, FONT_M
    KELUARAN.mkdir(parents=True, exist_ok=True)
    PNG.mkdir(parents=True, exist_ok=True)
    FONT_B = muat_font(ambil_font(FONT_BRICOLAGE, "bricolage.ttf"),
                       {"wght": 800, "opsz": 96, "wdth": 100})
    FONT_M = muat_font(ambil_font(FONT_JETBRAINS, "jetbrains.ttf"), {"wght": 700})

    svg = {
        # lambang berlencana — lencana oren, warung hitam, papan putih
        "logo-lambang.svg": lencana_lambang(uid="1"),
        "logo-lambang-hitam.svg": lencana_lambang(
            uid="2", latar=HITAM, struktur=OREN, isi=PUTIH, tanda=HITAM),
        "logo-lambang-putih.svg": lencana_lambang(
            uid="3", latar=PUTIH, struktur=OREN, isi=PUTIH, tanda=HITAM),
        # lambang telanjang
        "lambang-oren.svg": lambang_telanjang(OREN, OREN, HITAM, HITAM, True, "T1"),
        "lambang-putih.svg": lambang_telanjang(PUTIH, OREN, PUTIH, HITAM, True, "T2"),
        "lambang-hitam.svg": lambang_telanjang(HITAM, OREN, HITAM, HITAM, True, "T3"),
        # kunci merek
        "logo-utama.svg": kunci(uid="H1"),
        "logo-utama-gelap.svg": kunci(HITAM, uid="H2", tinta=PUTIH,
                                      aksen=OREN_TERANG),
        "logo-utama-putih.svg": kunci(PUTIH, uid="H3"),
        "logo-tumpuk.svg": kunci(tumpuk=True, uid="V1"),
        "logo-tumpuk-gelap.svg": kunci(HITAM, tumpuk=True, uid="V2", tinta=PUTIH,
                                       aksen=OREN_TERANG),
        # untuk bilah atas situs dan header aplikasi (juga disalin ke HTML)
        "lambang-bilah.svg": lambang_bilah(),
        # monokrom
        "logo-mono-hitam.svg": mono(HITAM),
        "logo-mono-putih.svg": mono(PUTIH, HITAM),
    }
    for nama, isi in svg.items():
        (KELUARAN / nama).write_text(isi)
        print(f"  svg/{nama}")

    sinkron_lambang_html(svg["lambang-bilah.svg"])

    # favicon: lambang penuh untuk 32 px ke atas, versi ringkas untuk 16 px
    (KELUARAN / "favicon.svg").write_text(svg["logo-lambang.svg"])
    for sisi in (16, 32, 48):
        raster(svg["logo-lambang.svg"], PNG / f"_fav{sisi}.png", sisi)
    Image.open(PNG / "_fav48.png").convert("RGBA").save(
        KELUARAN / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
    for sisi in (16, 32, 48):
        (PNG / f"_fav{sisi}.png").unlink()
    print("  favicon.svg, favicon.ico")

    # PNG
    rencana = [
        ("logo-lambang.svg", "logo-lambang-{n}.png", [1024, 512, 192, 128, 64, 32, 16]),
        ("logo-lambang-hitam.svg", "logo-lambang-hitam-512.png", [512]),
        ("logo-lambang-putih.svg", "logo-lambang-putih-512.png", [512]),
        ("lambang-oren.svg", "lambang-oren-{n}.png", [1024, 512, 256]),
        ("lambang-putih.svg", "lambang-putih-{n}.png", [512]),
        ("logo-utama.svg", "logo-utama-{n}.png", [1200, 600]),
        ("logo-utama-gelap.svg", "logo-utama-gelap-1200.png", [1200]),
        ("logo-utama-putih.svg", "logo-utama-putih-1200.png", [1200]),
        ("logo-tumpuk.svg", "logo-tumpuk-800.png", [800]),
        ("logo-tumpuk-gelap.svg", "logo-tumpuk-gelap-800.png", [800]),
        ("logo-mono-hitam.svg", "logo-mono-hitam-512.png", [512]),
        ("logo-mono-putih.svg", "logo-mono-putih-512.png", [512]),
    ]
    for sumber, pola, lebar_list in rencana:
        for n in lebar_list:
            nama = pola.format(n=n)
            raster(svg[sumber], PNG / nama, n)
            print(f"  png/{nama}")

    # ikon Android/iOS: latar penuh, isi diperkecil ke zona aman
    maskable = lencana_lambang(ukuran=512, sudut=0, rel=0.66, uid="M1")
    raster(maskable, PNG / "ikon-maskable-512.png", 512)
    raster(maskable, PNG / "apple-touch-icon.png", 180)
    print("  png/ikon-maskable-512.png, png/apple-touch-icon.png")

    # Lambang transparan (tanpa lencana) untuk ikon Android: lapisan depan ikon
    # adaptif, ikon bulat, dan splash. Papan jendela putih serta panah oren ikut
    # terbawa, jadi hasilnya sama dengan ikon web.
    transparan = bungkus(512, 512, lambang(256, 256, 512 * 0.9))
    raster(transparan, PNG / "lambang-android-512.png", 512)
    print("  png/lambang-android-512.png")

    print(f"\nSelesai. Aset di {KELUARAN.relative_to(AKAR)}/")


if __name__ == "__main__":
    main()
