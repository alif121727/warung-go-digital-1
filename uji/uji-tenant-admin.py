#!/usr/bin/env python3
"""Uji tab Tenant SaaS di Panel Pengelola: muat, buat, salin kunci, hapus."""
import json, os, subprocess, sys, tempfile, time, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from importlib import import_module
from playwright.sync_api import sync_playwright

bantu = import_module("bantu-masuk")
B = "http://localhost:12000/warung-go-digital/"
PORT = 8798
SERVER = f"http://127.0.0.1:{PORT}"
lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<52} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<52} {bukti}")


tmp = tempfile.mkdtemp(prefix="wgd-tenant-admin-")
env = os.environ.copy()
env.update({"PORT": str(PORT), "DATA": os.path.join(tmp, "laporan.json"), "KUNCI_ADMIN": "admin-ui"})
proc = subprocess.Popen(["node", "sinkron/server.mjs"], env=env, cwd=".",
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(40):
        try:
            urllib.request.urlopen(SERVER + "/health", timeout=1)
            break
        except Exception:
            time.sleep(0.15)

    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        pg = c.new_page()
        galat = []
        pg.on("pageerror", lambda e: galat.append(str(e)))
        pg.on("console", lambda m: galat.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)

        pg.goto(B + "admin/", wait_until="load")
        pg.wait_for_timeout(900)
        bantu.masuk_cepat(pg, "pengelola")
        pg.wait_for_timeout(900)

        cek("tab Tenant tersedia", pg.locator('[data-tab="tenant"]').count() == 1)
        pg.click('[data-tab="tenant"]')
        pg.wait_for_timeout(500)
        cek("form tenant tampil", pg.locator("#t-alamat").count() == 1 and pg.locator("#t-buat").count() == 1)
        cek("daftar awal kosong", "Daftar belum dimuat" in pg.inner_text("#t-daftar"))

        pg.fill("#t-alamat", SERVER)
        pg.fill("#t-kunci", "admin-ui")
        pg.click("#t-muat")
        pg.wait_for_timeout(800)
        cek("kunci admin tidak masuk localStorage",
            pg.evaluate("() => !localStorage.getItem('wgd-tenant-admin-v1')"))
        cek("muat daftar kosong", "Belum ada tenant" in pg.inner_text("#t-daftar"))

        pg.fill("#t-nama", "Warung UI")
        pg.fill("#t-id", "warung-ui")
        pg.click("#t-buat")
        pg.wait_for_timeout(1400)
        isi_modal = pg.inner_text("#modal")
        cek("modal kunci muncul", pg.locator("#modal.open").count() == 1 and "Kunci tulis" in isi_modal)
        kunci_tulis = pg.input_value("#k-tulis")
        kunci_baca = pg.input_value("#k-baca")
        cek("kunci ditampilkan sekali", bool(kunci_tulis) and bool(kunci_baca) and kunci_tulis != kunci_baca)
        cek("tenant masuk daftar", "warung-ui" in pg.inner_text("#t-daftar"))
        cek("status sukses", "dibuat" in pg.inner_text("#t-status"))

        pg.click("#modal [data-tutup]")
        pg.wait_for_timeout(300)
        pg.click('[data-hapus-tenant="warung-ui"]')
        pg.wait_for_timeout(300)
        cek("konfirmasi hapus muncul", "Hapus tenant?" in pg.inner_text("#modal"))
        pg.click("#modal [data-ya]")
        pg.wait_for_timeout(1200)
        cek("tenant terhapus dari daftar", "Belum ada tenant" in pg.inner_text("#t-daftar"))
        pg.click("#t-lupakan")
        pg.wait_for_timeout(250)
        cek("kunci admin bisa dilupakan", pg.input_value("#t-kunci") == ""
            and pg.evaluate("() => !sessionStorage.getItem('wgd-tenant-admin-v1')"))
        cek("tanpa galat JS", not galat, galat[:3])

        pg2 = c.new_page()
        galat2 = []
        pg2.on("pageerror", lambda e: galat2.append(str(e)))
        pg2.goto(B + "admin/", wait_until="load")
        pg2.wait_for_timeout(900)
        bantu.masuk_cepat(pg2, "pengelola")
        pg2.wait_for_timeout(700)
        pg2.click('[data-tab="tenant"]')
        pg2.wait_for_timeout(500)
        for lebar in (320, 360, 390):
            pg2.set_viewport_size({"width": lebar, "height": 800})
            pg2.reload(wait_until="load")
            pg2.wait_for_timeout(700)
            pg2.click('[data-tab="tenant"]')
            pg2.wait_for_timeout(350)
            cek(f"tanpa geser samping {lebar}px",
                pg2.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"),
                pg2.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]"))
        b.close()
finally:
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()

print("=" * 64)
print(f"HASIL TENANT ADMIN: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
