#!/usr/bin/env python3
"""Uji harga pesanan dihitung server (C-03), bukan dari peramban."""
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = 8798
BASE = f"http://127.0.0.1:{PORT}"
lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<56} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<56} {bukti}")


def minta(method, jalur, isi=None, kunci=None, admin=None):
    data = json.dumps(isi).encode() if isi is not None else None
    req = urllib.request.Request(BASE + jalur, data=data, method=method)
    req.add_header("content-type", "application/json")
    if kunci: req.add_header("x-kunci-sinkron", kunci)
    if admin: req.add_header("x-kunci-admin", admin)
    try:
        with urllib.request.urlopen(req, timeout=5) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read().decode())
        except Exception: return e.code, {}


def pesanan(wid, item, layanan=None, status="dibayar-klaim"):
    return {"wgd": 3, "jenis": "pesanan", "id": "ps-uji-" + str(time.time_ns()),
            "warungId": wid, "dibuat": "2026-12-18T10:00:00.000Z",
            "nama": "Rina", "meja": "3", "layanan": layanan, "catatan": "",
            "item": item, "status": status}


MENU = [
    {"nama": "Nasi Goreng", "harga": 15000, "kategori": "Makanan"},
    {"nama": "Es Teh", "harga": 5000, "kategori": "Minuman"},
]


def menu_publik(wid, layanan=None):
    return {"wgd": 2, "jenis": "menu-publik",
            "warung": {"id": wid, "nama": "Warung " + wid, "pemilik": "Bu Uji",
                       "wa": "6281234567890", "alamat": "Jl. Uji", "kategori": "Makanan",
                       "layanan": layanan},
            "menu": MENU}


