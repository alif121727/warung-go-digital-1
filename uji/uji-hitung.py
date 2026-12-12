"""Uji perhitungan keuangan — bukan sekadar tampilan.

Yang diuji di sini adalah rumus yang dipakai aplikasi untuk menampilkan uang:
ringkasan omzet/laba, item terlaris, laporan bulanan, tren, dan metode bayar.
Semua angka harapan ditulis eksplisit, sehingga kesalahan pembulatan atau
penggabungan akan langsung terlihat.

Jalankan (server statis di port 12000):
    python3 uji/uji-hitung.py
"""
import sys

from playwright.sync_api import sync_playwright

BASE = "http://localhost:12000/warung-go-digital/"
hasil = []


def cek(nama, ok, info=""):
    hasil.append((nama, ok, info))
    print(("LULUS  " if ok else "GAGAL  ") + nama + ("  " + str(info) if not ok else ""))


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])

    # ── Data (aplikasi Pemilik) ──────────────────────────────
    pg = b.new_page()
    pg.goto(BASE + "pemilik/", wait_until="load")
    pg.wait_for_timeout(700)

    r = pg.evaluate(
        """() => {
            const catatan = [
              { tgl: '2026-12-01', omzet: 100000, pengeluaran: 40000, jumlahTransaksi: 10,
                item: [{ nama: 'Nasi Goreng', jumlah: 5, harga: 15000 },
                       { nama: 'Es Teh', jumlah: 10, harga: 5000 }] },
              { tgl: '2026-12-02', omzet: 50000, pengeluaran: 10000, jumlahTransaksi: 5,
                item: [{ nama: 'nasi goreng ', jumlah: 2, harga: 15000 },
                       { nama: 'Ayam Bakar', jumlah: 1, harga: 22000 }] },
            ];
            return {
              ringkas: Data.ringkas(catatan),
              laris: Data.itemTerlaris(catatan),
              perBulan: Data.perBulan(catatan, 2),
              gabung: Data.gabungCatatan(
                [{ tgl: '2026-12-01', omzet: 1 }, { tgl: '2026-12-02', omzet: 2 }],
                [{ tgl: '2026-12-01', omzet: 99 }]),
            };
        }"""
    )
    cek("ringkas: total omzet", r["ringkas"]["totalOmzet"] == 150000, r["ringkas"])
    cek("ringkas: total pengeluaran", r["ringkas"]["totalPengeluaran"] == 50000, r["ringkas"])
    cek("ringkas: laba = omzet - pengeluaran", r["ringkas"]["laba"] == 100000, r["ringkas"])
    cek("ringkas: rata omzet per hari", r["ringkas"]["rataOmzet"] == 75000, r["ringkas"])
    cek("ringkas: hari tercatat", r["ringkas"]["hariTercatat"] == 2, r["ringkas"])
    cek("ringkas: total transaksi", r["ringkas"]["totalTransaksi"] == 15, r["ringkas"])
    cek("ringkas: total item", r["ringkas"]["totalItem"] == 18, r["ringkas"])

    laris = r["laris"]
    cek("itemTerlaris: urut jumlah terbanyak", laris[0]["nama"].lower().strip() == "es teh", laris)
    cek("itemTerlaris: nama beda huruf/spasi digabung",
        sum(1 for x in laris if x["nama"].lower().strip() == "nasi goreng") == 1, laris)
    nasi = next(x for x in laris if x["nama"].lower().strip() == "nasi goreng")
    cek("itemTerlaris: jumlah nasi goreng 7", nasi["jumlah"] == 7, nasi)
    cek("itemTerlaris: omzet nasi goreng 105000", nasi["omzet"] == 105000, nasi)
    cek("itemTerlaris: ayam bakar 22000", next(x for x in laris if x["nama"] == "Ayam Bakar")["omzet"] == 22000, laris)

    pb = r["perBulan"]
    cek("perBulan: dua bulan", len(pb) == 2, pb)
    cek("perBulan: Desember 150000", pb[-1]["omzet"] == 150000, pb)

    cek("gabungCatatan: tanggal sama ditimpa",
        len(r["gabung"]) == 2 and
        next(x for x in r["gabung"] if x["tgl"] == "2026-12-01")["omzet"] == 99, r["gabung"])
    cek("gabungCatatan: urut terbaru dulu", r["gabung"][0]["tgl"] == "2026-12-02", r["gabung"])

    # Berkas laporan: validasi dan pembersihan angka.
    r = pg.evaluate(
        """() => {
            const sah = { wgd: 1, jenis: 'laporan-harian',
              warung: { id: 'w1', nama: 'Warung Uji' },
              catatan: [{ tgl: '2026-12-01', omzet: -500, pengeluaran: '12000',
                          jumlahTransaksi: 3.6, item: [{ nama: 'Teh', jumlah: -2, harga: 5000 }] }] };
            const out = {};
            try { out.sah = Data.bacaLaporan(JSON.stringify(sah)); } catch (e) { out.sah = e.message; }
            try { Data.bacaLaporan('{"wgd":2}'); out.salah = 'lolos'; }
            catch (e) { out.salah = e.message; }
            try { Data.bacaLaporan('bukan json'); out.rusak = 'lolos'; }
            catch (e) { out.rusak = e.message; }
            return out;
        }"""
    )
    cek("bacaLaporan: omzet negatif jadi 0", r["sah"]["catatan"][0]["omzet"] == 0, r["sah"])
    cek("bacaLaporan: pengeluaran string jadi angka", r["sah"]["catatan"][0]["pengeluaran"] == 12000, r["sah"])
    cek("bacaLaporan: jumlah transaksi dibulatkan", r["sah"]["catatan"][0]["jumlahTransaksi"] == 4, r["sah"])
    cek("bacaLaporan: jumlah item negatif jadi 0", r["sah"]["catatan"][0]["item"][0]["jumlah"] == 0, r["sah"])
    cek("bacaLaporan: penanda salah ditolak", "bukan laporan" in r["salah"], r["salah"])
    cek("bacaLaporan: JSON rusak ditolak", "JSON" in r["rusak"], r["rusak"])
    pg.close()

    # ── Store (Panel Mitra) ─────────────────────────────────
    pg = b.new_page()
    pg.goto(BASE + "app/", wait_until="load")
    pg.wait_for_timeout(700)

    r = pg.evaluate(
        """() => {
            Store.kosongkan();
            const now = new Date();
            const p = Store.periodeDari(now.toISOString());
            const tgl = now.toISOString().slice(0, 10);
            const lalu = new Date(now.getFullYear(), now.getMonth() - 1, 10);
            const pLalu = Store.periodeDari(lalu.toISOString());

            Store.add('warung', { id: 'w1', nama: 'Satu', status: 'aktif', ratingMaps: 4.6,
                                  paket: 'Hemat', tglDaftar: tgl, tglLanggananSampai: '2099-01-01' });
            Store.add('warung', { id: 'w2', nama: 'Dua', status: 'aktif', ratingMaps: 4.0,
                                  paket: 'Platinum', tglDaftar: tgl, tglLanggananSampai: '' });
            Store.add('warung', { id: 'w3', nama: 'Tiga', status: 'pending', ratingMaps: 3.0,
                                  paket: 'Premium', tglDaftar: tgl, tglLanggananSampai: '' });
            Store.add('transaksi', { id: 't1', warungId: 'w1', tgl, jumlah: 100000,
                                     jenis: 'paket', metode: 'transfer', status: 'lunas' });
            Store.add('transaksi', { id: 't2', warungId: 'w2', tgl, jumlah: 50000,
                                     jenis: 'langganan', metode: 'tunai', status: 'lunas' });
            Store.add('transaksi', { id: 't3', warungId: 'w1', tgl, jumlah: 25000,
                                     jenis: 'paket', metode: 'transfer', status: 'pending' });
            Store.add('transaksi', { id: 't4', warungId: 'w1', tgl: lalu.toISOString().slice(0, 10),
                                     jumlah: 80000, jenis: 'paket', metode: 'transfer', status: 'lunas' });
            Store.add('rating', { id: 'r1', warungId: 'w1', tgl, skor: 5, sumber: 'maps', balas: '' });
            Store.add('rating', { id: 'r2', warungId: 'w2', tgl, skor: 3, sumber: 'internal', balas: 'Terima kasih' });
            Store.add('promo', { id: 'pr1', mulai: tgl, aktif: true, terkirim: 100, dibaca: 60, klik: 12 });
            Store.add('foto', { id: 'f1', tgl, status: 'terbit' });
            Store.add('katalog', { id: 'k1', aktif: true });

            const l = Store.laporanBulanan(p);
            const ring = Store.ringkas();
            const tren = Store.trenPendapatan(6);
            const metode = Store.perMetode(p);
            const kosong = (() => {
              Store.kosongkan();
              const l2 = Store.laporanBulanan(p);
              const r2 = Store.ringkas();
              const t2 = Store.trenPendapatan(3);
              return { l2, r2, t2 };
            })();
            return { p, pLalu, l, ring, tren, metode, kosong };
        }"""
    )

    l = r["l"]
    cek("laporan: pendapatan hanya lunas", l["pendapatan"]["total"] == 150000, l["pendapatan"])
    cek("laporan: paket 100000", l["pendapatan"]["paket"] == 100000, l["pendapatan"])
    cek("laporan: langganan 50000", l["pendapatan"]["langganan"] == 50000, l["pendapatan"])
    cek("laporan: transaksi total 3", l["transaksi"]["total"] == 3, l["transaksi"])
    cek("laporan: pending 1", l["transaksi"]["pending"] == 1, l["transaksi"])
    cek("laporan: nilai pending 25000", l["transaksi"]["nilaiPending"] == 25000, l["transaksi"])
    cek("laporan: aktif 2 dari 3", l["warung"]["aktif"] == 2 and l["warung"]["total"] == 3, l["warung"])
    cek("laporan: rata rating Maps 4.3", l["rating"]["rataMaps"] == 4.3, l["rating"])
    cek("laporan: rata ulasan baru 4", l["rating"]["rataUlasanBaru"] == 4.0, l["rating"])
    cek("laporan: perlu balas 1", l["rating"]["perluBalas"] == 1, l["rating"])
    cek("laporan: promo terkirim 100", l["promo"]["terkirim"] == 100, l["promo"])
    cek("laporan: foto terbit 1", l["foto"]["terbit"] == 1, l["foto"])
    cek("laporan: katalog aktif 1", l["katalog"]["aktif"] == 1, l["katalog"])

    metode = {m["metode"]: m["jumlah"] for m in r["metode"]}
    cek("metode: transfer 100000", metode.get("transfer") == 100000, r["metode"])
    cek("metode: tunai 50000", metode.get("tunai") == 50000, r["metode"])

    ring = r["ring"]
    cek("ringkas: pendapatan bulan ini 150000", ring["pendapatanBulan"] == 150000, ring)
    cek("ringkas: pendapatan bulan lalu 80000", ring["pendapatanLalu"] == 80000, ring)
    cek("ringkas: pertumbuhan 87.5%", abs(ring["pertumbuhan"] - 87.5) < 1e-9, ring)
    cek("ringkas: warung aktif 2", ring["aktif"] == 2, ring)
    cek("ringkas: langganan aktif 1", ring["langgananAktif"] == 1, ring)
    cek("ringkas: belum bayar 1", ring["belumBayar"] == 1, ring)
    cek("ringkas: rating rata 4.3", abs(ring["ratingRata"] - 4.3) < 1e-9, ring)

    tren = r["tren"]
    cek("tren: enam bulan", len(tren) == 6, tren)
    cek("tren: total bulan ini 150000", tren[-1]["total"] == 150000, tren[-1])
    cek("tren: paket + langganan = total",
        all(abs(x["paket"] + x["langganan"] - x["total"]) < 1e-9 for x in tren), tren)

    k = r["kosong"]
    cek("kosong: pendapatan 0", k["l2"]["pendapatan"]["total"] == 0, k["l2"]["pendapatan"])
    cek("kosong: rata rating 0 (bukan NaN)", k["l2"]["rating"]["rataMaps"] == 0, k["l2"]["rating"])
    cek("kosong: ringkas tanpa NaN",
        all(isinstance(v, (int, float)) and v == v for v in
            [k["r2"]["pendapatanBulan"], k["r2"]["pertumbuhan"], k["r2"]["ratingRata"]]), k["r2"])
    cek("kosong: tren tetap tiga bulan bernilai 0",
        len(k["t2"]) == 3 and all(x["total"] == 0 for x in k["t2"]), k["t2"])

    pg.close()
    b.close()

lulus = sum(1 for _, ok, _ in hasil if ok)
print("=" * 62)
print(f"HASIL HITUNG: {lulus} lulus, {len(hasil) - lulus} gagal, dari {len(hasil)} uji")
sys.exit(0 if lulus == len(hasil) else 1)
