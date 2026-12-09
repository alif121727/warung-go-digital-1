#!/usr/bin/env python3
"""Ambil tangkapan layar asli aplikasi untuk video promosi.

Semua gambar berasal dari aplikasi yang benar-benar berjalan (bukan mockup
buatan). Data contoh ditulis ke localStorage sebelum memotret, lalu dihapus
lagi — repositori tidak berubah.

Jalankan (server statis di port 12000):
    python3 scripts/video/capture-shots.py
Hasil: media/promotional-video/shots/*.png
"""
import os
import sys
import json
import random
from datetime import date, timedelta

from playwright.sync_api import sync_playwright

AKAR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASE = os.environ.get("WGD_BASE", "http://localhost:12000/warung-go-digital/")
KELUAR = os.path.join(AKAR, "media", "promotional-video", "shots")
sys.path.insert(0, os.path.join(AKAR, "uji"))
from importlib import import_module

bantu = import_module("bantu-masuk")


def catatan_contoh(n=21, seed=7):
    rnd = random.Random(seed)
    menu = [
        ("Nasi Goreng Spesial", 15000),
        ("Mie Goreng Jawa", 13000),
        ("Ayam Bakar Madu", 22000),
        ("Es Teh Manis", 5000),
        ("Es Jeruk", 7000),
        ("Sate Ayam", 18000),
    ]
    hasil = []
    hari = date(2026, 12, 9)
    for i in range(n):
        tgl = (hari - timedelta(days=i)).isoformat()
        item = []
        for nama, harga in rnd.sample(menu, rnd.randint(3, 6)):
            item.append({"nama": nama, "jumlah": rnd.randint(2, 14), "harga": harga})
        omzet = sum(x["jumlah"] * x["harga"] for x in item)
        hasil.append({
            "id": "c-" + tgl,
            "tgl": tgl,
            "omzet": omzet,
            "pengeluaran": rnd.randint(45, 120) * 1000,
            "jumlahTransaksi": sum(x["jumlah"] for x in item) // 2,
            "item": item,
            "catatan": "Pembeli ramai saat jam makan siang.",
        })
    return hasil


MITRA = [
    ("wr-001", "Warung Bu Sari", "Bu Sari", "Jl. Raya Kampus No. 12", "Warung makan", 4.6, 128),
    ("wr-002", "Kedai Kopi Mas Budi", "Budi", "Jl. Kartini No. 45", "Kedai kopi", 4.3, 86),
    ("wr-003", "Jajanan Mbak Rina", "Rina", "Pasar Wage Blok C", "Jajanan", 4.8, 212),
    ("wr-004", "Toko Kelontong Pak Anto", "Anto", "Jl. Sudirman No. 8", "Kelontong", 4.1, 54),
    ("wr-005", "Kerajinan Bu Tuti", "Tuti", "Jl. Pahlawan No. 21", "Kerajinan", 4.7, 97),
    ("wr-006", "Angkringan Mas Joko", "Joko", "Jl. Gerilya No. 3", "Angkringan", 4.5, 143),
]


def tanam_pemilik(pg):
    warung = {
        "id": "wr-001", "nama": "Warung Bu Sari", "pemilik": "Bu Sari",
        "wa": "6281234567890", "alamat": "Jl. Raya Kampus No. 12, Purwokerto",
        "jenis": "Warung makan",
    }
    db = {"meta": {"versi": 1, "dibuat": "2026-12-09T08:00:00.000Z"},
          "warung": warung, "catatan": catatan_contoh()}
    pg.evaluate("(db)=>localStorage.setItem('wgd-pemilik-v1', JSON.stringify(db))", db)


def tanam_admin(pg):
    mitra = {}
    for i, (wid, nama, pemilik, alamat, jenis, rating, ulasan) in enumerate(MITRA):
        mitra[wid] = {
            "warung": {"id": wid, "nama": nama, "pemilik": pemilik, "wa": "62812345678" + str(i),
                       "alamat": alamat + ", Purwokerto", "jenis": jenis,
                       "lat": -7.42 + i * 0.01, "lng": 109.23 + i * 0.01,
                       "rating": rating, "ulasan": ulasan},
            "catatan": catatan_contoh(seed=i + 3),
        }
    db = {"meta": {"versi": 1, "dibuat": "2026-12-09T08:00:00.000Z"}, "mitra": mitra}
    pg.evaluate("(db)=>localStorage.setItem('wgd-admin-v1', JSON.stringify(db))", db)