tmp = tempfile.mkdtemp(prefix="wgd-harga-")
env = os.environ.copy()
env.update({
    "PORT": str(PORT),
    "DATA": os.path.join(tmp, "laporan.json"),
    "KUNCI_TULIS": "tulis-uji",
    "KUNCI_BACA": "baca-uji",
    "KUNCI_ADMIN": "admin-uji",
})
proc = subprocess.Popen(["node", "sinkron/server.mjs"], cwd=str(ROOT), env=env,
                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
try:
    for _ in range(40):
        try:
            if minta("GET", "/api/status")[0] == 200: break
        except Exception:
            time.sleep(0.15)
    else:
        raise RuntimeError("server tidak siap")

    # ── Tenant ────────────────────────────────────────────
    kode, t = minta("POST", "/api/v1/tenant", {"nama": "Warung Harga", "id": "harga-a"}, admin="admin-uji")
    cek("tenant dibuat", kode == 201, kode)
    tulis, baca = t.get("kunciTulis"), t.get("kunciBaca")
    kode, _ = minta("POST", "/api/v1/tenant/harga-a/menu-publik", menu_publik("harga-a", ["makan", "bungkus", "antar"]), kunci=tulis)
    cek("menu tenant terbit", kode == 200, kode)

    kode, m = minta("GET", "/api/v1/tenant/harga-a/menu?id=harga-a", kunci=baca)
    cek("menu tenant memuat layanan", kode == 200 and m.get("warung", {}).get("layanan") == ["makan", "bungkus", "antar"], m.get("warung", {}).get("layanan"))

    # ── Harga dari server ─────────────────────────────────
    p = pesanan("harga-a", [
        {"nama": "Nasi Goreng", "harga": 1, "jumlah": 2},
        {"nama": "Es Teh", "harga": 1, "jumlah": 1},
    ], layanan="bungkus")
    kode, h = minta("POST", "/api/v1/tenant/harga-a/pesanan", p, kunci=tulis)
    cek("pesanan tampered diterima", kode == 200, kode)
    cek("total dihitung dari menu", h.get("total") == 35000, h.get("total"))
    cek("hargaSumber = menu", h.get("hargaSumber") == "menu", h.get("hargaSumber"))
    token = h.get("token") or ""
    cek("token status dibuat server", len(token) >= 8, len(token))

    kode, st = minta("GET", f"/api/v1/tenant/harga-a/pesanan/status?id={p['id']}&token={token}")
    cek("status dengan token benar", kode == 200 and st.get("pesanan", {}).get("status") == "dibayar-klaim", (kode, st.get("pesanan", {}).get("status")))
    kode, _ = minta("GET", f"/api/v1/tenant/harga-a/pesanan/status?id={p['id']}&token=salah-token")
    cek("status token salah ditolak", kode == 404, kode)
    salah = dict(p, token="token-palsu-123")
    kode, _ = minta("POST", "/api/v1/tenant/harga-a/pesanan", salah, kunci=tulis)
    cek("timpa pesanan token salah ditolak", kode == 400, kode)
    benar = dict(p, token=token)
    kode, _ = minta("POST", "/api/v1/tenant/harga-a/pesanan", benar, kunci=tulis)
    cek("timpa pesanan token benar diterima", kode == 200, kode)
    kode, _ = minta("GET", "/api/v1/tenant/harga-a/pesanan/status?id=tidak-ada&token=" + token)
    cek("status id tak ada ditolak", kode == 404, kode)

    kode, d = minta("GET", "/api/v1/tenant/harga-a/pesanan?w=harga-a", kunci=baca)
    q = (d.get("pesanan") or [{}])[0]
    cek("harga item tersimpan dari menu", q.get("item", [{}])[0].get("harga") == 15000, q.get("item"))
    cek("layanan tersimpan", q.get("layanan") == "bungkus", q.get("layanan"))
    cek("total tersimpan benar", q.get("total") == 35000, q.get("total"))
    cek("status klien tidak bisa lunas", q.get("status") == "dibayar-klaim", q.get("status"))
    cek("token tidak ikut daftar pemilik", "token" not in q, list(q.keys()))

    kode, _ = minta("POST", "/api/v1/tenant/harga-a/pesanan-ubah",
                    {"id": p["id"], "warungId": "harga-a", "status": "lunas"}, kunci=baca)
    cek("pemilik menandai lunas", kode == 200, kode)
    kode, st = minta("GET", f"/api/v1/tenant/harga-a/pesanan/status?id={p['id']}&token={token}")
    cek("pelanggan melihat lunas", kode == 200 and st.get("pesanan", {}).get("status") == "lunas", st.get("pesanan", {}).get("status"))

    # ── Menu tak dikenal ditolak ─────────────────────────
    kode, h = minta("POST", "/api/v1/tenant/harga-a/pesanan",
                    pesanan("harga-a", [{"nama": "Sate Rahasia", "harga": 1, "jumlah": 1}]), kunci=tulis)
    cek("menu tak dikenal ditolak", kode == 400, kode)
    cek("pesan menyebut menu", "tidak ada" in str(h.get("pesan", "")).lower(), h.get("pesan"))

    # ── Jumlah dirapikan ─────────────────────────────────
    kode, h = minta("POST", "/api/v1/tenant/harga-a/pesanan",
                    pesanan("harga-a", [{"nama": "Es Teh", "harga": 5000, "jumlah": 0}]), kunci=tulis)
    cek("jumlah 0 menjadi 1", kode == 200 and h.get("total") == 5000, h.get("total"))

    # ── Layanan tidak sah dirapikan ──────────────────────
    kode, h = minta("POST", "/api/v1/tenant/harga-a/pesanan",
                    pesanan("harga-a", [{"nama": "Es Teh", "harga": 5000, "jumlah": 1}], layanan="<script>"), kunci=tulis)
    cek("layanan tidak sah → makan", kode == 200, kode)

    # ── Jalur lama: menu tersedia ────────────────────────
    kode, _ = minta("POST", "/api/menu-publik", menu_publik("lama-a", ["makan"]), kunci="tulis-uji")
    cek("menu lama terbit", kode == 200, kode)
    kode, h = minta("POST", "/api/pesanan", pesanan("lama-a", [{"nama": "Nasi Goreng", "harga": 1, "jumlah": 3}]))
    cek("lama: total dari menu", kode == 200 and h.get("total") == 45000, h.get("total"))
    cek("lama: hargaSumber menu", h.get("hargaSumber") == "menu", h.get("hargaSumber"))
    token_lama = h.get("token") or ""
    kode, st = minta("GET", f"/api/pesanan/status?id={h.get('id')}&token={token_lama}")
    cek("lama: status token benar", kode == 200 and st.get("pesanan", {}).get("id") == h.get("id"), kode)
    kode, _ = minta("GET", f"/api/pesanan/status?id={h.get('id')}")
    cek("lama: status tanpa token ditolak", kode == 404, kode)

    # ── Jalur lama: belum ada menu ───────────────────────
    kode, h = minta("POST", "/api/pesanan", pesanan("tanpa-menu", [{"nama": "Roti", "harga": 7000, "jumlah": 2}]))
    cek("tanpa menu: diterima dengan tanda", kode == 200 and h.get("hargaSumber") == "klien", h.get("hargaSumber"))
    cek("tanpa menu: total kiriman klien", h.get("total") == 14000, h.get("total"))
finally:
    proc.terminate()
    try: proc.wait(timeout=5)
    except Exception: proc.kill()

print(f"\n{lulus} lulus, {gagal} gagal")
sys.exit(1 if gagal else 0)
