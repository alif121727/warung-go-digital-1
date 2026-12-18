#!/usr/bin/env python3
"""Uji ekspor CSV rekap semua mitra di panel Pengelola.

Yang dijaga:
1. Tombol ada di tab Mitra dan benar-benar mengunduh berkas.
2. Berkas berisi SATU baris per mitra (bukan per catatan), terurut dari
   pendapatan terbesar.
3. Angka ringkasan cocok dengan catatan yang diimpor.
4. Nama warung yang memuat koma dan tanda kutip tetap utuh saat dibaca
   kembali (pembungkusan sel CSV benar).
5. Pencarian tidak memotong isi ekspor — rekap selalu semua mitra.
6. Berkas memakai BOM agar Excel membaca huruf beraksen dengan benar.
7. Tidak ada galat JS dan tidak ada geser samping di layar HP.
"""
import csv
import io
import json
import os
import re
import sys
import tempfile
from importlib import import_module

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright

bantu = import_module("bantu-masuk")
B = "http://localhost:12000/warung-go-digital/"

lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<54} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<54} {bukti}")


def laporan(warung, catatan):
    return {
        "wgd": 1,
        "jenis": "laporan-harian",
        "dibuat": "2026-12-18T08:00:00.000Z",
        "warung": warung,
        "catatan": catatan,
    }


def berkas_sementara(isi):
    fd, path = tempfile.mkstemp(suffix=".json")
    with os.fdopen(fd, "w") as f:
        json.dump(isi, f)
    return path


