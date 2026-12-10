#!/usr/bin/env python3
"""Uji isolasi multi-tenant di server sinkron: kunci dan berkas terpisah."""
import json, os, subprocess, sys, tempfile, time, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = 8799
BASE = f"http://127.0.0.1:{PORT}"
lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<52} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<52} {bukti}")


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
        return e.code, json.loads(e.read().decode())


def laporan(wid, nama, tgl="2026-12-10", omzet=100000):
    return {"wgd": 1, "jenis": "laporan-harian", "dibuat": "2026-12-10T08:00:00Z",
            "warung": {"id": wid, "nama": nama, "pemilik": "Bu Uji", "wa": "6281234567890"},
            "catatan": [{"id": "c1", "tgl": tgl, "omzet": omzet, "pengeluaran": 10000,
                         "jumlahTransaksi": 5, "item": [], "catatan": "uji"}]}


tmp = tempfile.mkdtemp(prefix="wgd-tenant-")
# Registry lama: kunci masih teks biasa. Server harus memigrasikannya ke hash.
(Path(tmp) / "tenant.json").write_text(json.dumps([{
    "id": "legacy-hash", "nama": "Warung Legacy Hash",
    "kunciTulis": "kunci-legacy", "kunciBaca": "baca-legacy",
    "dibuat": "2026-12-01T00:00:00.000Z",
}]), encoding="utf-8")
env = os.environ.copy()
env.update({
    "PORT": str(PORT),
    "DATA": os.path.join(tmp, "laporan.json"),
    "KUNCI_TULIS": "tulis-legacy",
    "KUNCI_BACA": "baca-legacy",
    "KUNCI_ADMIN": "admin-uji",
})
proc = subprocess.Popen(["node", "sinkron/server.mjs"], cwd=str(ROOT), env=env,
                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
try:
    for _ in range(40):
        try:
            kode, _ = minta("GET", "/api/status")
            if kode == 200: break
        except Exception:
            time.sleep(0.15)
    else:
        raise RuntimeError("server tidak siap")

    kode, isi = minta("POST", "/api/v1/tenant", {"nama": "Warung A"})
    cek("tenant: tanpa kunci admin ditolak", kode in (401, 503), kode)
    kode, isi = minta("POST", "/api/v1/tenant", {"nama": "Warung A"}, admin="salah")
    cek("tenant: kunci admin salah ditolak", kode == 401, kode)

    kode, a = minta("POST", "/api/v1/tenant", {"nama": "Warung A", "id": "warung-a"}, admin="admin-uji")
    cek("tenant: A dibuat dengan id pilihan", kode == 201 and a.get("id") == "warung-a", a.get("id"))
    kode, b = minta("POST", "/api/v1/tenant", {"nama": "Warung B", "id": "warung-b"}, admin="admin-uji")
    cek("tenant: B dibuat", kode == 201 and b.get("id") != a.get("id"), b.get("id"))
    kode, _ = minta("POST", "/api/v1/tenant", {"nama": "Warung A lagi", "id": "warung-a"}, admin="admin-uji")
    cek("tenant: id ganda ditolak", kode == 409, kode)
    cek("tenant: kunci A berbeda dari B", a.get("kunciBaca") != b.get("kunciBaca"))

    kode, daftar = minta("GET", "/api/v1/tenant", admin="admin-uji")
    cek("tenant: daftar admin", kode == 200 and len(daftar.get("tenant", [])) == 3)
    cek("tenant: daftar tidak membocorkan kunci", all("kunciBaca" not in x and "kunciTulis" not in x for x in daftar.get("tenant", [])))

    kode, isi = minta("POST", f"/api/v1/tenant/{a['id']}/laporan", laporan(a["id"], "Warung A"), kunci=a["kunciTulis"])
    cek("laporan: A bisa menulis", kode == 200 and isi.get("jumlahHari") == 1, kode)
    kode, isi = minta("GET", f"/api/v1/tenant/{a['id']}/laporan", kunci=a["kunciBaca"])
    cek("laporan: A bisa membaca", kode == 200 and len(isi.get("laporan", [])) == 1)
    kode, isi = minta("GET", f"/api/v1/tenant/{a['id']}/laporan", kunci=b["kunciBaca"])
    cek("isolasi: kunci B tidak bisa baca A", kode == 401, kode)
    kode, isi = minta("POST", f"/api/v1/tenant/{b['id']}/laporan", laporan(b["id"], "Warung B"), kunci=a["kunciTulis"])
    cek("isolasi: kunci A tidak bisa tulis B", kode == 401, kode)
    kode, isi = minta("POST", f"/api/v1/tenant/{a['id']}/laporan", laporan(a["id"], "Warung A"), kunci="salah")
    cek("isolasi: kunci tulis salah ditolak", kode == 401, kode)

    menu = {"wgd": 2, "jenis": "menu-publik", "warung": {
        "id": a["id"], "nama": "Warung A", "kategori": "Makanan", "wa": "6281234567890",
    }, "menu": [{"nama": "Nasi Goreng", "harga": 15000, "kategori": "Makanan"}]}
    kode, isi = minta("POST", f"/api/v1/tenant/{a['id']}/menu-publik", menu, kunci=a["kunciTulis"])
    cek("menu tenant: A bisa menerbitkan", kode == 200 and isi.get("jumlahMenu") == 1, kode)
    kode, isi = minta("GET", f"/api/v1/tenant/{a['id']}/menu")
    cek("menu tenant: publik bisa membaca", kode == 200 and isi.get("warung", {}).get("nama") == "Warung A")
    cek("menu tenant: membawa id tenant", isi.get("tenant") == a["id"])
    kode, isi = minta("GET", f"/api/v1/tenant/{b['id']}/menu")
    cek("menu tenant: B belum punya menu", kode == 404, kode)

    pesanan = {"wgd": 3, "jenis": "pesanan", "id": "ps-a-1", "warungId": a["id"],
               "nama": "Pembeli", "item": [{"nama": "Nasi Goreng", "harga": 15000, "jumlah": 2}]}
    kode, isi = minta("POST", f"/api/v1/tenant/{a['id']}/pesanan", pesanan)
    cek("pesanan tenant: publik bisa memesan", kode == 200 and isi.get("total") == 30000, kode)
    kode, isi = minta("GET", f"/api/v1/tenant/{a['id']}/pesanan?w={a['id']}", kunci=a["kunciBaca"])
    cek("pesanan tenant: pemilik bisa menarik", kode == 200 and len(isi.get("pesanan", [])) == 1, kode)
    kode, isi = minta("GET", f"/api/v1/tenant/{a['id']}/pesanan?w={a['id']}", kunci=b["kunciBaca"])
    cek("pesanan tenant: kunci B ditolak", kode == 401, kode)
    kode, isi = minta("POST", f"/api/v1/tenant/{a['id']}/pesanan-ubah",
                      {"id": "ps-a-1", "warungId": a["id"], "status": "lunas"}, kunci=a["kunciBaca"])
    cek("pesanan tenant: status bisa diubah", kode == 200 and isi.get("status") == "lunas", kode)

    kode, isi = minta("GET", f"/api/v1/tenant/{a['id']}/status", kunci=a["kunciTulis"])
    cek("status: kunci tulis boleh", kode == 200 and isi.get("jumlahLaporan") == 1, kode)
    kode, isi = minta("GET", f"/api/v1/tenant/{a['id']}/status", kunci="salah")
    cek("status: kunci salah ditolak", kode == 401, kode)

    kode, daftar = minta("GET", "/api/v1/tenant", admin="admin-uji")
    peta = {t["id"]: t for t in daftar.get("tenant", [])}
    cek("daftar: jumlah laporan dihitung", peta.get("warung-a", {}).get("jumlahLaporan") == 1, peta.get("warung-a"))
    cek("daftar: jumlah pesanan dihitung", peta.get("warung-a", {}).get("jumlahPesanan") == 1, peta.get("warung-a"))
    cek("daftar: tenant tanpa data tetap nol", peta.get("warung-b", {}).get("jumlahLaporan") == 0, peta.get("warung-b"))

    kode, hapus = minta("POST", "/api/v1/tenant", {"nama": "Warung Hapus", "id": "warung-hapus"}, admin="admin-uji")
    cek("hapus: tenant dibuat", kode == 201, kode)
    minta("POST", "/api/v1/tenant/warung-hapus/laporan", laporan("warung-hapus", "Warung Hapus"), kunci=hapus["kunciTulis"])
    kode, _ = minta("DELETE", "/api/v1/tenant/warung-hapus")
    cek("hapus: tanpa kunci admin ditolak", kode == 401, kode)
    kode, isi = minta("DELETE", "/api/v1/tenant/warung-hapus", admin="admin-uji")
    cek("hapus: admin bisa menghapus", kode == 200 and isi.get("id") == "warung-hapus", kode)
    kode, _ = minta("GET", "/api/v1/tenant/warung-hapus/status", kunci=hapus["kunciBaca"])
    cek("hapus: kunci tenant langsung mati", kode == 404, kode)
    cek("hapus: berkas tenant dibuang", not (Path(tmp) / "tenant-warung-hapus.json").exists())

    req = urllib.request.Request(BASE + "/health")
    with urllib.request.urlopen(req, timeout=5) as r:
        kode = r.status
        kepala = {k.lower(): v for k, v in r.headers.items()}
        isi = json.loads(r.read().decode())
    cek("health: 200 tanpa kunci", kode == 200 and isi.get("ok") is True)
    cek("health: tidak membocorkan laporan", "laporan" not in isi and "jumlahLaporan" not in isi)
    cek("header: nosniff & frame ditolak", kepala.get("x-content-type-options") == "nosniff" and kepala.get("x-frame-options") == "DENY")

    kode, isi = minta("POST", "/api/v1/tenant/legacy-hash/laporan", laporan("legacy-hash", "Warung Legacy Hash"), kunci="kunci-legacy")
    cek("hash: kunci lama tetap bisa setelah migrasi", kode == 200, kode)
    registry = json.loads((Path(tmp) / "tenant.json").read_text(encoding="utf-8"))
    semua = {t["id"]: t for t in registry}
    cek("hash: kunci tidak tersimpan apa adanya", all("kunciTulis" not in t and "kunciBaca" not in t for t in registry))
    cek("hash: registry punya hash", all(t.get("kunciTulisHash") and t.get("kunciBacaHash") for t in registry))
    cek("hash: hash berbentuk scrypt", str(semua["warung-a"].get("kunciTulisHash", "")).startswith("scrypt$"))

    kode, isi = minta("GET", "/api/status", kunci="baca-legacy")
    cek("legacy: status tetap jalan", kode == 200 and isi.get("ok") is True)
    kode, isi = minta("POST", "/api/laporan", laporan("wr-legacy", "Warung Legacy"), kunci="tulis-legacy")
    cek("legacy: kirim laporan tetap jalan", kode == 200, kode)

    berkas = list(Path(tmp).glob("tenant-*.json"))
    nama_berkas = {x.name for x in berkas}
    cek("berkas: data tenant terpisah", {"tenant-warung-a.json", "tenant-warung-a-menu.json", "tenant-warung-a-pesanan.json"} <= nama_berkas, sorted(nama_berkas))
    cek("berkas: tenant registry ada", (Path(tmp) / "tenant.json").exists())
finally:
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()

print("=" * 64)
print(f"HASIL MULTITENANT: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
