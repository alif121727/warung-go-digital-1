#!/usr/bin/env python3
"""Uji multi-outlet: isolasi catatan/menu di aplikasi Pemilik dan server tenant."""
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
BASE = "http://localhost:12000/warung-go-digital/"
sys.path.insert(0, str(ROOT / "uji"))
from importlib import import_module  # noqa: E402

bantu = import_module("bantu-masuk")

lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<56} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<56} {bukti}")


def data_awal():
    return {
        "meta": {"versi": 4, "dibuat": "2026-12-10T00:00:00.000Z"},
        "warung": {
            "id": "wr-utama", "nama": "Warung Utama", "pemilik": "Bu Uji",
            "wa": "6281234567890", "alamat": "Jl. Satu", "jenis": "Makanan",
            "menu": [{"id": "mn-1", "nama": "Nasi", "harga": 15000, "stok": 10, "stokMin": 2}],
        },
        "catatan": [{
            "id": "ct-1", "tgl": "2026-12-10", "omzet": 100000, "pengeluaran": 10000,
            "jumlahTransaksi": 5, "item": [{"nama": "Nasi", "jumlah": 2, "harga": 15000}],
            "catatan": "catatan outlet utama",
        }],
        "outlets": [],
    }


def uji_aplikasi():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 390, "height": 844})
        galat = []
        pg.on("pageerror", lambda e: galat.append(str(e)))
        pg.on("console", lambda m: galat.append(m.text) if m.type == "error" else None)
        pg.goto(BASE + "pemilik/", wait_until="load")
        pg.wait_for_timeout(900)
        bantu.masuk_cepat(pg, "pemilik")
        pg.evaluate("(d) => { localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d)); localStorage.removeItem('wgd-pemilik-outlet-v1'); }", data_awal())
        pg.reload(wait_until="load")
        pg.wait_for_timeout(650)

        cek("awal: pemilih outlet tersembunyi", pg.eval_on_selector("#outletAktif", "e => e.hidden"))
        pg.click('[data-tab="warung"]')
        pg.wait_for_timeout(250)
        cek("warung: tombol tambah outlet ada", pg.locator("#tambahOutlet").count() == 1)
        pg.click("#tambahOutlet")
        pg.wait_for_timeout(150)
        pg.fill("#olNama", "Cabang Dua")
        pg.fill("#olAlamat", "Jl. Dua")
        pg.click("#simpanOutlet")
        pg.wait_for_timeout(450)

        d = pg.evaluate("() => JSON.parse(localStorage.getItem('wgd-pemilik-v1'))")
        outlet = (d.get("outlets") or [{}])[0]
        cek("tambah: outlet tersimpan", len(d.get("outlets") or []) == 1, outlet.get("nama"))
        cek("tambah: induk outlet tercatat", outlet.get("indukId") == "wr-utama", outlet.get("indukId"))
        cek("tambah: outlet aktif otomatis", pg.evaluate("() => localStorage.getItem('wgd-pemilik-outlet-v1')") == outlet.get("id"))
        cek("tambah: pemilih menampilkan 2 outlet", pg.eval_on_selector("#outletAktif", "e => !e.hidden && e.options.length === 2"))
        cek("tambah: menu diwarisi dengan id baru", bool(outlet.get("menu")) and outlet["menu"][0]["id"] != "mn-1")

        pg.click('[data-tab="catat"]')
        pg.wait_for_timeout(250)
        cek("catat: draf outlet baru kosong", pg.input_value("#omzet") == "")
        pg.click('[data-tab="riwayat"]')
        pg.wait_for_timeout(250)
        cek("riwayat: outlet baru belum punya catatan", "Belum ada catatan" in pg.locator("#view").inner_text())

        pg.click('[data-tab="catat"]')
        pg.wait_for_timeout(200)
        pg.fill("#omzet", "50000")
        pg.fill("#trx", "2")
        pg.click("#simpan")
        pg.wait_for_timeout(400)
        d = pg.evaluate("() => JSON.parse(localStorage.getItem('wgd-pemilik-v1'))")
        baru = [c for c in d.get("catatan", []) if c.get("outletId") == outlet.get("id")]
        cek("catat: catatan menyimpan outletId", len(baru) == 1 and baru[0].get("omzet") == 50000)

        pg.select_option("#outletAktif", "wr-utama")
        pg.wait_for_timeout(350)
        pg.click('[data-tab="riwayat"]')
        pg.wait_for_timeout(250)
        teks = pg.locator("#view").inner_text()
        cek("isolasi: outlet utama melihat catatannya", "100.000" in teks)
        cek("isolasi: catatan outlet lain tidak bocor", "50.000" not in teks)

        pg.select_option("#outletAktif", outlet.get("id"))
        pg.wait_for_timeout(350)
        pg.click('[data-tab="kirim"]')
        pg.wait_for_timeout(300)
        with pg.expect_download() as info:
            pg.click("#unduh")
        unduhan = info.value
        isi = json.loads(Path(unduhan.path()).read_text(encoding="utf-8"))
        cek("laporan: membawa outletId", isi.get("warung", {}).get("outletId") == outlet.get("id"))
        cek("laporan: membawa indukId", isi.get("warung", {}).get("indukId") == "wr-utama")
        cek("laporan: hanya catatan outlet aktif", len(isi.get("catatan", [])) == 1 and isi["catatan"][0].get("outletId") == outlet.get("id"))

        pg.click('[data-tab="warung"]')
        pg.wait_for_timeout(250)
        pg.click(f'[data-hapus-outlet="{outlet.get("id")}"]')
        pg.wait_for_timeout(350)
        d = pg.evaluate("() => JSON.parse(localStorage.getItem('wgd-pemilik-v1'))")
        cek("hapus: outlet bercatatan ditolak", len(d.get("outlets") or []) == 1)
        cek("aplikasi: tanpa galat JS", not galat, galat[:2])
        b.close()