HARI_INI = None  # diisi dari halaman (zona waktu peramban)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    c = b.new_context(
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
        accept_downloads=True,
    )
    pg = c.new_page()
    galat = []
    pg.on("pageerror", lambda e: galat.append("pageerror: " + str(e)))
    pg.on("console", lambda m: galat.append("console: " + m.text) if m.type == "error" else None)

    pg.goto(B + "admin/", wait_until="load")
    pg.wait_for_timeout(900)
    bantu.masuk_cepat(pg, "pengelola")
    pg.wait_for_timeout(1200)

    HARI_INI = pg.evaluate("()=>Inti.hariIni()")
    kemarin = pg.evaluate("(t)=>Inti.geserHari(t,-1)", HARI_INI)

    nama_rumit = 'Warung "Bu Tini", Cabang 2'
    f1 = berkas_sementara(laporan(
        {
            "id": "wr-tini", "nama": nama_rumit, "pemilik": "Bu Tini",
            "wa": "628111222333", "alamat": "Jl. Kaliurang No. 5, Sleman",
            "jenis": "Warung makan",
        },
        [
            {"id": "t1", "tgl": HARI_INI, "omzet": 250000, "pengeluaran": 50000,
             "jumlahTransaksi": 12, "item": [], "catatan": ""},
            {"id": "t2", "tgl": kemarin, "omzet": 150000, "pengeluaran": 0,
             "jumlahTransaksi": 8, "item": [], "catatan": ""},
        ],
    ))
    f2 = berkas_sementara(laporan(
        {
            "id": "wr-sederhana", "nama": "Warung Sederhana", "pemilik": "Pak Budi",
            "wa": "628999888777", "alamat": "Bantul", "jenis": "Kelontong",
        },
        [
            {"id": "t3", "tgl": kemarin, "omzet": 100000, "pengeluaran": 20000,
             "jumlahTransaksi": 5, "item": [], "catatan": ""},
        ],
    ))

    pg.set_input_files("#fileImpor", [f1, f2])
    pg.wait_for_timeout(1800)
    cek("impor: dua mitra masuk", pg.evaluate(
        "()=>Object.keys(JSON.parse(localStorage.getItem('wgd-admin-v1')||'{}').mitra||{}).length") == 2)

    pg.click('[data-tab="mitra"]')
    pg.wait_for_timeout(800)
    cek("mitra: tombol CSV rekap ada", pg.locator("#eksporRekap").count() == 1)
    cek("mitra: tanpa geser samping",
        pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))

    # Pencarian yang hanya cocok dengan satu mitra tidak boleh memotong ekspor.
    pg.fill("#cari", "Sederhana")
    pg.wait_for_timeout(600)
    cek("cari: daftar menyempit", pg.locator("[data-mitra]").count() == 1)

    with pg.expect_download() as info:
        pg.click("#eksporRekap")
    unduhan = info.value
    nama_berkas = unduhan.suggested_filename
    mentah = open(unduhan.path(), "rb").read()
    teks = mentah.decode("utf-8-sig")

    cek("berkas: nama sesuai tanggal",
        bool(re.fullmatch(r"rekap-mitra-\d{4}-\d{2}-\d{2}\.csv", nama_berkas)), nama_berkas)
    cek("berkas: memakai BOM", mentah.startswith(b"\xef\xbb\xbf"))

    baris = list(csv.reader(io.StringIO(teks)))
    kepala = baris[0] if baris else []
    isi = [r for r in baris[1:] if any(x.strip() for x in r)]
    cek("isi: satu baris per mitra (bukan hasil cari)", len(isi) == 2, f"{len(isi)} baris")
    cek("isi: 13 kolom", len(kepala) == 13, str(len(kepala)))
    cek("isi: judul kolom",
        kepala == ["Kode", "Nama Warung", "Pemilik", "Jenis", "Lokasi", "WhatsApp",
                   "Hari Tercatat", "Total Pendapatan", "Total Pengeluaran", "Laba",
                   "Total Transaksi", "Kirim Hari Ini", "Terakhir Kirim"], str(kepala[:3]))

    peta = {r[0]: dict(zip(kepala, r)) for r in isi}
    cek("urut: pendapatan terbesar di atas", isi and isi[0][0] == "wr-tini",
        isi[0][0] if isi else "-")
    cek("kutip: nama warung utuh", peta.get("wr-tini", {}).get("Nama Warung") == nama_rumit,
        peta.get("wr-tini", {}).get("Nama Warung"))
    cek("kutip: lokasi berkoma utuh",
        peta.get("wr-tini", {}).get("Lokasi") == "Jl. Kaliurang No. 5, Sleman",
        peta.get("wr-tini", {}).get("Lokasi"))

    tini = peta.get("wr-tini", {})
    cek("angka: hari tercatat", tini.get("Hari Tercatat") == "2", tini.get("Hari Tercatat"))
    cek("angka: total pendapatan", tini.get("Total Pendapatan") == "400000", tini.get("Total Pendapatan"))
    cek("angka: total pengeluaran", tini.get("Total Pengeluaran") == "50000", tini.get("Total Pengeluaran"))
    cek("angka: laba", tini.get("Laba") == "350000", tini.get("Laba"))
    cek("angka: total transaksi", tini.get("Total Transaksi") == "20", tini.get("Total Transaksi"))
    cek("status: kirim hari ini ya", tini.get("Kirim Hari Ini") == "ya", tini.get("Kirim Hari Ini"))
    cek("status: terakhir kirim hari ini", tini.get("Terakhir Kirim") == HARI_INI,
        tini.get("Terakhir Kirim"))

    sederhana = peta.get("wr-sederhana", {})
    cek("status: mitra lama tidak kirim hari ini",
        sederhana.get("Kirim Hari Ini") == "tidak", sederhana.get("Kirim Hari Ini"))
    cek("status: terakhir kirim kemarin",
        sederhana.get("Terakhir Kirim") == kemarin, sederhana.get("Terakhir Kirim"))

    # CSV per mitra (dari jendela detail) tetap bekerja dan ikut dibungkus rapi.
    pg.fill("#cari", "")
    pg.wait_for_timeout(600)
    pg.locator("[data-mitra]").first.click()
    pg.wait_for_timeout(700)
    with pg.expect_download() as info2:
        pg.click("#unduhMitra")
    unduhan2 = info2.value
    mentah2 = open(unduhan2.path(), "rb").read()
    baris2 = list(csv.reader(io.StringIO(mentah2.decode("utf-8-sig"))))
    isi2 = [r for r in baris2[1:] if any(x.strip() for x in r)]
    cek("per mitra: BOM & nama berkas",
        mentah2.startswith(b"\xef\xbb\xbf") and unduhan2.suggested_filename.startswith("laporan-"),
        unduhan2.suggested_filename)
    cek("per mitra: 5 kolom", baris2[0] == ["Tanggal", "Pendapatan", "Pengeluaran", "Laba", "JumlahTransaksi"],
        str(baris2[0]))
    cek("per mitra: dua hari tercatat", len(isi2) == 2, f"{len(isi2)} baris")
    cek("per mitra: total pendapatan",
        sum(int(r[1]) for r in isi2) == 400000, str(sum(int(r[1]) for r in isi2)))

    cek("tanpa galat JS", not galat, galat[:3])
    b.close()

os.unlink(f1)
os.unlink(f2)

print("=" * 66)
print(f"HASIL REKAP CSV: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 66)
sys.exit(1 if gagal else 0)