def simpan(pg, nama, klip=None):
    os.makedirs(KELUAR, exist_ok=True)
    jalur = os.path.join(KELUAR, nama + ".png")
    pg.screenshot(path=jalur, clip=klip)
    print("  ", nama, os.path.getsize(jalur) // 1024, "KB")


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])

        # ── Panel Mitra: desktop ──────────────────────────────
        print("Panel Mitra (desktop)")
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
        pg = ctx.new_page()
        pg.goto(BASE + "app/", wait_until="load")
        pg.evaluate("() => Store.muatContoh()")
        pg.reload(wait_until="load")
        pg.wait_for_timeout(900)
        for hash_, nama in [("#/dasbor", "app-dasbor"), ("#/transaksi", "app-transaksi"),
                            ("#/katalog", "app-katalog"), ("#/laporan", "app-laporan"),
                            ("#/rating", "app-rating")]:
            pg.evaluate("(h)=>{location.hash=h}", hash_)
            pg.wait_for_timeout(1100)
            simpan(pg, nama)
        ctx.close()

        # ── Panel Mitra: ponsel ───────────────────────────────
        print("Panel Mitra (ponsel)")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3,
                            is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.goto(BASE + "app/", wait_until="load")
        pg.evaluate("() => Store.muatContoh()")
        pg.reload(wait_until="load")
        pg.wait_for_timeout(1000)
        simpan(pg, "app-hp-dasbor")
        ctx.close()

        # ── Menu publik (HP pelanggan) ────────────────────────
        print("Menu publik")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3,
                            is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.goto(BASE + "app/menu.html?w=wr-001", wait_until="load")
        pg.wait_for_timeout(1200)
        simpan(pg, "menu-publik")
        # tab Nilai
        pg.evaluate("() => document.querySelector('[data-tab=nilai]').click()")
        pg.wait_for_timeout(700)
        simpan(pg, "menu-nilai")
        # tab Bayar
        pg.evaluate("""() => {
            document.querySelector('[data-tab=menu]').click();
            document.querySelectorAll('[data-tambah]')[0].click();
            document.querySelectorAll('[data-tambah]')[1].click();
            document.querySelector('[data-tab=bayar]').click();
        }""")
        pg.wait_for_timeout(700)
        simpan(pg, "menu-bayar")
        ctx.close()

        # ── Aplikasi Pemilik ─────────────────────────────────
        print("Aplikasi Pemilik")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3,
                            is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.goto(BASE + "pemilik/", wait_until="load")
        pg.wait_for_timeout(900)
        bantu.masuk_cepat(pg, "pemilik")
        tanam_pemilik(pg)
        pg.reload(wait_until="load")
        pg.wait_for_timeout(1100)
        simpan(pg, "pemilik-catat")
        pg.evaluate("() => document.querySelector('[data-tab=riwayat]').click()")
        pg.wait_for_timeout(800)
        simpan(pg, "pemilik-riwayat")
        ctx.close()

        # ── Panel Pengelola ──────────────────────────────────
        print("Panel Pengelola")
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
        pg = ctx.new_page()
        pg.goto(BASE + "admin/", wait_until="load")
        pg.wait_for_timeout(900)
        bantu.masuk_cepat(pg, "pengelola")
        tanam_admin(pg)
        pg.reload(wait_until="load")
        pg.wait_for_timeout(1200)
        simpan(pg, "admin-dasbor")
        ctx.close()

        # ── Laman unduh ──────────────────────────────────────
        print("Laman unduh")
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
        pg = ctx.new_page()
        pg.goto(BASE + "unduh.html", wait_until="load")
        pg.wait_for_timeout(1000)
        simpan(pg, "unduh")
        ctx.close()

        # ── QR asli ──────────────────────────────────────────
        print("QR")
        ctx = b.new_context(viewport={"width": 640, "height": 640}, device_scale_factor=2)
        pg = ctx.new_page()
        pg.goto(BASE + "app/", wait_until="load")
        pg.wait_for_timeout(500)
        pg.evaluate("""() => {
            document.body.innerHTML = '<canvas id="q" width="512" height="512" style="background:#fff"></canvas>';
            QR.draw(document.getElementById('q'), 'https://alif121727.github.io/warung-go-digital-1/app/menu.html?w=wr-001', { size: 512 });
        }""")
        pg.wait_for_timeout(300)
        el = pg.query_selector("#q")
        el.screenshot(path=os.path.join(KELUAR, "qr-menu.png"))
        print("   qr-menu.png")
        ctx.close()

        b.close()
    print("Selesai:", KELUAR)


if __name__ == "__main__":
    main()
