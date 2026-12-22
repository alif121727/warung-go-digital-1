#!/usr/bin/env python3
"""Uji pengalaman pelanggan (app/menu.html): cari, saring, keranjang, checkout."""
import sys
from playwright.sync_api import sync_playwright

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


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        c = b.new_context(viewport={"width": 390, "height": 844})
        pg = c.new_page()
        galat = []
        pg.on("console", lambda m: galat.append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: galat.append(str(e)))

        pg.goto(B + "app/menu.html?w=wr-001", wait_until="load")
        pg.wait_for_timeout(300)
        # Kondisi awal aplikasi kosong: muat data contoh di perangkat uji.
        pg.evaluate("() => Store.muatContoh()")
        pg.reload(wait_until="load")
        pg.wait_for_selector("#isiMenu .item", timeout=8000)

        jumlahAwal = pg.locator("#isiMenu .item").count()
        cek("menu tampil", jumlahAwal > 0, jumlahAwal)
        cek("kotak cari ada", pg.locator("#cariMenu").count() == 1)
        cek("chip kategori ada", pg.locator("#saringKategori button").count() >= 2)
        cek("tanpa galat konsol", not galat, galat[:1])

        # ── Cari ───────────────────────────────────────────
        namaPertama = pg.locator("#isiMenu .item .item__nama").first.inner_text().split("·")[0].strip()
        kata = namaPertama.split()[0]
        pg.fill("#cariMenu", kata)
        pg.wait_for_timeout(200)
        jumlahCari = pg.locator("#isiMenu .item").count()
        cek("cari menyaring daftar", 0 < jumlahCari <= jumlahAwal, f"{kata}: {jumlahCari}/{jumlahAwal}")
        cek("cari: semua hasil memuat kata",
            all(kata.lower() in t.lower() for t in pg.locator("#isiMenu .item__nama").all_inner_texts()))

        pg.fill("#cariMenu", "zzzz-tidak-ada")
        pg.wait_for_timeout(200)
        cek("cari kosong: saran tampil", "Tidak ada menu" in pg.inner_text("#isiMenu"))
        pg.click("#bersihSaring")
        pg.wait_for_timeout(200)
        cek("bersihkan memulihkan daftar", pg.locator("#isiMenu .item").count() == jumlahAwal)

        # ── Saring kategori ────────────────────────────────
        chip = pg.locator("#saringKategori button").nth(1)
        label = chip.inner_text()
        chip.click()
        pg.wait_for_timeout(200)
        cek(f"saring {label}: chip aktif", chip.get_attribute("aria-pressed") == "true")
        cek(f"saring {label}: daftar tidak kosong", pg.locator("#isiMenu .item").count() > 0)
        pg.click("#saringKategori button[data-kategori='Semua']")
        pg.wait_for_timeout(200)
        cek("saring Semua: daftar penuh", pg.locator("#isiMenu .item").count() == jumlahAwal)

        # ── Keranjang bertahan ─────────────────────────────
        pg.locator("#isiMenu .item [data-tambah]").first.click()
        pg.wait_for_timeout(150)
        pg.locator("#isiMenu .item [data-tambah]").first.click()
        pg.wait_for_timeout(150)
        cek("keranjang: bilah tampil", pg.is_visible("#keranjangbar"))
        cek("keranjang: 2 item", pg.inner_text("#kbJumlah") == "2 item", pg.inner_text("#kbJumlah"))

        pg.reload(wait_until="load")
        pg.wait_for_selector("#isiMenu .item", timeout=8000)
        cek("keranjang bertahan setelah muat ulang", pg.is_visible("#keranjangbar"))
        cek("keranjang bertahan: 2 item", pg.inner_text("#kbJumlah") == "2 item", pg.inner_text("#kbJumlah"))

        # ── Checkout ───────────────────────────────────────
        pg.click("#kbBayar")
        pg.wait_for_timeout(250)
        cek("checkout: pilihan layanan ada", pg.locator("#layananPelanggan").count() == 1)
        opsi = pg.locator("#layananPelanggan option").all_inner_texts()
        cek("checkout: opsi layanan masuk akal", any("Makan" in x or "Bawa" in x for x in opsi), opsi)
        pg.select_option("#layananPelanggan", "bungkus")
        pg.fill("#namaPelanggan", "Rina Uji")
        pg.click("#btnPesan")
        pg.wait_for_timeout(500)
        cek("checkout: pesan terkirim/terantre", "Pesanan" in pg.inner_text("#tabBayar"))
        cek("checkout: keranjang dikosongkan", not pg.is_visible("#keranjangbar"))
        sisa = pg.evaluate("() => (JSON.parse(localStorage.getItem('wgd-keranjang-v1')||'{}')['wr-001']||{})")
        cek("checkout: keranjang tersimpan kosong", sisa == {}, sisa)

        # ── Status pesanan saya ────────────────────────────
        cek("status: kartu pesanan saya tampil", pg.locator("#kartuStatus").count() == 1)
        cek("status: pesanan lokal tercatat", "Belum terkirim" in pg.inner_text("#kartuStatus"), pg.inner_text("#kartuStatus")[:80])
        saya = pg.evaluate("() => JSON.parse(localStorage.getItem('wgd-pesanan-saya-v1')||'{}')['wr-001']||[]")
        cek("status: token tersimpan", bool(saya and saya[0].get("token")), saya[:1])
        cek("status: tombol perbarui ada", pg.locator("[data-cekstatus]").count() == 1)
        tinggi = pg.locator("[data-cekstatus]").first.bounding_box()["height"]
        cek("status: target sentuh >= 40px", tinggi >= 40, tinggi)

        # ── Tata letak ─────────────────────────────────────
        for lebar in (320, 390, 768):
            pg.set_viewport_size({"width": lebar, "height": 844})
            pg.wait_for_timeout(150)
            geser = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            cek(f"tata letak {lebar}px: tanpa geser samping", geser <= 0, geser)

        cek("tanpa galat konsol sepanjang alur", not galat, galat[:1])
        c.close()
        b.close()

    print(f"\n{lulus} lulus, {gagal} gagal")
    return 1 if gagal else 0


if __name__ == "__main__":
    sys.exit(main())
