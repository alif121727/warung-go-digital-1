#!/usr/bin/env python3
"""Uji halaman panduan web + tutorial pertama kali di aplikasi.

Menjaga:
  - panduan.html memuat gambar contoh, tanpa overflow di banyak lebar;
  - beranda menampilkan bagian #contoh dan tautan Panduan;
  - tutorial muncul otomatis di mode aplikasi (APK/PWA), bisa dilanjutkan,
    ditandai selesai, tidak muncul lagi, dan bisa dibuka dari Bantuan;
  - di peramban web biasa tutorial tidak muncul sendiri.
"""
import os
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from importlib import import_module

bantu = import_module("bantu-masuk")

B = "http://127.0.0.1:12000/warung-go-digital/"
hasil = []


def cek(nama, ok, bukti=""):
    hasil.append((nama, bool(ok), bukti))
    print(("  OK  " if ok else " GAGAL") + f"  {nama}" + (f"   [{bukti}]" if bukti and not ok else ""))


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])

        # ── Halaman panduan ─────────────────────────────────
        c = b.new_context(viewport={"width": 1440, "height": 900})
        pg = c.new_page()
        galat = []
        pg.on("pageerror", lambda e: galat.append("pageerror: " + str(e)))
        pg.on("console", lambda m: galat.append("console: " + m.text) if m.type == "error" else None)
        pg.goto(B + "panduan.html", wait_until="load")
        pg.wait_for_timeout(800)
        cek("panduan: judul tampil", "Cara pakai" in pg.inner_text("h1"))
        cek("panduan: tanpa galat JS", not galat, "; ".join(galat[:3]))
        cek("panduan: langkah cepat ada", pg.locator(".langkah").count() >= 6,
            str(pg.locator(".langkah").count()))
        cek("panduan: galeri punya 8 gambar", pg.locator(".galeri img").count() == 8,
            str(pg.locator(".galeri img").count()))

        for y in range(0, 14000, 700):
            pg.evaluate(f"window.scrollTo(0,{y})")
            pg.wait_for_timeout(40)
        pg.wait_for_timeout(700)
        rusak = pg.eval_on_selector_all("img", "a=>a.filter(x=>!x.complete||!x.naturalWidth).map(x=>x.getAttribute('src'))")
        cek("panduan: semua gambar termuat", not rusak, str(rusak[:3]))

        for w in (320, 360, 390, 600, 768, 900, 1024, 1280, 1440):
            pg.set_viewport_size({"width": w, "height": 900})
            pg.wait_for_timeout(80)
            cek(f"panduan: tidak geser samping {w}px",
                pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"),
                f"{pg.evaluate('document.documentElement.scrollWidth')}>{pg.evaluate('window.innerWidth')}")

        cek("panduan: tautan unduh ada", pg.locator('a[href="unduh.html"]').count() >= 1)
        cek("panduan: tautan panel pemilik ada", pg.locator('a[href="pemilik/"]').count() >= 1)
        cek("panduan: contoh tutorial ada", pg.locator('.tutor-contoh img').count() == 1)
        c.close()

        # ── Beranda: bagian contoh + menu panduan ───────────
        c = b.new_context(viewport={"width": 1440, "height": 900})
        pg = c.new_page()
        pg.goto(B + "index.html", wait_until="load")
        pg.wait_for_timeout(700)
        cek("beranda: bagian #contoh ada", pg.locator("#contoh").count() == 1)
        cek("beranda: contoh punya 3 gambar", pg.locator("#contoh img").count() == 3)
        cek("beranda: menu Panduan ada", pg.locator('.situs-side__nav a[href="panduan.html"]').count() == 1)
        c.close()

        # ── Tutorial otomatis di mode aplikasi ──────────────
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        pg = c.new_page()
        pg.add_init_script("window.Capacitor={isNativePlatform:()=>true,Plugins:{}}")
        pg.goto(B + "pemilik/", wait_until="load")
        pg.wait_for_timeout(500)
        bantu.masuk_cepat(pg, "pemilik")
        pg.wait_for_timeout(1700)
        cek("tutorial: muncul otomatis setelah masuk", pg.locator("#modal.open").count() == 1)
        cek("tutorial: langkah pertama benar", "Lengkapi data warung" in pg.inner_text("#modal"),
            pg.inner_text("#modal")[:80])

        pg.click("[data-tutor-lanjut]")
        pg.wait_for_timeout(200)
        cek("tutorial: tombol Lanjut bekerja", "Tambahkan menu" in pg.inner_text("#modal"))
        for _ in range(3):
            pg.click("[data-tutor-lanjut]")
            pg.wait_for_timeout(150)
        cek("tutorial: langkah terakhir tampil", "Kirim laporan" in pg.inner_text("#modal"))
        pg.click("[data-tutor-selesai]")
        pg.wait_for_timeout(350)
        cek("tutorial: tersimpan setelah selesai",
            pg.evaluate("!!localStorage.getItem('wgd-tutorial-pemilik-v1')"))
        cek("tutorial: modal tertutup", pg.locator("#modal.open").count() == 0)

        pg.reload(wait_until="load")
        pg.wait_for_timeout(1600)
        cek("tutorial: tidak muncul lagi setelah selesai", pg.locator("#modal.open").count() == 0)

        pg.click("#btnBantuan")
        pg.wait_for_timeout(250)
        cek("bantuan: panel terbuka", pg.locator("#modal.open").count() == 1)
        cek("bantuan: tombol tutorial ada", pg.locator("#tutorBuka").count() == 1)
        pg.click("#tutorBuka")
        pg.wait_for_timeout(250)
        cek("bantuan: tutorial bisa dibuka ulang", pg.locator(".tutor").count() == 1)
        c.close()

        # ── Tutorial pengelola dari tombol Bantuan ──────────
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        pg = c.new_page()
        pg.goto(B + "admin/", wait_until="load")
        pg.wait_for_timeout(500)
        bantu.masuk_cepat(pg, "pengelola")
        pg.wait_for_timeout(900)
        pg.click("#btnBantuan")
        pg.wait_for_timeout(250)
        pg.click("#tutorBuka")
        pg.wait_for_timeout(250)
        cek("tutorial pengelola: judul benar", "Panduan pengelola" in pg.inner_text("#modal"),
            pg.inner_text("#modal")[:80])
        cek("tutorial pengelola: langkah pertama benar", "Impor laporan" in pg.inner_text("#modal"))
        c.close()

        # ── Peramban biasa: tidak muncul sendiri ────────────
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        pg = c.new_page()
        pg.goto(B + "pemilik/", wait_until="load")
        pg.wait_for_timeout(500)
        bantu.masuk_cepat(pg, "pemilik")
        pg.wait_for_timeout(1500)
        cek("web biasa: tutorial tidak muncul sendiri", pg.locator("#modal.open").count() == 0)
        c.close()

        b.close()

    lulus = sum(1 for _, ok, _ in hasil if ok)
    print(f"\n{lulus}/{len(hasil)} uji lulus")
    return 0 if lulus == len(hasil) else 1


if __name__ == "__main__":
    raise SystemExit(main())