def minta(base, method, jalur, isi=None, kunci=None, admin=None):
    data = json.dumps(isi).encode() if isi is not None else None
    req = urllib.request.Request(base + jalur, data=data, method=method)
    req.add_header("content-type", "application/json")
    if kunci:
        req.add_header("x-kunci-sinkron", kunci)
    if admin:
        req.add_header("x-kunci-admin", admin)
    try:
        with urllib.request.urlopen(req, timeout=5) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


def laporan(wid, induk, tgl, omzet):
    return {
        "wgd": 1, "jenis": "laporan-harian", "dibuat": tgl + "T08:00:00Z",
        "warung": {
            "id": wid, "nama": "Outlet " + wid, "pemilik": "Bu Uji",
            "indukId": induk, "outletId": wid,
        },
        "catatan": [{"id": "c-" + wid, "tgl": tgl, "omzet": omzet, "pengeluaran": 0,
                     "jumlahTransaksi": 1, "item": [], "catatan": "uji"}],
    }


def uji_server():
    tmp = tempfile.mkdtemp(prefix="wgd-outlet-")
    port = 8798
    base = f"http://127.0.0.1:{port}"
    env = os.environ.copy()
    env.update({"PORT": str(port), "DATA": os.path.join(tmp, "laporan.json"),
                "KUNCI_ADMIN": "admin-outlet"})
    proc = subprocess.Popen(["node", "sinkron/server.mjs"], cwd=str(ROOT), env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        for _ in range(40):
            try:
                if minta(base, "GET", "/api/status")[0] == 200:
                    break
            except Exception:
                time.sleep(0.15)
        else:
            raise RuntimeError("server tidak siap")

        kode, t = minta(base, "POST", "/api/v1/tenant", {"nama": "Usaha Uji", "id": "usaha-uji"}, admin="admin-outlet")
        cek("server: tenant dibuat", kode == 201, kode)
        kunci = t["kunciTulis"]
        for wid, tgl, omzet in (("outlet-a", "2026-12-10", 100000), ("outlet-b", "2026-12-10", 50000)):
            kode, isi = minta(base, "POST", "/api/v1/tenant/usaha-uji/laporan",
                              laporan(wid, "usaha-uji", tgl, omzet), kunci=kunci)
            cek(f"server: laporan {wid} diterima", kode == 200, isi.get("jumlahHari"))
        kode, isi = minta(base, "GET", "/api/v1/tenant/usaha-uji/laporan", kunci=t["kunciBaca"])
        daftar = isi.get("laporan", [])
        ids = {x.get("warung", {}).get("id") for x in daftar}
        cek("server: dua outlet tersimpan", kode == 200 and len(daftar) == 2 and ids == {"outlet-a", "outlet-b"}, ids)
        cek("server: indukId tidak hilang", all(x["warung"].get("indukId") == "usaha-uji" for x in daftar))

        for wid, nama in (("outlet-a", "Nasi A"), ("outlet-b", "Nasi B")):
            menu = {"wgd": 2, "jenis": "menu-publik",
                    "warung": {"id": wid, "nama": "Outlet " + wid, "indukId": "usaha-uji", "outletId": wid},
                    "menu": [{"nama": nama, "harga": 15000, "kategori": "Makanan"}]}
            kode, _ = minta(base, "POST", "/api/v1/tenant/usaha-uji/menu-publik", menu, kunci=kunci)
            cek(f"server: menu {wid} diterima", kode == 200, kode)
        for wid, nama in (("outlet-a", "Nasi A"), ("outlet-b", "Nasi B")):
            kode, isi = minta(base, "GET", f"/api/v1/tenant/usaha-uji/menu?id={wid}")
            cek(f"server: menu {wid} terpisah", kode == 200 and isi.get("menu", [{}])[0].get("nama") == nama)
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.kill()


if __name__ == "__main__":
    uji_aplikasi()
    uji_server()
    print("=" * 64)
    print(f"HASIL MULTI-OUTLET: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
    print("=" * 64)
    sys.exit(0 if gagal == 0 else 1)
