"""Uji stok & inventaris aplikasi Pemilik.

Mencakup: migrasi data lama, cadangan data rusak, atur stok, penjualan
mengurangi stok, edit jumlah mengembalikan selisih, hapus catatan
mengembalikan stok, peringatan stok menipis, dan nilai inventaris.
"""
import sys, os, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from importlib import import_module

bantu = import_module("bantu-masuk")
B = "http://localhost:12000/warung-go-digital/"
hasil = []


def cek(nama, ok, info=""):
    hasil.append(bool(ok))
    print(f"{'LULUS' if ok else 'GAGAL'}  {nama:58} {info}")


def db(pg):
    return pg.evaluate("()=>JSON.parse(localStorage.getItem('wgd-pemilik-v1'))")


def seed(pg, stok=8, minstok=3):
    pg.evaluate(
        """({stok, minstok}) => {
          const hari = new Date().toISOString().slice(0, 10);
          const d = {
            meta: { versi: 2, dibuat: new Date().toISOString() },
            warung: {
              id: 'w1', nama: 'Warung Uji', pemilik: 'Uji', wa: '6281200000011',
              menu: [{
                id: 'mn1', nama: 'Nasi Goreng', harga: 15000, kategori: 'Makanan',
                ket: '', foto: null, stok, stokMin: minstok, hargaBeli: 9000, satuan: 'porsi',
              }],
              bayar: {},
            },
            catatan: [{
              id: 'ct1', tgl: hari, omzet: 30000, pengeluaran: 0, jumlahTransaksi: 2,
              item: [{ menuId: 'mn1', nama: 'Nasi Goreng', jumlah: 2, harga: 15000 }],
              catatan: '',
            }],
            stokLog: [],
          };
          localStorage.setItem('wgd-pemilik-v1', JSON.stringify(d));
        }""",
        {"stok": stok, "minstok": minstok},
    )


