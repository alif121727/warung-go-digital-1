#!/usr/bin/env python3
"""Buat tangkapan layar asli untuk halaman panduan dan beranda.

Jalankan setelah server statis aktif:

    python3 -m http.server 12000
    python3 scripts/buat-tangkapan-panduan.py

Hasil disimpan di `warung-go-digital/gambar/panduan/`. Tangkapan memakai
data contoh yang disuntikkan ke localStorage, bukan data pengguna.
"""
import os
import sys

from playwright.sync_api import sync_playwright

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(AKAR, "uji"))
from importlib import import_module

bantu = import_module("bantu-masuk")

B = "http://localhost:12000/warung-go-digital/"
OUT = os.path.join(AKAR, "warung-go-digital", "gambar", "panduan")


def hari(n):
    from datetime import date, timedelta
    return (date.today() - timedelta(days=n)).isoformat()


SEED_PEMILIK = """() => {
  const hari = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const catatan = [];
  for (let d = 0; d < 24; d++) {
    if (d === 3 || d === 8) continue;
    const omzet = 240000 + ((d * 47) % 160) * 1000;
    catatan.push({
      id: 'ct-' + d, tgl: hari(d), omzet,
      pengeluaran: Math.round(omzet * (0.24 + (d % 4) / 100)),
      kategoriPengeluaran: ['Belanja bahan', 'Operasional', 'Gaji'][d % 3],
      jumlahTransaksi: 9 + (d * 3) % 18,
      item: [
        { nama: 'Nasi Goreng', jumlah: 3 + d % 5, harga: 15000 },
        { nama: 'Es Teh', jumlah: 4, harga: 5000 },
      ],
      catatan: '',
    });
  }
  localStorage.setItem('wgd-pemilik-v1', JSON.stringify({
    meta: { versi: 4, dibuat: new Date().toISOString() },
    warung: {
      id: 'wr-panduan', nama: 'Warung Bu Sari', pemilik: 'Bu Sari', wa: '6281234567890',
      alamat: 'Purwokerto', jenis: 'Warung makan',
      menu: [
        { id: 'm1', nama: 'Nasi Goreng', harga: 15000, stok: 4, stokMin: 5, hargaBeli: 9000 },
        { id: 'm2', nama: 'Es Teh', harga: 5000, stok: 20, stokMin: 5, hargaBeli: 2000 },
        { id: 'm3', nama: 'Ayam Bakar', harga: 22000, stok: 8, stokMin: 4, hargaBeli: 15000 },
      ],
    },
    catatan, stokLog: [], utang: [], pemasok: [], pembelian: [], pelanggan: [], audit: [], outlets: [],
  }));
  localStorage.setItem('wgd-pesanan-pemilik-v1', JSON.stringify([
    {
      id: 'ps-panduan-1', warungId: 'wr-panduan', nama: 'Rina', meja: 'Meja 2',
      layanan: 'makan', item: [{ nama: 'Nasi Goreng', jumlah: 2, harga: 15000 }, { nama: 'Es Teh', jumlah: 2, harga: 5000 }],
      total: 40000, status: 'menunggu', dibuat: new Date(Date.now() - 8 * 60000).toISOString(),
      batas: new Date(Date.now() + 22 * 60000).toISOString(), hargaSumber: 'server',
    },
    {
      id: 'ps-panduan-2', warungId: 'wr-panduan', nama: 'Adi', meja: 'Meja 4',
      layanan: 'bungkus', item: [{ nama: 'Ayam Bakar', jumlah: 1, harga: 22000 }, { nama: 'Es Teh', jumlah: 1, harga: 5000 }],
      total: 27000, status: 'dibayar-klaim', dibuat: new Date(Date.now() - 35 * 60000).toISOString(),
      batas: new Date(Date.now() - 5 * 60000).toISOString(), hargaSumber: 'server',
    },
  ]));
}"""

