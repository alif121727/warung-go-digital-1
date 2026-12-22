#!/usr/bin/env python3
"""Uji halaman direktori publik (jelajah.html).

Manifest asli di menu/index.json sengaja kosong. Untuk menguji rendering,
uji menyuntikkan manifest contoh lewat route interception — bukan dengan
menaruh data contoh di repositori.
"""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
B = "http://localhost:12000/warung-go-digital/"
lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<56} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<56} {bukti}")


CONTOH = {"versi": 1, "warung": [
    {"id": "w-a", "nama": "Warung Bu Sari", "kategori": "Makanan",
     "alamat": "Jl. Mawar 1", "layanan": ["makan", "bungkus"],
     "jam": {"buka": "08:00", "tutup": "21:00"}},
    {"id": "w-b", "nama": "Kopi Sela", "kategori": "Minuman",
     "alamat": "Jl. Melati 2", "layanan": ["bungkus", "antar"],
     "jam": {"buka": "10:00", "tutup": "22:00"}},
    {"id": "w-c", "nama": "<img src=x onerror=alert(1)>", "kategori": "Makanan",
     "alamat": "Jl. Kenanga 3"},
]}


def buka(b, manifes=None, lebar=390):
    c = b.new_context(viewport={"width": lebar, "height": 844})
    pg = c.new_page()
    galat = []
    pg.on("console", lambda m: galat.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: galat.append(str(e)))
    pg.on("dialog", lambda d: (galat.append("dialog"), d.dismiss()))
    if manifes is not None:
        pg.route("**/menu/index.json", lambda r: r.fulfill(
            status=200, content_type="application/json", body=json.dumps(manifes)))
    pg.goto(B + "jelajah.html", wait_until="load")
    pg.wait_for_timeout(400)
    return c, pg, galat


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])

        # 1. Manifest asli kosong → empty state jujur
        c, pg, galat = buka(b)
        cek("kosong: tanpa galat konsol", not galat, galat[:1])
        cek("kosong: H1 memuat janji merek", "Warung lokal" in pg.inner_text("h1"))
        cek("kosong: empty state tampil", "Belum ada warung" in pg.inner_text("#kosong"))
        cek("kosong: hitungan 0", pg.inner_text("#hitung").strip() == "0 warung")
        cek("kosong: tidak ada kartu", pg.locator(".kartu").count() == 0)
        cek("kosong: CTA daftar ada", pg.locator("#kosong a[href*='kontak']").count() == 1)
        c.close()

        # 2. Manifest contoh → kartu, saring, cari
        c, pg, galat = buka(b, CONTOH)
        cek("data: tiga kartu tampil", pg.locator(".kartu").count() == 3)
        cek("data: hitungan 3", "3 warung" in pg.inner_text("#hitung"))
        cek("data: nama warung tampil", "Warung Bu Sari" in pg.inner_text("#daftar"))
        cek("data: tautan menu benar",
            pg.locator(".kartu").first.get_attribute("href").endswith("app/menu.html?w=w-a"))
        cek("data: badge layanan tampil", "Bawa pulang" in pg.inner_text("#daftar"))
        cek("data: jam kosong tidak dikarang", "Jam belum diisi" in pg.inner_text("#daftar"))
        cek("data: tanpa galat konsol", not galat, galat[:1])

        pg.fill("#cari", "kopi")
        pg.wait_for_timeout(150)
        cek("cari: menyaring ke 1 kartu", pg.locator(".kartu").count() == 1)
        cek("cari: hasil benar", "Kopi Sela" in pg.inner_text("#daftar"))

        pg.fill("#cari", "zzz")
        pg.wait_for_timeout(150)
        cek("cari: kosong menampilkan saran", "Tidak ada warung" in pg.inner_text("#kosong"))
        pg.click("#bersihkan")
        pg.wait_for_timeout(150)
        cek("cari: bersihkan memulihkan 3", pg.locator(".kartu").count() == 3)

        pg.click("#chips button[data-kategori='Minuman']")
        pg.wait_for_timeout(150)
        cek("saring: kategori Minuman → 1", pg.locator(".kartu").count() == 1)
        pg.click("#chips button[data-kategori='Semua']")
        pg.wait_for_timeout(150)
        cek("saring: Semua memulihkan 3", pg.locator(".kartu").count() == 3)

        # 3. XSS pada nama warung dari manifest
        pg.fill("#cari", "img")
        pg.wait_for_timeout(150)
        cek("xss: nama dirender sebagai teks", pg.locator("#daftar img").count() == 0)
        cek("xss: tidak ada dialog alert", "dialog" not in galat, galat[:1])
        c.close()

        # 4. Tata letak & aksesibilitas
        for lebar in (320, 390, 768, 1440):
            c, pg, galat = buka(b, CONTOH, lebar)
            geser = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            cek(f"tata letak {lebar}px: tanpa geser samping", geser <= 0, geser)
            c.close()
        c, pg, _ = buka(b, CONTOH)
        cek("a11y: input punya label", pg.get_attribute("#cari", "aria-label") == "Cari warung")
        cek("a11y: chip punya aria-pressed", pg.locator("#chips button").first.get_attribute("aria-pressed") == "true")
        cek("a11y: satu H1", pg.locator("h1").count() == 1)
        c.close()

        # 5. Repositori tidak memuat warung contoh
        manifes = json.loads((ROOT / "warung-go-digital/menu/index.json").read_text(encoding="utf-8"))
        cek("repo: manifest direktori kosong", manifes.get("warung") == [], manifes.get("warung"))
        b.close()

    print(f"\n{lulus} lulus, {gagal} gagal")
    return 1 if gagal else 0


if __name__ == "__main__":
    sys.exit(main())
