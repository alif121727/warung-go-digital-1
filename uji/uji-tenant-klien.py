#!/usr/bin/env python3
"""Uji klien Sinkron dengan ID tenant: pemilik kirim, pengelola tarik."""
import json, os, subprocess, sys, tempfile, time, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from importlib import import_module
from playwright.sync_api import sync_playwright

bantu = import_module("bantu-masuk")
B = "http://localhost:12000/warung-go-digital/"
PORT = 8797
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


def panggil(method, jalur, isi=None, header=None):
    data = json.dumps(isi).encode() if isi is not None else None
    req = urllib.request.Request(SERVER + jalur, data=data, method=method)
    req.add_header("content-type", "application/json")
    for k, v in (header or {}).items():
        req.add_header(k, v)
    with urllib.request.urlopen(req, timeout=5) as r:
        return json.loads(r.read().decode())


tmp = tempfile.mkdtemp(prefix="wgd-klien-")
env = os.environ.copy()
env.update({"PORT": str(PORT), "DATA": os.path.join(tmp, "laporan.json"), "KUNCI_ADMIN": "admin"})
proc = subprocess.Popen(["node", "sinkron/server.mjs"], env=env, cwd=".",
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(40):
        try:
            urllib.request.urlopen(SERVER + "/api/status", timeout=1)
            break
        except Exception:
            time.sleep(0.15)
    t = panggil("POST", "/api/v1/tenant", {"nama": "Warung Klien", "id": "warung-klien"},
                {"x-kunci-admin": "admin"})


    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        pg = c.new_page()
        galat = []
        pg.on("pageerror", lambda e: galat.append(str(e)))
        pg.on("console", lambda m: galat.append(m.text) if m.type == "error" else None)


        pg.goto(B + "pemilik/", wait_until="load")
        pg.wait_for_timeout(900)
        bantu.masuk_cepat(pg, "pemilik")
        pg.wait_for_timeout(1000)
        pg.evaluate("""() => localStorage.setItem('wgd-pemilik-v1', JSON.stringify({
          meta:{versi:4}, warung:{id:'warung-klien',nama:'Warung Klien',menu:[{id:'m1',nama:'Nasi',harga:15000}]},
          catatan:[{tgl:new Date().toISOString().slice(0,10),omzet:15000,pengeluaran:0,jumlahTransaksi:1,item:[],catatan:''}],
          stokLog:[],utang:[],pemasok:[],pembelian:[],pelanggan:[],audit:[]
        }))""")
        pg.evaluate("(x) => localStorage.setItem('wgd-sinkron-v1', JSON.stringify(x))",
                    {"alamat": SERVER, "kunci": t["kunciTulis"], "tenant": "warung-klien"})
        pg.reload(wait_until="load")
        pg.wait_for_timeout(1000)
        pg.click('[data-tab="sinkron"]')
        pg.wait_for_timeout(700)
        cek("pemilik: ID tenant terbaca", pg.input_value("#tenantSinkron") == "warung-klien")
        pg.click("#kirimSekarang")
        pg.wait_for_timeout(1200)
        cek("pemilik: kirim lewat jalur tenant", "Terkirim" in pg.inner_text("#statusSinkron"))
        berkas = os.path.join(tmp, "tenant-warung-klien.json")
        cek("server: berkas tenant dibuat", os.path.exists(berkas))
        isi = json.loads(open(berkas, encoding="utf-8").read()) if os.path.exists(berkas) else []
        cek("server: laporan tersimpan", len(isi) == 1 and isi[0]["warung"]["id"] == "warung-klien")

        # Pengelola menarik dengan kunci baca tenant.
        pg.evaluate("()=>localStorage.removeItem('wgd-sinkron-v1')")
        pg.goto(B + "admin/", wait_until="load")
        pg.wait_for_timeout(900)
        bantu.masuk_cepat(pg, "pengelola")
        pg.wait_for_timeout(1000)
        pg.evaluate("(x) => localStorage.setItem('wgd-sinkron-v1', JSON.stringify(x))",
                    {"alamat": SERVER, "kunciBaca": t["kunciBaca"], "tenant": "warung-klien"})
        pg.reload(wait_until="load")
        pg.wait_for_timeout(1000)
        pg.click('[data-tab="sinkron"]')
        pg.wait_for_timeout(700)
        pg.click("#tarikSekarang")
        pg.wait_for_timeout(1600)
        d = pg.evaluate("()=>JSON.parse(localStorage.getItem('wgd-admin-v1')||'{}')")
        cek("pengelola: tarik lewat jalur tenant", len(d.get("mitra", {})) == 1, list(d.get("mitra", {})))
        cek("pengelola: data warung benar", (d.get("mitra", {}).get("warung-klien", {}).get("warung", {}).get("nama") == "Warung Klien"))
        # Menu publik & pesanan lewat jalur tenant: pelanggan tidak memegang kunci.
        panggil("POST", "/api/v1/tenant/warung-klien/menu-publik", {
            "wgd": 2, "jenis": "menu-publik",
            "warung": {"id": "warung-klien", "nama": "Warung Klien", "kategori": "Makanan",
                       "wa": "6281234567890", "alamat": "Jl. Uji"},
            "menu": [{"nama": "Nasi Goreng", "harga": 15000, "kategori": "Makanan"}],
        }, {"x-kunci-sinkron": t["kunciTulis"]})

        galat2 = []
        pg2 = c.new_page()
        pg2.on("pageerror", lambda e: galat2.append(str(e)))
        pg2.on("console", lambda m: galat2.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg2.add_init_script("""
          localStorage.setItem('wgd-menu-server', %s);
          localStorage.setItem('wgd-menu-tenant', 'warung-klien');
        """ % json.dumps(SERVER))
        pg2.goto(B + "app/menu.html?w=warung-klien", wait_until="load")
        pg2.wait_for_timeout(1500)
        isi_menu = pg2.inner_text("body")
        cek("menu tenant: tampil di HP pelanggan", "Nasi Goreng" in isi_menu)
        cek("menu tenant: harga terbaca", "15.000" in isi_menu or "15000" in isi_menu)
        kirim = pg2.evaluate("""async () => {
          const p = Pesanan.buat({ warungId: 'warung-klien', nama: 'Pembeli Uji', klaimBayar: true,
            item: [{ nama: 'Nasi Goreng', harga: 15000, jumlah: 2 }] });
          return await Pesanan.kirim(p);
        }""")
        cek("menu tenant: pesanan terkirim ke server", bool(kirim and kirim.get("terkirim")))
        daftar = panggil("GET", "/api/v1/tenant/warung-klien/pesanan?w=warung-klien",
                         header={"x-kunci-sinkron": t["kunciBaca"]})
        cek("menu tenant: pesanan tercatat", len(daftar.get("pesanan", [])) == 1)
        cek("menu tenant: total benar", daftar["pesanan"][0]["total"] == 30000)
        cek("tanpa galat JS di menu", not galat2, galat2[:3])
        b.close()
finally:
    proc.terminate()

print("=" * 64)
print(f"HASIL TENANT KLIEN: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