SEED_ADMIN = """() => {
  const hari = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const nama = ['Warung Bu Sari', 'Warung Pak Budi', 'Warung Mbak Rina', 'Warung Mas Adi'];
  const alamat = ['Purwokerto', 'Sokaraja', 'Banyumas', 'Purbalingga'];
  const mitra = {};
  nama.forEach((nm, i) => {
    const catatan = [];
    for (let d = 0; d < 30; d++) {
      if ((d + i) % 5 === 0) continue;
      const omzet = 180000 + ((i * 37 + d * 53) % 220) * 1000;
      catatan.push({
        id: 'c' + i + '-' + d, tgl: hari(d), omzet,
        pengeluaran: Math.round(omzet * 0.3), jumlahTransaksi: 8 + (i * 3 + d) % 25,
        item: [{ nama: 'Nasi Goreng', jumlah: 4, harga: 15000 }],
        kategoriPengeluaran: 'Belanja bahan',
      });
    }
    mitra['wr-' + i] = {
      warung: { id: 'wr-' + i, nama: nm, pemilik: 'Pemilik ' + (i + 1), wa: '62812345678' + i,
                alamat: alamat[i], jenis: 'Warung makan', lat: -7.4 + i * 0.02, lng: 109.2 + i * 0.03 },
      catatan, diimpor: new Date().toISOString(),
    };
  });
  localStorage.setItem('wgd-admin-v1', JSON.stringify({
    meta: { versi: 4, dibuat: new Date().toISOString() }, mitra,
    catatan: [], stokLog: [], utang: [], pemasok: [], pembelian: [], pelanggan: [], outlets: [],
    audit: [
      { id: 'a1', waktu: new Date().toISOString(), aksi: 'Impor laporan', detail: 'Warung Bu Sari: +12 catatan', oleh: 'pengelola' },
      { id: 'a2', waktu: new Date(Date.now() - 3600000).toISOString(), aksi: 'Hapus mitra', detail: 'Warung Lama', oleh: 'pengelola' },
    ],
  }));
}"""


def tangkap(pg, nama):
    pg.screenshot(path=os.path.join(OUT, nama), animations="disabled")


def buka_owner(b, nama_file, pilih=None, lebar=1440, tinggi=900, mobile=False):
    c = b.new_context(viewport={"width": lebar, "height": tinggi},
                      is_mobile=mobile, has_touch=mobile,
                      device_scale_factor=2 if mobile else 1.5)
    pg = c.new_page()
    pg.goto(B + "pemilik/", wait_until="load")
    pg.wait_for_timeout(500)
    bantu.masuk_cepat(pg, "pemilik")
    pg.evaluate(SEED_PEMILIK)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(900)
    # Sembunyikan panduan awal agar tangkapan menampilkan isi tab, bukan checklist.
    try:
        pg.click("#tutupPanduan", timeout=1200)
        pg.wait_for_timeout(250)
    except Exception:
        pass
    if pilih:
        if mobile:
            pg.click(f'[data-tab="{pilih}"]')
        else:
            pg.click(f'[data-side-tab="{pilih}"]')
        pg.wait_for_timeout(700)
    tangkap(pg, nama_file)
    c.close()


def buka_admin(b, nama_file, pilih="dasbor", lebar=1440, tinggi=900):
    c = b.new_context(viewport={"width": lebar, "height": tinggi}, device_scale_factor=1.5)
    pg = c.new_page()
    pg.goto(B + "admin/", wait_until="load")
    pg.wait_for_timeout(500)
    bantu.masuk_cepat(pg, "pengelola")
    pg.evaluate(SEED_ADMIN)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(900)
    if pilih:
        pg.click(f'[data-side-tab="{pilih}"]')
        pg.wait_for_timeout(700)
    tangkap(pg, nama_file)
    c.close()


def buka_tutorial(b):
    """Tutorial pertama kali hanya muncul di mode aplikasi (APK/PWA)."""
    c = b.new_context(viewport={"width": 390, "height": 844},
                      is_mobile=True, has_touch=True, device_scale_factor=2)
    pg = c.new_page()
    pg.add_init_script("window.Capacitor={isNativePlatform:()=>true,Plugins:{}}")
    pg.goto(B + "pemilik/", wait_until="load")
    pg.wait_for_timeout(500)
    bantu.masuk_cepat(pg, "pemilik")
    pg.evaluate(SEED_PEMILIK)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1600)
    tangkap(pg, "tutorial-pemilik.png")
    c.close()


def main():
    os.makedirs(OUT, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])

        buka_owner(b, "pemilik-dasbor.png", pilih="dasbor")
        buka_owner(b, "pemilik-catat.png", pilih="catat", lebar=430, tinggi=932, mobile=True)
        buka_owner(b, "pemilik-menu.png", pilih="menu", lebar=430, tinggi=932, mobile=True)
        buka_owner(b, "pemilik-pesanan.png", pilih="pesanan", lebar=430, tinggi=932, mobile=True)
        buka_owner(b, "pemilik-kirim.png", pilih="kirim", lebar=430, tinggi=932, mobile=True)
        buka_tutorial(b)
        buka_admin(b, "admin-ringkasan.png", pilih="ringkasan")
        buka_admin(b, "admin-mitra.png", pilih="mitra")

        c = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1.5)
        pg = c.new_page()
        pg.goto(B + "app/", wait_until="load")
        pg.wait_for_timeout(500)
        pg.evaluate("() => Store.muatContoh()")
        pg.reload(wait_until="load")
        pg.wait_for_timeout(900)
        tangkap(pg, "panel-mitra-dasbor.png")
        c.close()

        b.close()
    print("Tangkapan panduan tersimpan di", OUT)


if __name__ == "__main__":
    main()