with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    ctx = br.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)

    pg.goto(B + "pemilik/", wait_until="load")
    pg.wait_for_timeout(1200)
    bantu.masuk_cepat(pg, "pemilik")
    pg.wait_for_timeout(1200)

    # ── migrasi data versi 1 ────────────────────────────────
    pg.evaluate(
        """()=>localStorage.setItem('wgd-pemilik-v1', JSON.stringify({
          meta: { versi: 1, dibuat: 'lama' },
          warung: { id: 'w1', nama: 'Warung Lama', menu: [] },
          catatan: [{ tgl: '2026-12-01', omzet: 1000, pengeluaran: 0,
                      jumlahTransaksi: 1, item: [] }],
        }))"""
    )
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1500)
    d = db(pg)
    cek("migrasi: versi data naik ke 3", d["meta"]["versi"] == 3, d["meta"]["versi"])
    cek("migrasi: stokLog dibuat", isinstance(d.get("stokLog"), list))
    cek("migrasi: utang dibuat", isinstance(d.get("utang"), list))
    cek("migrasi: catatan lama tetap ada", len(d.get("catatan", [])) == 1)

    # ── data rusak disalin, bukan ditimpa ───────────────────
    pg.evaluate("()=>localStorage.setItem('wgd-pemilik-v1', '{rusak')")
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1400)
    kunci = pg.evaluate("()=>Object.keys(localStorage).filter(k=>k.includes('-rusak-'))")
    cek("data rusak: salinan disimpan", len(kunci) >= 1, kunci[:1])
    cek("data rusak: aplikasi tetap terbuka", pg.query_selector("#view") is not None)

    # ── stok awal ──────────────────────────────────────────
    seed(pg)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1400)
    pg.click('[data-tab="menu"]')
    pg.wait_for_timeout(800)
    teks = pg.inner_text("#view")
    cek("menu: ringkasan stok tampil", "Stok & inventaris" in teks)
    cek("menu: nilai inventaris dihitung", "72.000" in teks, "8 x 9.000")
    cek("menu: status aman (8 > min 3)", "Aman" in teks)
    cek("menu: tombol atur stok ada", pg.locator("[data-stok-menu]").count() == 1)

    # ── stok masuk lewat modal ─────────────────────────────
    pg.click('[data-stok-menu="0"]')
    pg.wait_for_timeout(400)
    pg.select_option("#stokJenis", "masuk")
    pg.fill("#stokJumlah", "5")
    pg.fill("#stokKet", "belanja pasar")
    pg.click("#simpanStok")
    pg.wait_for_timeout(900)
    d = db(pg)
    cek("stok masuk: 8 + 5 = 13", d["warung"]["menu"][0]["stok"] == 13, d["warung"]["menu"][0]["stok"])
    cek("stok masuk: tercatat di riwayat", len(d.get("stokLog", [])) >= 1)

    # ── penjualan mengurangi stok ──────────────────────────
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(800)
    pg.locator('[data-item] [data-f="jumlah"]').first.fill("4")
    pg.click("#simpan")
    pg.wait_for_timeout(1000)
    d = db(pg)
    # Catatan awal sudah berisi 2 terjual; mengubah 2 -> 4 menjual 2 lagi.
    cek("penjualan: stok 13 − 2 = 11", d["warung"]["menu"][0]["stok"] == 11, d["warung"]["menu"][0]["stok"])
    log = d.get("stokLog", [])
    cek("penjualan: log 'keluar' 2", any(x["jenis"] == "keluar" and x["jumlah"] == 2 for x in log))

    # ── edit jumlah mengembalikan selisih ──────────────────
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(700)
    pg.locator('[data-item] [data-f="jumlah"]').first.fill("2")
    pg.click("#simpan")
    pg.wait_for_timeout(1000)
    d = db(pg)
    cek("edit jumlah: stok 11 + 2 = 13", d["warung"]["menu"][0]["stok"] == 13, d["warung"]["menu"][0]["stok"])
    cek("edit jumlah: log 'masuk' 2", any(x["jenis"] == "masuk" and x["jumlah"] == 2 for x in d["stokLog"]))

    # ── hapus catatan mengembalikan stok ───────────────────
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(800)
    pg.click("[data-hapus]")
    pg.wait_for_timeout(400)
    pg.click("[data-ya]")
    pg.wait_for_timeout(1000)
    d = db(pg)
    cek("hapus catatan: stok 13 + 2 = 15", d["warung"]["menu"][0]["stok"] == 15, d["warung"]["menu"][0]["stok"])
    cek("hapus catatan: catatan kosong", len(d["catatan"]) == 0)

    # ── stok menipis ───────────────────────────────────────
    seed(pg, stok=2, minstok=3)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1400)
    pg.click('[data-tab="catat"]')
    pg.wait_for_timeout(700)
    cek("catat: peringatan stok menipis", "menipis" in pg.inner_text("#view").lower())
    pg.click('[data-tab="menu"]')
    pg.wait_for_timeout(700)
    cek("menu: lencana Menipis", "Menipis" in pg.inner_text("#view"))

    # ── ringkasan berbasis aturan ──────────────────────────
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(900)
    teks = pg.inner_text("#view")
    cek("ringkasan: kartu tampil", "Ringkasan Usaha" in teks)
    cek("ringkasan: laba bulan ini", "Laba bulan ini" in teks)
    cek("ringkasan: menyebut barang menipis", "barang menipis" in teks.lower())
    cek("ringkasan: menyebut produk terlaris", "Nasi Goreng" in teks)
    cek("ringkasan: tanpa NaN/undefined", "NaN" not in teks and "undefined" not in teks)

    # ── utang & piutang ────────────────────────────────────
    pg.click('[data-tab="riwayat"]')
    pg.wait_for_timeout(900)
    pg.click("#tambahUtang")
    pg.wait_for_timeout(400)
    pg.fill("#utNama", "Toko Sembako Jaya")
    pg.fill("#utJumlah", "50000")
    kemarin = pg.evaluate("()=>new Date(Date.now()-864e5).toISOString().slice(0,10)")
    pg.fill("#utJatuh", kemarin)
    pg.fill("#utKet", "belanja mingguan")
    pg.click("#simpanUtang")
    pg.wait_for_timeout(900)
    d = db(pg)
    cek("utang: tersimpan", len(d.get("utang", [])) == 1 and d["utang"][0]["nama"] == "Toko Sembako Jaya")
    teks = pg.inner_text("#view")
    cek("utang: total tampil", "50.000" in teks)
    cek("utang: lewat tempo ditandai", "lewat tempo" in teks.lower())
    cek("ringkasan: mengingatkan tagihan lewat tempo", "lewat jatuh tempo" in teks.lower())
    pg.click("[data-lunas-utang]")
    pg.wait_for_timeout(400)
    pg.click("[data-ya]")
    pg.wait_for_timeout(900)
    d = db(pg)
    cek("utang: ditandai lunas", d["utang"][0]["lunas"] is True)
    cek("utang: total utang kembali 0", "Rp 0" in pg.inner_text("#view"))

    # ── cadangan otomatis sebelum hapus, lalu pulihkan ─────
    pg.click('[data-tab="warung"]')
    pg.wait_for_timeout(800)
    pg.click('#hapusSemua')
    pg.wait_for_timeout(400)
    pg.click('[data-ya]')
    pg.wait_for_timeout(900)
    cek("hapus semua: data kosong", len(db(pg).get("catatan", [])) == 0)
    cek("hapus semua: tombol cadangan muncul", pg.query_selector("#pulihkanCadangan") is not None)
    if pg.query_selector("#pulihkanCadangan"):
        pg.click("#pulihkanCadangan")
        pg.wait_for_timeout(900)
        d = db(pg)
        cek("pulihkan: warung kembali", d.get("warung", {}).get("nama") == "Warung Uji", d.get("warung", {}).get("nama"))
        cek("pulihkan: catatan kembali", len(d.get("catatan", [])) == 1)

    # ── tanpa galat & tanpa geser samping ──────────────────
    cek("tidak ada galat JS", not errs, errs[:2])
    cek("tidak ada geser samping", pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))

    br.close()

print("=" * 64)
print(f"HASIL STOK: {sum(hasil)} lulus, {len(hasil)-sum(hasil)} gagal, dari {len(hasil)} uji")
print("=" * 64)
sys.exit(0 if all(hasil) else 1)
