#!/usr/bin/env python3
"""Tangkap layar halaman baru untuk dokumentasi redesign."""
import json
import os
from playwright.sync_api import sync_playwright

B = "http://localhost:12000/warung-go-digital/"
OUT = "reports/redesign"
FIXTURE = {"versi": 1, "warung": [
    {"id": "demo-a", "nama": "Warung Bu Sari", "kategori": "Makanan", "alamat": "Jl. Mawar 1",
     "layanan": ["makan", "bungkus"], "jam": {"buka": "08:00", "tutup": "21:00"}},
    {"id": "demo-b", "nama": "Kopi Sela", "kategori": "Minuman", "alamat": "Jl. Melati 2",
     "layanan": ["bungkus", "antar"], "jam": {"buka": "10:00", "tutup": "22:00"}},
]}


def main():
    os.makedirs(OUT, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])

        for nama, lebar, tinggi in (("mobile", 390, 844), ("desktop", 1440, 900)):
            c = b.new_context(viewport={"width": lebar, "height": tinggi})
            pg = c.new_page()
            pg.goto(B + "jelajah.html", wait_until="load")
            pg.wait_for_timeout(500)
            pg.screenshot(path=f"{OUT}/jelajah-kosong-{nama}.png", full_page=True)
            c.close()

        c = b.new_context(viewport={"width": 1440, "height": 900})
        pg = c.new_page()
        pg.route("**/menu/index.json", lambda r: r.fulfill(
            status=200, content_type="application/json", body=json.dumps(FIXTURE)))
        pg.goto(B + "jelajah.html", wait_until="load")
        pg.wait_for_timeout(500)
        pg.screenshot(path=f"{OUT}/jelajah-kartu-desktop.png", full_page=True)
        c.close()

        c = b.new_context(viewport={"width": 390, "height": 844})
        pg = c.new_page()
        pg.goto(B + "app/menu.html?w=wr-001", wait_until="load")
        pg.evaluate("() => Store.muatContoh()")
        pg.reload(wait_until="load")
        pg.wait_for_selector("#isiMenu .item")
        pg.wait_for_timeout(400)
        pg.screenshot(path=f"{OUT}/menu-cari-mobile.png", full_page=True)
        pg.locator("#isiMenu .item [data-tambah]").first.click()
        pg.click("#kbBayar")
        pg.wait_for_timeout(400)
        pg.screenshot(path=f"{OUT}/menu-checkout-mobile.png", full_page=True)
        c.close()
        b.close()
    print("tersimpan di", OUT)


if __name__ == "__main__":
    main()
