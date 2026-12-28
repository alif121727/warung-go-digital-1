/* ══════════════════════════════════════════════════════════
   app.js — Aplikasi Pemilik Warung
   Catat penjualan & pendapatan harian, lihat riwayat,
   lalu kirim laporan ke pengelola (lewat WhatsApp/berkas).

   Data disimpan di perangkat ini saja (localStorage).
   Pemilik TIDAK bisa melihat data pengelola.
   ══════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const S = Data.buatPenyimpanan('wgd-pemilik-v1');
  const KUNCI_OUTLET = 'wgd-pemilik-outlet-v1';

  const outletTersimpan = () => {
    try { return String(localStorage.getItem(KUNCI_OUTLET) || ''); } catch (e) { return ''; }
  };

  let autoKirim = null;

  const state = {
    tab: 'dasbor',
    dasborHari: 14,
    outletId: outletTersimpan(),
    tgl: Inti.hariIni(),
    draf: null,
    keranjang: [],
    kasirDiskon: 0,
    kasirBayar: 0,
    kasirMetode: 'Tunai',
    adaCatatan: false,
    periodeKirim: 'semua',
    caraKirim: 'berkas',
  };

  /* ── Bantuan data ─────────────────────────────────────── */
  const db = () => S.load();

  // Outlet utama tetap di `warung` agar data lama dan cadangan lama tetap
  // terbaca. Outlet tambahan ada di `outlets`; keduanya diperlakukan sama
  // oleh seluruh modul lewat `warung()`.
  const semuaOutlet = () => {
    const d = db();
    const daftar = [];
    if (d.warung) daftar.push(d.warung);
    for (const o of d.outlets || []) {
      if (o && o.id && !daftar.some((x) => x.id === o.id)) daftar.push(o);
    }
    return daftar;
  };

  const warung = () => {
    const daftar = semuaOutlet();
    if (!daftar.length) return null;
    const id = state.outletId || daftar[0].id;
    return daftar.find((o) => o.id === id) || daftar[0];
  };

  const idOutlet = () => {
    const w = warung();
    return w ? w.id : '';
  };

  const profilLaporan = (w = warung()) => {
    if (!w) return null;
    const induk = (db().warung && db().warung.id) || w.id;
    return { ...w, indukId: induk, outletId: w.id };
  };

  const catatan = () => {
    const d = db();
    const w = warung();
    if (!w) return [];
    const utama = d.warung ? d.warung.id : null;
    return (d.catatan || []).filter((c) => (c.outletId || utama) === w.id);
  };

  const simpanWarung = (w) => {
    if (!w || !w.id) return;
    const d = db();
    const lama = semuaOutlet().find((o) => o.id === w.id) || {};
    const gabung = { ...lama, ...w };
    if (!d.warung || gabung.id === d.warung.id) {
      d.warung = gabung;
    } else {
      if (!Array.isArray(d.outlets)) d.outlets = [];
      const i = d.outlets.findIndex((o) => o.id === gabung.id);
      if (i >= 0) d.outlets[i] = gabung; else d.outlets.push(gabung);
    }
    S.simpanSegera();
  };

  const pelaku = () => {
    try {
      const s = Masuk.sesiAktif('pemilik');
      return s && s.username ? s.username : 'pemilik';
    } catch { return 'pemilik'; }
  };

  const catatAudit = (aksi, detail = '') => {
    const d = db();
    d.audit = [{
      id: Data.uid('au'), waktu: new Date().toISOString(),
      aksi, detail, oleh: pelaku(),
    }, ...(d.audit || [])].slice(0, 200);
    S.simpanSegera();
  };

  // Simpan catatan satu hari; tanggal yang sama ditimpa.
  const simpanCatatan = (rek) => {
    const d = db();
    const w = warung();
    if (!w) return;
    const utama = d.warung ? d.warung.id : null;
    const sama = (c) => c.tgl === rek.tgl && (c.outletId || utama) === w.id;
    const lama = (d.catatan || []).find(sama) || null;
    const lain = (d.catatan || []).filter((c) => !sama(c));
    d.catatan = Data.urut([...lain, { ...rek, outletId: w.id }]);
    terapkanStok(lama ? lama.item : [], rek.item, rek.tgl);
    S.simpanSegera();
  };

  const hapusCatatan = (tgl) => {
    const d = db();
    const w = warung();
    if (!w) return;
    const utama = d.warung ? d.warung.id : null;
    const sama = (c) => c.tgl === tgl && (c.outletId || utama) === w.id;
    const lama = (d.catatan || []).find(sama) || null;
    d.catatan = (d.catatan || []).filter((c) => !sama(c));
    if (lama) terapkanStok(lama.item, [], tgl);
    catatAudit('Hapus catatan', 'Tanggal ' + Inti.tglID(tgl));
    S.simpanSegera();
  };

  const cariCatatan = (tgl) => catatan().find((c) => c.tgl === tgl) || null;

  /* ── Stok & inventaris ───────────────────────────────────
     Stok hanya dilacak bila pemilik sudah mengisinya (null = belum diatur).
     Penjualan harian mengurangi stok; koreksi/hapus catatan mengembalikannya,
     sehingga stok tidak melenceng saat catatan yang sama diedit. */
  const daftarMenu = () => {
    const w = warung();
    return w && Array.isArray(w.menu) ? w.menu : [];
  };

  const stokTerlacak = (m) =>
    m && m.stok !== null && m.stok !== undefined && m.stok !== '' && Number.isFinite(Number(m.stok));

  const kunciItem = (it) =>
    it.menuId ? 'id:' + it.menuId : 'nm:' + String(it.nama || '').trim().toLowerCase();

  const petaJumlah = (items) => {
    const peta = new Map();
    for (const it of items || []) {
      const jumlah = Number(it.jumlah) || 0;
      if (!jumlah) continue;
      const k = kunciItem(it);
      if (k === 'nm:') continue;
      peta.set(k, (peta.get(k) || 0) + jumlah);
    }
    return peta;
  };

  const cariMenuDariKunci = (menu, kunci) => {
    if (kunci.startsWith('id:')) return menu.find((m) => m.id === kunci.slice(3)) || null;
    const nama = kunci.slice(3);
    return menu.find((m) => String(m.nama || '').trim().toLowerCase() === nama) || null;
  };

  const catatLogStok = (d, rek) => {
    if (!Array.isArray(d.stokLog)) d.stokLog = [];
    d.stokLog.unshift({ id: Data.uid('st'), tgl: new Date().toISOString(), ...rek });
    d.stokLog = d.stokLog.slice(0, 500);
  };

  // Selisih jumlah terjual antara catatan lama dan baru. Dipakai untuk
  // penjualan, edit jumlah, dan penghapusan catatan.
  const terapkanStok = (lama, baru, tgl) => {
    const w = warung();
    if (!w || !Array.isArray(w.menu)) return 0;
    const sebelum = petaJumlah(lama);
    const sesudah = petaJumlah(baru);
    const semua = new Set([...sebelum.keys(), ...sesudah.keys()]);
    const d = db();
    let berubah = 0;
    for (const kunci of semua) {
      const delta = (sesudah.get(kunci) || 0) - (sebelum.get(kunci) || 0);
      if (!delta) continue;
      const m = cariMenuDariKunci(w.menu, kunci);
      if (!stokTerlacak(m)) continue;
      const stokBaru = Number(m.stok) - delta;
      m.stok = stokBaru;
      catatLogStok(d, {
        menuId: m.id, nama: m.nama,
        jenis: delta > 0 ? 'keluar' : 'masuk',
        jumlah: Math.abs(delta), stok: stokBaru, ref: tgl,
        ket: delta > 0 ? 'Terjual dari catatan harian' : 'Koreksi catatan harian',
      });
      berubah++;
    }
    if (berubah) {
      simpanWarung(w);
      S.simpanSegera();
    }
    return berubah;
  };

  const ubahStok = (m, jenis, jumlah, ket) => {
    if (!m) return false;
    const angka = Math.max(0, Number(jumlah) || 0);
    if (!angka && jenis !== 'opname') {
      Inti.toast('Jumlah stok harus lebih dari 0', 'err');
      return false;
    }
    const lama = Number(m.stok) || 0;
    const stokBaru = jenis === 'masuk' ? lama + angka
      : jenis === 'keluar' ? lama - angka
      : angka;
    const d = db();
    m.stok = stokBaru;
    catatLogStok(d, {
      menuId: m.id, nama: m.nama,
      jenis: jenis === 'opname' ? 'opname' : jenis,
      jumlah: Math.abs(stokBaru - lama), stok: stokBaru,
      ket: String(ket || '').slice(0, 120),
    });
    simpanWarung(warung());
    catatAudit('Ubah stok', m.nama + ': ' + lama + ' → ' + stokBaru);
    S.simpanSegera();
    return true;
  };

  const stokRendah = () =>
    daftarMenu().filter((m) => stokTerlacak(m) && Number(m.stok) <= (Number(m.stokMin) || 0));

  const nilaiInventaris = () =>
    daftarMenu().reduce((s, m) =>
      s + (stokTerlacak(m) ? Math.max(0, Number(m.stok)) * (Number(m.hargaBeli) || 0) : 0), 0);

  /* ── Pemasok & pembelian ────────────────────────────────
     Pembelian menambah stok dan mencatat harga beli terakhir. Nilainya
     TIDAK otomatis masuk pengeluaran harian agar tidak dihitung dua kali. */
  const daftarPemasok = () => {
    const d = db();
    return Array.isArray(d.pemasok) ? d.pemasok : [];
  };

  const tambahPemasok = (rek) => {
    const d = db();
    if (!Array.isArray(d.pemasok)) d.pemasok = [];
    d.pemasok.unshift({ id: Data.uid('ps'), ...rek, dibuat: new Date().toISOString() });
    catatAudit('Tambah pemasok', rek.nama || '');
    S.simpanSegera();
  };

  const ubahPemasok = (id, rek) => {
    const p = daftarPemasok().find((x) => x.id === id);
    if (!p) return false;
    Object.assign(p, rek);
    catatAudit('Ubah pemasok', rek.nama || p.nama || '');
    S.simpanSegera();
    return true;
  };

  const hapusPemasok = (id) => {
    const d = db();
    d.pemasok = (d.pemasok || []).filter((x) => x.id !== id);
    catatAudit('Hapus pemasok', id);
    S.simpanSegera();
  };

  const saranRestock = () => stokRendah().map((m) => {
    const stok = Number(m.stok) || 0;
    const min = Math.max(1, Number(m.stokMin) || 1);
    return { menu: m, saran: Math.max(1, min * 2 - stok) };
  });

  const catatPembelian = (rek) => {
    const w = warung();
    const m = (w && Array.isArray(w.menu) ? w.menu : []).find((x) => x.id === rek.menuId);
    if (!w || !m) return false;
    const jumlah = Math.max(1, Number(rek.jumlah) || 0);
    const harga = Math.max(0, Number(rek.hargaBeli) || 0);
    const stokLama = stokTerlacak(m) ? Number(m.stok) : 0;
    m.stok = stokLama + jumlah;
    if (harga > 0) m.hargaBeli = harga;
    const d = db();
    catatLogStok(d, {
      menuId: m.id, nama: m.nama, jenis: 'masuk', jumlah,
      stok: m.stok, ref: rek.tgl, ket: rek.pemasokNama ? 'Pembelian dari ' + rek.pemasokNama : 'Pembelian',
    });
    d.pembelian = [{ ...rek, jumlah, hargaBeli: harga, total: jumlah * harga }, ...(d.pembelian || [])].slice(0, 200);
    catatAudit('Catat pembelian', m.nama + ' +' + jumlah + (rek.pemasokNama ? ' dari ' + rek.pemasokNama : ''));
    simpanWarung(w);
    return true;
  };

  /* ── Pelanggan & loyalitas ──────────────────────────────
     Poin hanya dari penjualan kasir, bukan angka yang dikarang. */
  const daftarPelanggan = () => {
    const d = db();
    return Array.isArray(d.pelanggan) ? d.pelanggan : [];
  };

  const tambahPelanggan = (rek) => {
    const d = db();
    if (!Array.isArray(d.pelanggan)) d.pelanggan = [];
    d.pelanggan.unshift({
      id: Data.uid('pl'), ...rek, kunjungan: 0, belanja: 0, poin: 0,
      terakhir: null, dibuat: new Date().toISOString(),
    });
    catatAudit('Tambah pelanggan', rek.nama || '');
    S.simpanSegera();
  };

  const ubahPelanggan = (id, rek) => {
    const p = daftarPelanggan().find((x) => x.id === id);
    if (!p) return false;
    Object.assign(p, rek);
    catatAudit('Ubah pelanggan', rek.nama || p.nama || '');
    S.simpanSegera();
    return true;
  };

  const hapusPelanggan = (id) => {
    const d = db();
    d.pelanggan = (d.pelanggan || []).filter((x) => x.id !== id);
    catatAudit('Hapus pelanggan', id);
    S.simpanSegera();
  };

  const catatKunjungan = (id, total) => {
    const p = daftarPelanggan().find((x) => x.id === id);
    if (!p) return false;
    p.kunjungan = (Number(p.kunjungan) || 0) + 1;
    p.belanja = (Number(p.belanja) || 0) + (Number(total) || 0);
    p.poin = (Number(p.poin) || 0) + Math.floor((Number(total) || 0) / 10000);
    p.terakhir = Inti.hariIni();
    S.simpanSegera();
    return true;
  };

  /* ── Utang & piutang ────────────────────────────────────
     Catatan pengingat, bukan pembukuan otomatis. Nilainya tidak mengurangi
     laba sampai pemilik mencatat pembayarannya sendiri. */
  const daftarUtang = () => {
    const d = db();
    return Array.isArray(d.utang) ? d.utang : [];
  };

  const ringkasUtang = () => {
    const belum = daftarUtang().filter((x) => !x.lunas);
    const hariIni = Inti.hariIni();
    return {
      utang: belum.filter((x) => x.jenis === 'utang').reduce((s, x) => s + (Number(x.jumlah) || 0), 0),
      piutang: belum.filter((x) => x.jenis === 'piutang').reduce((s, x) => s + (Number(x.jumlah) || 0), 0),
      lewat: belum.filter((x) => x.jatuhTempo && x.jatuhTempo < hariIni).length,
    };
  };

  const tambahUtang = (rek) => {
    const d = db();
    if (!Array.isArray(d.utang)) d.utang = [];
    d.utang.unshift({
      id: Data.uid('ut'), ...rek,
      lunas: false, dibuat: new Date().toISOString(),
    });
    catatAudit('Catat ' + (rek.jenis === 'utang' ? 'utang' : 'piutang'), (rek.nama || '') + ' ' + Inti.rupiah(rek.jumlah || 0));
    S.simpanSegera();
  };

  const lunaskanUtang = (id) => {
    const x = daftarUtang().find((u) => u.id === id);
    if (!x) return false;
    x.lunas = true;
    x.tglLunas = new Date().toISOString();
    catatAudit('Lunaskan ' + (x.jenis === 'utang' ? 'utang' : 'piutang'), x.nama || '');
    S.simpanSegera();
    return true;
  };

  const hapusUtang = (id) => {
    const d = db();
    d.utang = (d.utang || []).filter((u) => u.id !== id);
    catatAudit('Hapus utang/piutang', id);
    S.simpanSegera();
  };

  // Ringkasan berbasis aturan: hanya dari catatan yang benar-benar ada.
  // Tidak memakai model bahasa dan tidak mengarang angka atau ramalan.
  const wawasan = () => {
    const daftar = catatan();
    const r = Data.ringkas(daftar);
    const bulanIni = Inti.hariIni().slice(0, 7);
    const bulan = daftar.filter((c) => String(c.tgl).slice(0, 7) === bulanIni);
    const rb = Data.ringkas(bulan);
    const terlaris = Data.itemTerlaris(daftar, 1)[0] || null;
    const rendah = stokRendah();
    const ut = ringkasUtang();
    const saran = [];
    if (ut.lewat) {
      saran.push({ ikon: 'clock', teks: `${ut.lewat} tagihan sudah lewat jatuh tempo. Buka bagian Utang & Piutang di Riwayat.` });
    }
    if (rendah.length) {
      saran.push({ ikon: 'box', teks: `${rendah.length} barang menipis (${rendah.slice(0, 3).map((m) => m.nama).join(', ')}). Periksa tab Menu sebelum kehabisan.` });
    }
    if (terlaris) {
      saran.push({ ikon: 'chart', teks: `${terlaris.nama} paling banyak terjual (${Inti.angka(terlaris.jumlah)}). Pastikan stoknya cukup.` });
    }
    if (rb.totalOmzet > 0 && rb.totalPengeluaran / rb.totalOmzet > 0.5) {
      saran.push({ ikon: 'alert', teks: `Pengeluaran bulan ini ${Math.round((rb.totalPengeluaran / rb.totalOmzet) * 100)}% dari pendapatan. Periksa belanja yang bisa ditekan.` });
    }
    if (rb.totalOmzet > 0 && rb.laba < 0) {
      saran.push({ ikon: 'alert', teks: 'Pengeluaran bulan ini lebih besar dari pendapatan. Catat rincian belanja agar mudah dievaluasi.' });
    }
    if (!saran.length) {
      saran.push({ ikon: 'check', teks: 'Belum ada hal mendesak. Terus catat penjualan dan stok agar ringkasan makin akurat.' });
    }
    return { r, rb, terlaris, rendah, saran: saran.slice(0, 3) };
  };

  /* ── Input uang dengan pemisah ribuan ─────────────────── */
  const formatUang = (n) => (Number(n) ? Number(n).toLocaleString('id-ID') : '');
  const bacaUang = (inp) => Number(String(inp.value).replace(/[^0-9]/g, '')) || 0;
  const pasangUang = (inp) => {
    inp.addEventListener('input', () => {
      const digit = inp.value.replace(/[^0-9]/g, '');
      inp.value = digit ? Number(digit).toLocaleString('id-ID') : '';
    });
  };

  /* ── Draft formulir ───────────────────────────────────── */
  const muatDraf = (tgl) => {
    const ada = cariCatatan(tgl);
    state.adaCatatan = !!ada;
    state.draf = ada
      ? {
          omzet: ada.omzet, pengeluaran: ada.pengeluaran,
          kategoriPengeluaran: ada.kategoriPengeluaran || 'Lainnya',
          jumlahTransaksi: ada.jumlahTransaksi,
          item: (ada.item || []).map((i) => ({ ...i })),
          catatan: ada.catatan || '',
        }
      : { omzet: 0, pengeluaran: 0, kategoriPengeluaran: 'Lainnya', jumlahTransaksi: 0, item: [], catatan: '' };
  };

  /* ═══════════════ Cetak kuitansi ═══════════════ */
  // Satu jalur cetak untuk struk kasir dan kuitansi harian. Jendela kecil
  // dibuka terpisah supaya halaman aplikasi tidak ikut tercetak.
  const bukaCetak = (judul, isi) => {
    const win = window.open('', '_blank', 'width=420,height=680');
    if (!win) { Inti.toast('Peramban memblokir jendela cetak', 'err'); return null; }
    win.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${Inti.esc(judul)}</title><style>
      *{box-sizing:border-box}
      @page{margin:6mm}
      body{font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:#111;padding:18px;max-width:340px;margin:auto}
      h1{font-size:15px;margin:0 0 2px;text-align:center;overflow-wrap:anywhere}
      .t{text-align:center}.d{color:#555;font-size:11.5px;overflow-wrap:anywhere}
      .b{display:flex;justify-content:space-between;gap:10px;margin:3px 0}
      .b span{min-width:0;overflow-wrap:anywhere}
      .b span:last-child{white-space:nowrap;text-align:right}
      .g{border-top:1px dashed #999;margin:9px 0}
      .tot{font-weight:700;font-size:15px}
      .ttd{margin-top:26px;display:flex;justify-content:space-between;gap:20px;font-size:11.5px}
      .ttd div{flex:1;border-top:1px solid #333;padding-top:4px;text-align:center}
      @media print{body{padding:0}}
    </style></head><body>${isi}<script>window.onload=function(){window.focus();window.print()}<\/script></body></html>`);
    win.document.close();
    return win;
  };

  const htmlStruk = (sale) => {
    const w = warung() || {};
    const item = Array.isArray(sale.item) ? sale.item : [];
    return `<h1>${Inti.esc(w.nama || 'Warung')}</h1>
      ${w.alamat ? `<div class="t d">${Inti.esc(w.alamat)}</div>` : ''}
      <div class="t d">Kuitansi penjualan · ${Inti.esc(Inti.waktuID(sale.waktu))}</div>
      ${sale.pelangganNama ? `<div class="t d">Pelanggan: ${Inti.esc(sale.pelangganNama)}</div>` : ''}
      <div class="g"></div>
      ${item.map((x) => `<div class="b"><span>${x.jumlah}× ${Inti.esc(x.nama)}</span><span>${Inti.rupiah(x.harga * x.jumlah)}</span></div>`).join('')}
      <div class="g"></div>
      <div class="b"><span>Subtotal</span><span>${Inti.rupiah(sale.subtotal)}</span></div>
      ${sale.diskon ? `<div class="b"><span>Diskon</span><span>−${Inti.rupiah(sale.diskon)}</span></div>` : ''}
      <div class="b tot"><span>Total</span><span>${Inti.rupiah(sale.total)}</span></div>
      <div class="b"><span>${Inti.esc(sale.metode || 'Tunai')}</span><span>${Inti.rupiah(sale.bayar)}</span></div>
      ${sale.metode === 'Tunai' ? `<div class="b"><span>Kembalian</span><span>${Inti.rupiah(sale.kembali)}</span></div>` : ''}
      <div class="g"></div>
      <div class="t">Terima kasih sudah berbelanja</div>`;
  };

  const htmlKuitansiHarian = (c) => {
    const w = warung() || {};
    const omzet = Number(c.omzet) || 0;
    const keluar = Number(c.pengeluaran) || 0;
    return `<h1>${Inti.esc(w.nama || 'Warung')}</h1>
      ${w.alamat ? `<div class="t d">${Inti.esc(w.alamat)}</div>` : ''}
      <div class="t d">Kuitansi harian · ${Inti.esc(Inti.labelHari(c.tgl))}</div>
      <div class="g"></div>
      <div class="b"><span>Pendapatan</span><span>${Inti.rupiah(omzet)}</span></div>
      <div class="b"><span>Pengeluaran</span><span>${Inti.rupiah(keluar)}</span></div>
      <div class="b tot"><span>Laba</span><span>${Inti.rupiah(omzet - keluar)}</span></div>
      <div class="b"><span>Jumlah transaksi</span><span>${Inti.angka(c.jumlahTransaksi)}</span></div>
      ${c.kategoriPengeluaran && keluar ? `<div class="b"><span>Kategori belanja</span><span>${Inti.esc(c.kategoriPengeluaran)}</span></div>` : ''}
      ${c.catatan ? `<div class="g"></div><div class="d">Catatan: ${Inti.esc(c.catatan)}</div>` : ''}
      <div class="g"></div>
      <div class="d">Dicetak ${Inti.esc(Inti.waktuID(new Date().toISOString()))}</div>
      <div class="ttd"><div>Pemilik</div><div>Pengelola</div></div>`;
  };

  const cetakStruk = (sale) => bukaCetak('Kuitansi penjualan', htmlStruk(sale));

  const bukaKuitansi = (tgl) => {
    const c = catatan().find((x) => x.tgl === tgl);
    if (!c) { Inti.toast('Catatan tidak ditemukan', 'err'); return; }
    const penjualan = Array.isArray(c.penjualan) ? c.penjualan : [];
    const omzet = Number(c.omzet) || 0;
    const keluar = Number(c.pengeluaran) || 0;
    const mod = Inti.modal({
      judul: 'Kuitansi ' + Inti.labelHari(tgl),
      lebar: '560px',
      isi: `
        <div class="tumpuk">
          <div class="kv"><span class="kv__k">Pendapatan</span><span class="kv__v">${Inti.rupiah(omzet)}</span></div>
          <div class="kv"><span class="kv__k">Pengeluaran</span><span class="kv__v">${Inti.rupiah(keluar)}</span></div>
          <div class="kv"><span class="kv__k">Laba</span><span class="kv__v"><b>${Inti.rupiah(omzet - keluar)}</b></span></div>
          <div class="kv"><span class="kv__k">Jumlah transaksi</span><span class="kv__v">${Inti.angka(c.jumlahTransaksi)}</span></div>
        </div>
        <div class="sect" style="margin-top:16px"><h2>Penjualan kasir</h2></div>
        ${penjualan.length ? `<div class="tumpuk">${penjualan.map((s) => `
          <div class="utang-baris">
            <div style="min-width:0">
              <b>${Inti.esc(Inti.waktuID(s.waktu))}</b>
              <div class="dim kecil">${Inti.esc((s.item || []).map((x) => `${x.jumlah}× ${x.nama}`).join(', '))}</div>
              <div class="dim kecil">${(s.item || []).length} item · ${Inti.esc(s.metode || 'Tunai')}${s.pelangganNama ? ' · ' + Inti.esc(s.pelangganNama) : ''}</div>
            </div>
            <div class="utang-aksi">
              <b>${Inti.rupiah(s.total)}</b>
              <button class="btn btn--sm" data-cetak-jual="${Inti.esc(s.id)}">Cetak</button>
            </div>
          </div>`).join('')}</div>`
        : '<p class="dim kecil" style="margin:0">Catatan ini diisi manual, tanpa rincian transaksi kasir.</p>'}
        <p class="dim kecil" style="margin:12px 0 0">Kuitansi harian memuat ringkasan pendapatan, pengeluaran, dan laba hari itu.</p>`,
      aksi: '<button class="btn" data-tutup>Tutup</button><button class="btn btn--pri" id="cetakHarian">Cetak kuitansi harian</button>',
    });
    Inti.q('#cetakHarian', mod).addEventListener('click', () => bukaCetak('Kuitansi harian', htmlKuitansiHarian(c)));
    Inti.qa('[data-cetak-jual]', mod).forEach((b) =>
      b.addEventListener('click', () => {
        const s = penjualan.find((x) => x.id === b.dataset.cetakJual);
        if (s) cetakStruk(s);
      })
    );
  };

  /* ═══════════════ Panduan awal ═══════════════ */
  const KUNCI_PANDUAN = 'wgd-pemilik-panduan-v1';

  const panduanDisembunyikan = () => {
    try { return JSON.parse(localStorage.getItem(KUNCI_PANDUAN) || '{}').sembunyi === true; }
    catch (e) { return false; }
  };

  const aturPanduan = (sembunyi) => {
    try {
      localStorage.setItem(KUNCI_PANDUAN, JSON.stringify({
        sembunyi: !!sembunyi, diubah: new Date().toISOString(),
      }));
    } catch (e) { /* mode privat */ }
  };

  const langkahPanduan = () => {
    const w = warung();
    const menu = w && Array.isArray(w.menu) ? w.menu : [];
    return [
      {
        id: 'profil', selesai: !!(w && w.nama && w.alamat),
        judul: 'Lengkapi data warung', pesan: 'Nama dan alamat dipakai di menu QR.',
        aksi: 'warung', label: 'Isi data',
      },
      {
        id: 'menu', selesai: menu.length > 0,
        judul: 'Tambahkan menu', pesan: 'Menu tampil di halaman QR yang dibuka pelanggan.',
        aksi: 'menu', label: 'Tambah menu',
      },
      {
        id: 'catat', selesai: catatan().length > 0,
        judul: 'Catat penjualan pertama', pesan: 'Pakai kasir cepat atau isi manual.',
        aksi: 'catat', label: 'Catat',
      },
      {
        id: 'kirim', selesai: !!(db().meta && db().meta.terkirim),
        judul: 'Kirim laporan pertama', pesan: 'Pengelola menerima rekap usaha Anda.',
        aksi: 'kirim', label: 'Kirim',
      },
    ];
  };

  const htmlPanduan = () => {
    const langkah = langkahPanduan();
    const selesai = langkah.filter((x) => x.selesai).length;
    if (selesai === langkah.length || panduanDisembunyikan()) return '';
    const persen = Math.round((selesai / langkah.length) * 100);
    return `
      <div class="card" id="panduanAwal">
        <div class="card__head"><h3>Panduan awal</h3><div class="card__spacer"></div><span class="pill">${selesai}/${langkah.length}</span></div>
        <div class="card__body">
          <p class="dim kecil" style="margin-top:0">Empat langkah singkat supaya warung Anda siap menerima pelanggan.</p>
          <div class="kat-bar" style="margin-bottom:12px"><i style="width:${persen}%"></i></div>
          <div class="tumpuk">
            ${langkah.map((x, i) => `
              <div class="utang-baris">
                <div style="min-width:0">
                  <b>${i + 1}. ${Inti.esc(x.judul)}</b>
                  <div class="dim kecil">${Inti.esc(x.pesan)}</div>
                </div>
                <div class="utang-aksi">
                  ${x.selesai ? '<span class="pill pill--hijau">Selesai</span>'
                    : `<button class="btn btn--sm" data-panduan="${x.aksi}">${Inti.esc(x.label)}</button>`}
                </div>
              </div>`).join('')}
          </div>
          <button class="btn btn--sm" id="tutupPanduan" style="margin-top:11px">Sembunyikan panduan</button>
        </div>
      </div>`;
  };

  const htmlPanduanTersembunyi = () => {
    if (!panduanDisembunyikan()) return '';
    if (langkahPanduan().every((x) => x.selesai)) return '';
    return `
    <div class="card">
      <div class="card__head"><h3>Panduan awal</h3></div>
      <div class="card__body">
        <p class="dim kecil" style="margin:0 0 10px">Panduan disembunyikan. Tampilkan lagi bila ingin mengikuti langkah awal.</p>
        <button class="btn btn--sm" id="bukaPanduan">${Inti.ikon('info', '', 14)} Tampilkan panduan</button>
      </div>
    </div>`;
  };

  const pasangPanduan = (root) => {
    const tutup = Inti.q('#tutupPanduan', root);
    if (tutup) tutup.addEventListener('click', () => { aturPanduan(true); render(); });
    const buka = Inti.q('#bukaPanduan', root);
    if (buka) buka.addEventListener('click', () => { aturPanduan(false); render(); });
    Inti.qa('[data-panduan]', root).forEach((b) =>
      b.addEventListener('click', () => pindah(b.dataset.panduan)));
  };

  /* ═══════════════ TAB: CATAT ═══════════════ */
  const renderCatat = (root) => {
    const w = warung();
    if (!w) {
      root.innerHTML = `${htmlPanduan()}<div class="card"><div class="card__body">${Inti.kosong({
        ikon: 'store', judul: 'Isi data warung dulu',
        pesan: 'Sebelum mencatat penjualan, isi nama dan lokasi warung Anda.',
        aksi: '<button class="btn btn--pri" data-pindah="warung">Isi Data Warung</button>',
      })}</div></div>`;
      Inti.qa('[data-pindah]', root).forEach((b) =>
        b.addEventListener('click', () => pindah(b.dataset.pindah))
      );
      pasangPanduan(root);
      return;
    }

    if (!state.draf || state.draf._tgl !== state.tgl) {
      muatDraf(state.tgl);
      state.draf._tgl = state.tgl;
    }
    const d = state.draf;
    const rendah = stokRendah();
    const menuKasir = daftarMenu();

    const stokMenu = (m) => (stokTerlacak(m) ? Number(m.stok) : null);
    const htmlKasir = menuKasir.length ? `
      <div class="card">
        <div class="card__head"><h3>Kasir cepat</h3><div class="card__spacer"></div><span class="pill">${menuKasir.length} menu</span></div>
        <div class="card__body">
          <p class="dim kecil" style="margin-top:0">Ketuk menu untuk menambahkan ke keranjang. Stok berkurang otomatis saat penjualan disimpan.</p>
          <div class="kasir-grid" id="kasirMenu">
            ${menuKasir.map((m) => {
              const stok = stokMenu(m);
              return `<button class="kasir-item" data-kasir-menu="${m.id}" ${stok !== null && stok <= 0 ? 'disabled' : ''}>
                <span class="kasir-item__nama">${Inti.esc(m.nama || 'Tanpa nama')}</span>
                <span class="kasir-item__harga">${Inti.rupiah(m.harga)}</span>
                <span class="kasir-item__stok">${stok === null ? 'stok belum diatur' : stok <= (Number(m.stokMin) || 0) ? `stok ${stok} · menipis` : `stok ${stok}`}</span>
              </button>`;
            }).join('')}
          </div>
          <div id="kasirCart"></div>
        </div>
      </div>` : `
      <div class="card">
        <div class="card__body">
          <p class="dim kecil" style="margin:0 0 9px">Belum ada menu. Tambahkan makanan/minuman dulu agar bisa berjualan lewat kasir cepat.</p>
          <button class="btn btn--sm" data-pindah="menu">${Inti.ikon('menu', '', 14)} Buka tab Menu</button>
        </div>
      </div>`;

    const hitungKasir = () => {
      const sub = state.keranjang.reduce((s, x) => s + (Number(x.harga) || 0) * (Number(x.jumlah) || 0), 0);
      const diskon = Math.min(Math.max(0, Number(state.kasirDiskon) || 0), sub);
      const total = sub - diskon;
      const tunai = state.kasirMetode === 'Tunai';
      const bayar = tunai ? Math.max(0, Number(state.kasirBayar) || 0) : total;
      return { sub, diskon, total, bayar, kembali: Math.max(0, bayar - total), tunai };
    };

    const gambarKeranjang = () => {
      const wadah = Inti.q('#kasirCart', root);
      if (!wadah) return;
      if (!state.keranjang.length) {
        wadah.innerHTML = '<p class="dim kecil" style="margin:11px 0 0">Keranjang masih kosong.</p>';
        return;
      }
      const h = hitungKasir();
      wadah.innerHTML = `
        <div class="kasir-cart">
          ${state.keranjang.map((x, i) => {
            const m = menuKasir.find((y) => y.id === x.menuId);
            const stok = m ? stokMenu(m) : null;
            const penuh = stok !== null && x.jumlah >= stok;
            return `<div class="kasir-row">
              <div class="kasir-row__nama"><b>${Inti.esc(x.nama)}</b><span>${Inti.rupiah(x.harga)}</span></div>
              <div class="kasir-row__aksi">
                <div class="kasir-qty">
                  <button class="btn btn--sm btn--icon" data-kurang-kasir="${i}" aria-label="Kurangi">−</button>
                  <b>${x.jumlah}</b>
                  <button class="btn btn--sm btn--icon" data-tambah-kasir="${i}" aria-label="Tambah" ${penuh ? 'disabled' : ''}>+</button>
                </div>
                <button class="btn btn--sm btn--icon btn--dgr" data-hapus-kasir="${i}" aria-label="Hapus">${Inti.ikon('trash', '', 13)}</button>
              </div>
              <b class="kasir-row__sub">${Inti.rupiah((Number(x.harga) || 0) * x.jumlah)}</b>
            </div>`;
          }).join('')}
        </div>
        <div class="kasir-ringkas">
          <div class="kv"><span class="kv__k">Subtotal</span><span class="kv__v" id="kasirSubtotal">${Inti.rupiah(h.sub)}</span></div>
          <div class="field" style="margin:8px 0">
            <label for="kasirDiskon">Diskon (Rp)</label>
            <input class="inp" id="kasirDiskon" inputmode="numeric" placeholder="0" value="${state.kasirDiskon ? Number(state.kasirDiskon).toLocaleString('id-ID') : ''}">
          </div>
          <div class="kv"><span class="kv__k"><b>Total</b></span><span class="kv__v"><b id="kasirTotal">${Inti.rupiah(h.total)}</b></span></div>
          <div class="field" style="margin:8px 0">
            <label for="kasirPelanggan">Pelanggan (opsional)</label>
            <select class="inp" id="kasirPelanggan">
              <option value="">Tanpa pelanggan</option>
              ${daftarPelanggan().map((x) => `<option value="${x.id}">${Inti.esc(x.nama)}${x.wa ? ' · ' + Inti.esc(x.wa) : ''}</option>`).join('')}
            </select>
            <span class="hint">Poin loyalitas: 1 poin per Rp10.000 belanja. Kelola pelanggan di tab Warung.</span>
          </div>
          <div class="field" style="margin:8px 0">
            <label for="kasirMetode">Metode bayar</label>
            <select class="inp" id="kasirMetode">
              ${['Tunai', 'QRIS', 'Transfer', 'E-wallet'].map((x) => `<option ${state.kasirMetode === x ? 'selected' : ''}>${x}</option>`).join('')}
            </select>
          </div>
          ${h.tunai ? `<div class="field" style="margin:8px 0">
            <label for="kasirBayar">Uang diterima</label>
            <input class="inp" id="kasirBayar" inputmode="numeric" placeholder="0" value="${state.kasirBayar ? Number(state.kasirBayar).toLocaleString('id-ID') : ''}">
          </div>` : ''}
          <div class="kv"><span class="kv__k">Kembalian</span><span class="kv__v" id="kasirKembali">${Inti.rupiah(h.kembali)}</span></div>
          <button class="btn btn--pri btn--blok" id="kasirSimpan" style="margin-top:10px" ${h.tunai && h.bayar < h.total ? 'disabled' : ''}>${Inti.ikon('save')} Simpan penjualan</button>
          <p class="dim kecil" id="kasirHint" style="margin:8px 0 0">${h.tunai && h.bayar < h.total ? 'Uang diterima masih kurang dari total.' : 'Penjualan masuk ke catatan hari ini.'}</p>
        </div>`;

      Inti.qa('[data-kurang-kasir]', wadah).forEach((b) =>
        b.addEventListener('click', () => {
          const i = Number(b.dataset.kurangKasir);
          if (state.keranjang[i].jumlah <= 1) state.keranjang.splice(i, 1);
          else state.keranjang[i].jumlah--;
          gambarKeranjang(); perbaruiTombolKasir();
        }));
      Inti.qa('[data-tambah-kasir]', wadah).forEach((b) =>
        b.addEventListener('click', () => {
          const i = Number(b.dataset.tambahKasir);
          const x = state.keranjang[i];
          const m = menuKasir.find((y) => y.id === x.menuId);
          if (m && stokTerlacak(m) && x.jumlah >= Number(m.stok)) {
            Inti.toast('Stok ' + m.nama + ' tidak cukup', 'err'); return;
          }
          x.jumlah++;
          gambarKeranjang(); perbaruiTombolKasir();
        }));
      Inti.qa('[data-hapus-kasir]', wadah).forEach((b) =>
        b.addEventListener('click', () => {
          state.keranjang.splice(Number(b.dataset.hapusKasir), 1);
          gambarKeranjang(); perbaruiTombolKasir();
        }));

      const diskon = Inti.q('#kasirDiskon', wadah);
      if (diskon) {
        pasangUang(diskon);
        diskon.addEventListener('input', () => {
          state.kasirDiskon = bacaUang(diskon);
          const h2 = hitungKasir();
          Inti.q('#kasirTotal', wadah).textContent = Inti.rupiah(h2.total);
          Inti.q('#kasirKembali', wadah).textContent = Inti.rupiah(h2.kembali);
          const tombol = Inti.q('#kasirSimpan', wadah);
          if (tombol) tombol.disabled = h2.tunai && h2.bayar < h2.total;
          const hint = Inti.q('#kasirHint', wadah);
          if (hint) hint.textContent = h2.tunai && h2.bayar < h2.total ? 'Uang diterima masih kurang dari total.' : 'Penjualan masuk ke catatan hari ini.';
        });
      }
      const metode = Inti.q('#kasirMetode', wadah);
      if (metode) metode.addEventListener('change', () => {
        state.kasirMetode = metode.value;
        if (state.kasirMetode !== 'Tunai') state.kasirBayar = 0;
        gambarKeranjang();
      });
      const bayar = Inti.q('#kasirBayar', wadah);
      if (bayar) {
        pasangUang(bayar);
        bayar.addEventListener('input', () => {
          state.kasirBayar = bacaUang(bayar);
          const h2 = hitungKasir();
          Inti.q('#kasirKembali', wadah).textContent = Inti.rupiah(h2.kembali);
          const tombol = Inti.q('#kasirSimpan', wadah);
          if (tombol) tombol.disabled = h2.tunai && h2.bayar < h2.total;
          const hint = Inti.q('#kasirHint', wadah);
          if (hint) hint.textContent = h2.tunai && h2.bayar < h2.total ? 'Uang diterima masih kurang dari total.' : 'Penjualan masuk ke catatan hari ini.';
        });
      }
      Inti.q('#kasirSimpan', wadah).addEventListener('click', simpanKasir);
    };

    const perbaruiTombolKasir = () => {
      Inti.qa('[data-kasir-menu]', root).forEach((b) => {
        const m = menuKasir.find((x) => x.id === b.dataset.kasirMenu);
        if (!m) return;
        const x = state.keranjang.find((y) => y.menuId === m.id);
        const stok = stokMenu(m);
        b.disabled = (stok !== null && stok <= 0) || (stok !== null && !!x && x.jumlah >= stok);
      });
    };

    const tampilkanStruk = (sale) => {
      const modal = Inti.modal({
        judul: 'Struk penjualan',
        isi: `<div class="struk">
          <div class="struk__tengah"><b>${Inti.esc((warung() || {}).nama || 'Warung')}</b>
            ${(warung() || {}).alamat ? `<div class="dim kecil">${Inti.esc(warung().alamat)}</div>` : ''}
            <div class="dim kecil">${Inti.waktuID(sale.waktu)}</div></div>
          <div class="struk__garis"></div>
          ${sale.item.map((x) => `<div class="struk__baris"><span>${x.jumlah}× ${Inti.esc(x.nama)}</span><span>${Inti.rupiah(x.harga * x.jumlah)}</span></div>`).join('')}
          <div class="struk__garis"></div>
          <div class="struk__baris"><span>Subtotal</span><span>${Inti.rupiah(sale.subtotal)}</span></div>
          ${sale.diskon ? `<div class="struk__baris"><span>Diskon</span><span>−${Inti.rupiah(sale.diskon)}</span></div>` : ''}
          <div class="struk__baris struk__total"><span>Total</span><span>${Inti.rupiah(sale.total)}</span></div>
          <div class="struk__baris"><span>${Inti.esc(sale.metode)}</span><span>${Inti.rupiah(sale.bayar)}</span></div>
          ${sale.metode === 'Tunai' ? `<div class="struk__baris"><span>Kembalian</span><span>${Inti.rupiah(sale.kembali)}</span></div>` : ''}
          <div class="struk__tengah dim kecil" style="margin-top:12px">Terima kasih sudah berbelanja.</div>
        </div>`,
        aksi: '<button class="btn" data-tutup>Tutup</button><button class="btn btn--pri" id="cetakStruk">Cetak</button>',
      });
      Inti.q('#cetakStruk', modal).addEventListener('click', () => cetakStruk(sale));
    };

    const simpanKasir = () => {
      const cart = state.keranjang.filter((x) => x.jumlah > 0);
      if (!cart.length) { Inti.toast('Keranjang masih kosong', 'err'); return; }
      for (const x of cart) {
        const m = menuKasir.find((y) => y.id === x.menuId);
        if (m && stokTerlacak(m) && x.jumlah > Number(m.stok)) {
          Inti.toast('Stok ' + m.nama + ' tidak cukup', 'err'); return;
        }
      }
      const h = hitungKasir();
      if (h.tunai && h.bayar < h.total) { Inti.toast('Uang diterima masih kurang', 'err'); return; }
      const pelangganId = (Inti.q('#kasirPelanggan', root) || {}).value || '';
      const pelanggan = daftarPelanggan().find((x) => x.id === pelangganId) || null;
      const sale = {
        id: Data.uid('pj'), waktu: new Date().toISOString(),
        pelangganId: pelanggan ? pelanggan.id : null,
        pelangganNama: pelanggan ? pelanggan.nama : '',
        item: cart.map((x) => ({ ...x })),
        subtotal: h.sub, diskon: h.diskon, total: h.total,
        metode: state.kasirMetode, bayar: h.bayar, kembali: h.kembali,
      };
      const lama = cariCatatan(state.tgl);
      const itemBaru = (lama && Array.isArray(lama.item) ? lama.item : []).map((x) => ({ ...x }));
      for (const x of cart) {
        const sama = itemBaru.find((y) =>
          (x.menuId && y.menuId === x.menuId) ||
          String(y.nama || '').trim().toLowerCase() === String(x.nama || '').trim().toLowerCase());
        if (sama) sama.jumlah = (Number(sama.jumlah) || 0) + x.jumlah;
        else itemBaru.push({ menuId: x.menuId, nama: x.nama, jumlah: x.jumlah, harga: x.harga });
      }
      simpanCatatan({
        id: (lama && lama.id) || Data.uid('ct'),
        tgl: state.tgl,
        omzet: (Number(lama && lama.omzet) || 0) + h.total,
        pengeluaran: Number(lama && lama.pengeluaran) || 0,
        kategoriPengeluaran: (lama && lama.kategoriPengeluaran) || 'Lainnya',
        jumlahTransaksi: (Number(lama && lama.jumlahTransaksi) || 0) + 1,
        item: itemBaru,
        catatan: (lama && lama.catatan) || '',
        penjualan: [...((lama && lama.penjualan) || []), sale],
        dicatat: new Date().toISOString(),
      });
      if (pelanggan) catatKunjungan(pelanggan.id, h.total);
      state.keranjang = [];
      state.kasirDiskon = 0;
      state.kasirBayar = 0;
      state.kasirMetode = 'Tunai';
      state.draf = null;
      Inti.toast('Penjualan tersimpan', 'ok');
      render();
      tampilkanStruk(sale);
    };

    const pasangKasir = () => {
      Inti.qa('[data-pindah="menu"]', root).forEach((b) =>
        b.addEventListener('click', () => pindah('menu')));
      Inti.qa('[data-kasir-menu]', root).forEach((b) =>
        b.addEventListener('click', () => {
          const m = menuKasir.find((x) => x.id === b.dataset.kasirMenu);
          if (!m) return;
          const x = state.keranjang.find((y) => y.menuId === m.id);
          if (m && stokTerlacak(m) && x && x.jumlah >= Number(m.stok)) {
            Inti.toast('Stok ' + m.nama + ' tidak cukup', 'err'); return;
          }
          if (x) x.jumlah++;
          else state.keranjang.push({ menuId: m.id, nama: m.nama, harga: Number(m.harga) || 0, jumlah: 1 });
          gambarKeranjang(); perbaruiTombolKasir();
        }));
      gambarKeranjang();
      perbaruiTombolKasir();
    };

    root.innerHTML = `
      ${htmlPanduan()}
      <div class="card">
        <div class="card__body" style="padding-bottom:12px">
          <div class="toolbar" style="margin-bottom:0">
            <button class="btn btn--sm btn--icon" id="hariLalu" aria-label="Hari sebelumnya">${Inti.ikon('kiri', '', 15)}</button>
            <div style="flex:1;text-align:center;min-width:0">
              <div style="font-weight:700" id="labelTgl">${Inti.esc(Inti.labelHari(state.tgl))}</div>
              <input type="date" class="inp" id="tgl" value="${state.tgl}" style="margin-top:5px;padding:7px 10px">
            </div>
            <button class="btn btn--sm btn--icon" id="hariDepan" aria-label="Hari berikutnya">${Inti.ikon('kanan', '', 15)}</button>
          </div>
          ${state.adaCatatan ? `<div class="notis notis--hijau" style="margin:12px 0 0">${Inti.ikon('check', '', 18)}<span>Catatan untuk hari ini sudah ada. Mengubah lalu menyimpan akan menimpa yang lama.</span></div>` : ''}
        </div>
      </div>

      ${rendah.length ? `<div class="notis notis--kuning">
        ${Inti.ikon('alert', '', 18)}
        <span><b>${rendah.length} bahan/menu menipis.</b> ${Inti.esc(rendah.slice(0, 3).map((m) => m.nama).join(', '))}${rendah.length > 3 ? ', …' : ''}. Buka tab <b>Menu</b> untuk menambah stok.</span>
      </div>` : ''}

      ${htmlKasir}

      <div class="card">
        <div class="card__head"><h3>Pendapatan & Pengeluaran</h3></div>
        <div class="card__body">
          <div class="field">
            <label for="omzet">Pendapatan hari ini (omzet)</label>
            <div class="inp--gabung inp"><span>Rp</span><input class="inp" id="omzet" inputmode="numeric" placeholder="0" value="${formatUang(d.omzet)}"></div>
          </div>
          <div class="field">
            <label for="pengeluaran">Pengeluaran (belanja, dll.)</label>
            <div class="inp--gabung inp"><span>Rp</span><input class="inp" id="pengeluaran" inputmode="numeric" placeholder="0" value="${formatUang(d.pengeluaran)}"></div>
            <span class="hint">Kosongkan bila tidak ada. Laba dihitung dari pendapatan dikurangi pengeluaran.</span>
          </div>
          <div class="field">
            <label for="kategoriPengeluaran">Kategori pengeluaran</label>
            <select class="inp" id="kategoriPengeluaran">
              ${Data.KATEGORI_PENGELUARAN.map((k) => `<option ${d.kategoriPengeluaran === k ? 'selected' : ''}>${k}</option>`).join('')}
            </select>
            <span class="hint">Dipakai untuk melihat ke mana uang belanja paling banyak pergi.</span>
          </div>
          <div class="field" style="margin-bottom:0">
            <label for="trx">Jumlah transaksi (pembeli)</label>
            <input class="inp" id="trx" inputmode="numeric" placeholder="0" value="${d.jumlahTransaksi || ''}">
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card__head">
          <h3>Rincian barang (opsional)</h3>
          <div class="card__spacer"></div>
          <button class="btn btn--sm" id="tambahItem">${Inti.ikon('plus', '', 14)} Tambah</button>
        </div>
        <div class="card__body" id="daftarItem"></div>
      </div>

      <div class="card">
        <div class="card__body">
          <div class="field" style="margin-bottom:0">
            <label for="catatanHari">Catatan (opsional)</label>
            <textarea class="inp" id="catatanHari" rows="2" placeholder="Mis. ramai karena ada hajatan">${Inti.esc(d.catatan)}</textarea>
          </div>
        </div>
      </div>

      <button class="btn btn--pri btn--blok" id="simpan" style="margin-bottom:15px">
        ${Inti.ikon('save')} Simpan Catatan ${Inti.esc(Inti.labelHari(state.tgl))}
      </button>
    `;

    pasangKasir();
    pasangUang(Inti.q('#omzet', root));
    pasangUang(Inti.q('#pengeluaran', root));

    const gambarItem = () => {
      const wadah = Inti.q('#daftarItem', root);
      if (!state.draf.item.length) {
        wadah.innerHTML = `<p class="dim kecil" style="margin:0">Belum ada rincian. Tekan "Tambah" bila ingin mencatat barang yang terjual (berguna untuk melihat barang terlaris).</p>`;
        return;
      }
      const menu = daftarMenu();
      wadah.innerHTML = state.draf.item.map((it, i) => `
        <div class="tumpuk" data-item="${i}" style="margin-bottom:11px;padding-bottom:11px;border-bottom:1px solid var(--line-2)">
          ${menu.length ? `<select class="inp" data-f="menuId" aria-label="Pilih barang dari menu">
            <option value="">— Barang dari menu (opsional) —</option>
            ${menu.map((m) => `<option value="${Inti.esc(m.id)}" ${it.menuId === m.id ? 'selected' : ''}>${Inti.esc(m.nama || 'Tanpa nama')}${stokTerlacak(m) ? ` · stok ${Number(m.stok)}` : ''}</option>`).join('')}
          </select>` : ''}
          <input class="inp" data-f="nama" placeholder="Nama barang" value="${Inti.esc(it.nama || '')}">
          <div style="display:flex;gap:8px">
            <div class="inp inp--gabung" style="flex:1"><span>Jml</span><input class="inp" data-f="jumlah" inputmode="numeric" placeholder="0" value="${it.jumlah || ''}"></div>
            <div class="inp inp--gabung" style="flex:1.4"><span>Rp</span><input class="inp" data-f="harga" inputmode="numeric" placeholder="0" value="${formatUang(it.harga)}"></div>
            <button class="btn btn--sm btn--icon btn--dgr" data-hapus-item="${i}" aria-label="Hapus baris">${Inti.ikon('trash', '', 14)}</button>
          </div>
        </div>`).join('');

      Inti.qa('[data-item]', wadah).forEach((baris) => {
        const i = Number(baris.dataset.item);
        Inti.qa('[data-f]', baris).forEach((inp) => {
          inp.addEventListener('input', () => {
            const f = inp.dataset.f;
            if (f === 'menuId') {
              state.draf.item[i].menuId = inp.value || null;
              const m = menu.find((x) => x.id === inp.value);
              if (m) {
                state.draf.item[i].nama = m.nama;
                state.draf.item[i].harga = Number(m.harga) || 0;
                gambarItem();
              }
              return;
            }
            state.draf.item[i][f] = f === 'nama' ? inp.value : (f === 'jumlah' ? Number(inp.value.replace(/[^0-9]/g, '')) || 0 : bacaUang(inp));
          });
        });
        const harga = Inti.q('[data-f="harga"]', baris);
        if (harga) pasangUang(harga);
      });
      Inti.qa('[data-hapus-item]', wadah).forEach((b) =>
        b.addEventListener('click', () => {
          state.draf.item.splice(Number(b.dataset.hapusItem), 1);
          gambarItem();
        })
      );
    };
    gambarItem();

    Inti.q('#tambahItem', root).addEventListener('click', () => {
      state.draf.item.push({ menuId: null, nama: '', jumlah: 0, harga: 0 });
      gambarItem();
      const baris = Inti.qa('[data-item]', root).pop();
      const nama = baris && Inti.q('[data-f="nama"]', baris);
      if (nama) nama.focus();
    });

    const gantiTgl = (tgl) => {
      state.tgl = tgl;
      state.draf = null;
      render();
    };
    Inti.q('#tgl', root).addEventListener('change', (e) => gantiTgl(e.target.value || Inti.hariIni()));
    Inti.q('#hariLalu', root).addEventListener('click', () => gantiTgl(Inti.geserHari(state.tgl, -1)));
    Inti.q('#hariDepan', root).addEventListener('click', () => {
      const besok = Inti.geserHari(state.tgl, 1);
      if (besok <= Inti.hariIni()) gantiTgl(besok);
      else Inti.toast('Tidak bisa mencatat tanggal yang belum tiba', 'info');
    });

    Inti.q('#simpan', root).addEventListener('click', () => {
      const omzet = bacaUang(Inti.q('#omzet', root));
      const pengeluaran = bacaUang(Inti.q('#pengeluaran', root));
      const jumlahTransaksi = Number(Inti.q('#trx', root).value.replace(/[^0-9]/g, '')) || 0;
      const catatanHari = Inti.q('#catatanHari', root).value.trim();

      if (!omzet && !pengeluaran && !jumlahTransaksi && !state.draf.item.length) {
        Inti.toast('Isi minimal pendapatan atau pengeluaran', 'err');
        return;
      }

      simpanCatatan({
        id: (cariCatatan(state.tgl) || {}).id || Data.uid('ct'),
        tgl: state.tgl,
        omzet, pengeluaran, jumlahTransaksi,
        kategoriPengeluaran: (Inti.q('#kategoriPengeluaran', root) || {}).value || d.kategoriPengeluaran || 'Lainnya',
        item: state.draf.item
          .filter((i) => i.nama && i.jumlah)
          .map((i) => ({ ...i, menuId: i.menuId || null })),
        catatan: catatanHari,
        dicatat: new Date().toISOString(),
      });
      catatAudit('Simpan catatan', Inti.tglID(state.tgl));
      state.draf = null;
      Inti.toast('Catatan ' + Inti.labelHari(state.tgl).toLowerCase() + ' tersimpan', 'ok');
      render();
    });

    pasangPanduan(root);
  };

  /* ═══════════════ TAB: RIWAYAT ═══════════════ */
  const labelMinggu = (m) => {
    const a = m.mulai;
    const b = m.selesai;
    if (a.slice(0, 7) === b.slice(0, 7)) {
      return `${Number(a.slice(8, 10))}–${Number(b.slice(8, 10))} ${Inti.BULAN_P[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;
    }
    return `${Inti.tglPendek(a)} – ${Inti.tglPendek(b)}`;
  };

  const renderRiwayat = (root) => {
    const daftar = Data.urut(catatan());
    if (!daftar.length) {
      root.innerHTML = `<div class="card"><div class="card__body">${Inti.kosong({
        ikon: 'chart', judul: 'Belum ada catatan',
        pesan: 'Catatan penjualan harian Anda akan tampil di sini setelah disimpan.',
        aksi: '<button class="btn btn--pri" data-pindah="catat">Catat Sekarang</button>',
      })}</div></div>`;
      Inti.qa('[data-pindah]', root).forEach((b) =>
        b.addEventListener('click', () => pindah(b.dataset.pindah))
      );
      return;
    }

    const r = Data.ringkas(daftar);
    const hari = Data.perHari(daftar, 14);
    const terlaris = Data.itemTerlaris(daftar, 6);
    const ww = wawasan();
    const bulanIni = Inti.hariIni().slice(0, 7);
    const perKategori = Data.pengeluaranPerKategori(daftar, bulanIni);
    const maksKategori = perKategori.length ? perKategori[0].jumlah : 1;
    const ut = ringkasUtang();
    const daftarU = [...daftarUtang()].sort((a, b) =>
      (a.lunas ? 1 : 0) - (b.lunas ? 1 : 0) ||
      String(a.jatuhTempo || '9999').localeCompare(String(b.jatuhTempo || '9999')));
    const minggu = Data.mingguTerakhir(daftar, 8);
    const mingguIni = Data.awalMinggu(Inti.hariIni());

    root.innerHTML = `
      <div class="hero">
        <div class="hero__label">Total pendapatan tercatat</div>
        <div class="hero__val">${Inti.rupiah(r.totalOmzet)}</div>
        <div class="hero__sub">${r.hariTercatat} hari tercatat · rata-rata ${Inti.rupiah(r.rataOmzet)}/hari</div>
        <div class="hero__baris">
          <div><div class="hero__k">Laba</div><div class="hero__v">${Inti.rupiah(r.laba)}</div></div>
          <div><div class="hero__k">Pengeluaran</div><div class="hero__v">${Inti.rupiah(r.totalPengeluaran)}</div></div>
          <div><div class="hero__k">Transaksi</div><div class="hero__v">${Inti.angka(r.totalTransaksi)}</div></div>
        </div>
      </div>

      <div class="card" id="kartuMinggu">
        <div class="card__head"><h3>Laporan mingguan</h3><div class="card__spacer"></div>
          <select class="sel" id="pilihMinggu" aria-label="Pilih minggu">
            ${minggu.map((m, i) => `<option value="${i}">${Inti.esc(labelMinggu(m))}${m.mulai === mingguIni ? ' · minggu ini' : ''}</option>`).join('')}
          </select>
        </div>
        <div class="card__body" id="isiMinggu"></div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Ringkasan Usaha</h3><div class="card__spacer"></div><span class="pill">dari catatan</span></div>
        <div class="card__body">
          <div class="kv"><span class="kv__k">Laba bulan ini</span><span class="kv__v">${Inti.rupiah(ww.rb.laba)}</span></div>
          <div class="kv"><span class="kv__k">Pendapatan bulan ini</span><span class="kv__v">${Inti.rupiah(ww.rb.totalOmzet)}</span></div>
          <div class="kv"><span class="kv__k">Pengeluaran bulan ini</span><span class="kv__v">${Inti.rupiah(ww.rb.totalPengeluaran)}</span></div>
          <div class="tumpuk" style="margin-top:11px">
            ${ww.saran.map((x) => `<div class="notis notis--biru" style="margin-bottom:8px">${Inti.ikon(x.ikon, '', 18)}<span>${Inti.esc(x.teks)}</span></div>`).join('')}
          </div>
          <p class="dim kecil" style="margin:8px 0 0">Dihitung dari catatan yang Anda isi. Ini bukan ramalan atau jaminan hasil.</p>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Pengeluaran bulan ini</h3><div class="card__spacer"></div><span class="pill">${Inti.rupiah(ww.rb.totalPengeluaran)}</span></div>
        <div class="card__body">
          ${perKategori.length ? perKategori.map((x) => `
            <div class="kat-baris">
              <div class="kv"><span class="kv__k">${Inti.esc(x.kategori)}</span><span class="kv__v">${Inti.rupiah(x.jumlah)}</span></div>
              <div class="kat-bar"><i style="width:${Math.max(4, Math.round((x.jumlah / maksKategori) * 100))}%"></i></div>
            </div>`).join('') : '<p class="dim kecil" style="margin:0">Belum ada pengeluaran bulan ini. Isi kolom pengeluaran di tab Catat agar rinciannya muncul.</p>'}
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Utang &amp; Piutang</h3><div class="card__spacer"></div><button class="btn btn--sm" id="tambahUtang">${Inti.ikon('plus', '', 14)} Catat</button></div>
        <div class="card__body">
          <div class="stok-grid">
            <div><span>Utang saya</span><b>${Inti.rupiah(ut.utang)}</b></div>
            <div><span>Piutang</span><b>${Inti.rupiah(ut.piutang)}</b></div>
            <div><span>Lewat tempo</span><b>${ut.lewat}</b></div>
          </div>
          <div class="tumpuk" style="margin-top:11px">
            ${daftarU.length ? daftarU.map((x) => {
              const lewat = !x.lunas && x.jatuhTempo && x.jatuhTempo < Inti.hariIni();
              return `<div class="utang-baris">
                <div style="min-width:0">
                  <b>${Inti.esc(x.nama)}</b>
                  <div class="dim kecil">${x.jenis === 'utang' ? 'Utang saya' : 'Piutang pelanggan'}${x.jatuhTempo ? ` · jatuh ${Inti.tglID(x.jatuhTempo)}` : ''}${lewat ? ' · <span class="merah">lewat tempo</span>' : ''}</div>
                </div>
                <div class="utang-aksi">
                  <b>${Inti.rupiah(x.jumlah)}</b>
                  ${x.lunas ? '<span class="pill pill--hijau">Lunas</span>' : `<button class="btn btn--sm" data-lunas-utang="${x.id}">Lunas</button>`}
                  <button class="btn btn--sm btn--icon btn--dgr" data-hapus-utang="${x.id}" aria-label="Hapus">${Inti.ikon('trash', '', 13)}</button>
                </div>
              </div>`;
            }).join('') : '<p class="dim kecil" style="margin:0">Belum ada utang atau piutang. Catat agar tidak lupa jatuh temponya.</p>'}
          </div>
          <p class="dim kecil" style="margin:10px 0 0">Pengingat saja. Nilai ini tidak otomatis mengurangi laba sampai Anda mencatat pembayarannya.</p>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>14 hari terakhir</h3></div>
        <div class="card__body">
          ${Inti.grafikBatang(hari.map((h) => ({ label: String(Number(h.tgl.slice(8, 10))), nilai: h.omzet })), { tinggi: 140, format: (n) => Inti.angka(n / 1000) + 'rb' })}
        </div>
      </div>

      ${terlaris.length ? `
      <div class="card">
        <div class="card__head"><h3>Barang terlaris</h3></div>
        <div class="card__body">
          <div class="tumpuk">
            ${terlaris.map((t) => `
              <div class="kv"><span class="kv__k">${Inti.esc(t.nama)}</span>
              <span class="kv__v">${Inti.angka(t.jumlah)} terjual</span></div>`).join('')}
          </div>
        </div>
      </div>` : ''}

      <div class="sect">
        <h2>Daftar catatan</h2>
        <div class="sect__spacer"></div>
        <button class="btn btn--sm" id="unduhCsv">${Inti.ikon('download', '', 14)} CSV</button>
      </div>

      <div class="card">
        <div class="tablewrap">
          <table class="tbl" id="tblRiwayat">
            <thead><tr><th>Tanggal</th><th class="num">Pendapatan</th><th class="num">Laba</th><th class="aksi">Aksi</th></tr></thead>
            <tbody>
              ${daftar.map((c) => `
                <tr>
                  <td><b>${Inti.esc(Inti.labelHari(c.tgl))}</b>${c.catatan ? `<div class="dim" style="font-size:11.5px">${Inti.esc(c.catatan)}</div>` : ''}</td>
                  <td class="num">${Inti.rupiah(c.omzet)}<div class="dim" style="font-size:11.5px">${Inti.angka(c.jumlahTransaksi)} transaksi</div></td>
                  <td class="num">${Inti.rupiah((c.omzet || 0) - (c.pengeluaran || 0))}</td>
                  <td class="aksi">
                    <button class="btn btn--sm btn--icon" data-kuitansi="${c.tgl}" title="Kuitansi" aria-label="Kuitansi ${Inti.esc(Inti.labelHari(c.tgl))}">${Inti.ikon('file', '', 14)}</button>
                    <button class="btn btn--sm btn--icon" data-ubah="${c.tgl}" title="Ubah">${Inti.ikon('edit', '', 14)}</button>
                    <button class="btn btn--sm btn--icon btn--dgr" data-hapus="${c.tgl}" title="Hapus">${Inti.ikon('trash', '', 14)}</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    Inti.tabelResponsif(root);

    const gambarMinggu = (i) => {
      const m = minggu[i];
      const kotak = Inti.q('#isiMinggu', root);
      if (!m || !kotak) return;
      const r = m.ringkas;
      const sebelum = minggu[i + 1];
      let banding = '<span class="dim kecil">Belum ada minggu pembanding.</span>';
      if (sebelum && sebelum.ringkas.totalOmzet > 0) {
        const beda = ((r.totalOmzet - sebelum.ringkas.totalOmzet) / sebelum.ringkas.totalOmzet) * 100;
        const naik = beda >= 0;
        banding = `<span class="${naik ? 'hijau' : 'merah'}">${naik ? '▲' : '▼'} ${Inti.angka(Math.abs(Math.round(beda)))}%</span> <span class="dim kecil">dari minggu sebelumnya (${Inti.rupiah(sebelum.ringkas.totalOmzet)})</span>`;
      } else if (r.totalOmzet > 0) {
        banding = '<span class="dim kecil">• minggu sebelumnya belum ada pendapatan</span>';
      }
      kotak.innerHTML = `
        <div class="hero__label">Pendapatan ${Inti.esc(labelMinggu(m))}</div>
        <div class="hero__val" style="font-size:28px">${Inti.rupiah(r.totalOmzet)}</div>
        <div style="margin:4px 0 12px">${banding}</div>
        <div class="stok-grid">
          <div><span>Laba</span><b>${Inti.rupiah(r.laba)}</b></div>
          <div><span>Pengeluaran</span><b>${Inti.rupiah(r.totalPengeluaran)}</b></div>
          <div><span>Transaksi</span><b>${Inti.angka(r.totalTransaksi)}</b></div>
        </div>
        <div class="kv" style="margin-top:10px"><span class="kv__k">Hari tercatat</span><span class="kv__v">${r.hariTercatat} dari 7</span></div>
        <p class="dim kecil" style="margin:8px 0 0">Minggu dihitung Senin sampai Minggu, dari catatan yang Anda isi.</p>`;
    };
    const pilihMinggu = Inti.q('#pilihMinggu', root);
    if (pilihMinggu) {
      pilihMinggu.addEventListener('change', () => gambarMinggu(Number(pilihMinggu.value) || 0));
      gambarMinggu(0);
    }

    Inti.qa('[data-kuitansi]', root).forEach((b) =>
      b.addEventListener('click', () => bukaKuitansi(b.dataset.kuitansi))
    );
    Inti.qa('[data-ubah]', root).forEach((b) =>
      b.addEventListener('click', () => {
        state.tgl = b.dataset.ubah;
        state.draf = null;
        pindah('catat');
      })
    );
    Inti.qa('[data-hapus]', root).forEach((b) =>
      b.addEventListener('click', async () => {
        const tgl = b.dataset.hapus;
        const ya = await Inti.konfirmasi({
          judul: 'Hapus catatan ini?',
          pesan: 'Catatan tanggal ' + Inti.tglID(tgl) + ' akan dihapus permanen.',
          labelYa: 'Hapus', bahaya: true,
        });
        if (ya) { hapusCatatan(tgl); Inti.toast('Catatan dihapus', 'ok'); render(); }
      })
    );
    Inti.q('#unduhCsv', root).addEventListener('click', () => {
      const baris = ['Tanggal,Pendapatan,Pengeluaran,Laba,JumlahTransaksi'];
      for (const c of daftar) {
        baris.push([c.tgl, c.omzet || 0, c.pengeluaran || 0, (c.omzet || 0) - (c.pengeluaran || 0), c.jumlahTransaksi || 0].join(','));
      }
      Inti.unduh(`penjualan-${warung() ? warung().nama.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'warung'}.csv`, baris.join('\n'), 'text/csv');
      Inti.toast('CSV diunduh', 'ok');
    });

    Inti.q('#tambahUtang', root).addEventListener('click', () => {
      const modal = Inti.modal({
        judul: 'Catat utang / piutang',
        isi: `
          <div class="field">
            <label for="utJenis">Jenis</label>
            <select class="inp" id="utJenis">
              <option value="utang">Utang saya (perlu dibayar)</option>
              <option value="piutang">Piutang (pelanggan berutang)</option>
            </select>
          </div>
          <div class="field">
            <label for="utNama">Nama pemasok / pelanggan</label>
            <input class="inp" id="utNama" placeholder="Mis. Toko Sembako Jaya">
          </div>
          <div class="field">
            <label for="utJumlah">Jumlah</label>
            <div class="inp--gabung inp"><span>Rp</span><input class="inp" id="utJumlah" inputmode="numeric" placeholder="0"></div>
          </div>
          <div class="field">
            <label for="utJatuh">Jatuh tempo (opsional)</label>
            <input class="inp" type="date" id="utJatuh">
          </div>
          <div class="field" style="margin-bottom:0">
            <label for="utKet">Catatan (opsional)</label>
            <input class="inp" id="utKet" placeholder="Mis. belanja mingguan">
          </div>`,
        aksi: `<button class="btn" data-tutup>Batal</button><button class="btn btn--pri" id="simpanUtang">Simpan</button>`,
      });
      pasangUang(Inti.q('#utJumlah', modal));
      Inti.q('#simpanUtang', modal).addEventListener('click', () => {
        const nama = Inti.q('#utNama', modal).value.trim();
        const jumlah = bacaUang(Inti.q('#utJumlah', modal));
        if (!nama) { Inti.toast('Nama pemasok/pelanggan wajib diisi', 'err'); return; }
        if (!jumlah) { Inti.toast('Jumlah harus lebih dari 0', 'err'); return; }
        tambahUtang({
          jenis: Inti.q('#utJenis', modal).value === 'piutang' ? 'piutang' : 'utang',
          nama,
          jumlah,
          jatuhTempo: Inti.q('#utJatuh', modal).value || '',
          ket: Inti.q('#utKet', modal).value.trim(),
        });
        Inti.tutupModal();
        Inti.toast('Catatan utang/piutang disimpan', 'ok');
        render();
      });
    });

    Inti.qa('[data-lunas-utang]', root).forEach((b) =>
      b.addEventListener('click', async () => {
        const x = daftarUtang().find((u) => u.id === b.dataset.lunasUtang);
        if (!x) return;
        const ya = await Inti.konfirmasi({
          judul: 'Tandai lunas?',
          pesan: `${x.nama} · ${Inti.rupiah(x.jumlah)} akan ditandai lunas.`,
          labelYa: 'Tandai lunas',
        });
        if (ya) { lunaskanUtang(x.id); Inti.toast('Ditandai lunas', 'ok'); render(); }
      })
    );
    Inti.qa('[data-hapus-utang]', root).forEach((b) =>
      b.addEventListener('click', async () => {
        const ya = await Inti.konfirmasi({
          judul: 'Hapus catatan ini?',
          pesan: 'Catatan utang/piutang akan dihapus permanen.',
          labelYa: 'Hapus', bahaya: true,
        });
        if (ya) { hapusUtang(b.dataset.hapusUtang); Inti.toast('Catatan dihapus', 'ok'); render(); }
      })
    );
  };

  /* ═══════════════ TAB: KIRIM ═══════════════ */
  const rentang = () => {
    const daftar = Data.urut(catatan());
    if (state.periodeKirim === 'semua') return daftar;
    const hari = state.periodeKirim === '7' ? 7 : 30;
    const batas = Inti.geserHari(Inti.hariIni(), -(hari - 1));
    return daftar.filter((c) => c.tgl >= batas);
  };

  const renderKirim = (root) => {
    const w = warung();
    if (!w) {
      root.innerHTML = `<div class="card"><div class="card__body">${Inti.kosong({
        ikon: 'store', judul: 'Isi data warung dulu',
        pesan: 'Laporan perlu memuat nama dan lokasi warung Anda.',
        aksi: '<button class="btn btn--pri" data-pindah="warung">Isi Data Warung</button>',
      })}</div></div>`;
      Inti.qa('[data-pindah]', root).forEach((b) =>
        b.addEventListener('click', () => pindah(b.dataset.pindah))
      );
      return;
    }

    const pakai = rentang();
    const r = Data.ringkas(pakai);
    const terkirim = db().meta && db().meta.terkirim;

    root.innerHTML = `
      <div class="card">
        <div class="card__head">
          <h3>Periode laporan</h3>
          <div class="card__spacer"></div>
          <div class="seg" id="segPeriode">
            <button data-p="semua" class="${state.periodeKirim === 'semua' ? 'on' : ''}">Semua</button>
            <button data-p="30" class="${state.periodeKirim === '30' ? 'on' : ''}">30 hari</button>
            <button data-p="7" class="${state.periodeKirim === '7' ? 'on' : ''}">7 hari</button>
          </div>
        </div>
        <div class="card__body">
          ${pakai.length ? `
            <div class="kv"><span class="kv__k">Jumlah hari</span><span class="kv__v">${r.hariTercatat} hari</span></div>
            <div class="kv"><span class="kv__k">Total pendapatan</span><span class="kv__v">${Inti.rupiah(r.totalOmzet)}</span></div>
            <div class="kv"><span class="kv__k">Total pengeluaran</span><span class="kv__v">${Inti.rupiah(r.totalPengeluaran)}</span></div>
            <div class="kv"><span class="kv__k">Laba</span><span class="kv__v">${Inti.rupiah(r.laba)}</span></div>
            <div class="kv"><span class="kv__k">Jumlah transaksi</span><span class="kv__v">${Inti.angka(r.totalTransaksi)}</span></div>
            <div class="kv"><span class="kv__k">Rentang</span><span class="kv__v">${Inti.tglPendek(r.pertama)} – ${Inti.tglPendek(r.terakhir)}</span></div>
          ` : Inti.kosong({
            ikon: 'chart', judul: 'Belum ada catatan',
            pesan: 'Catat penjualan harian dulu, lalu kembali ke sini untuk mengirim laporan.',
          })}
        </div>
        ${terkirim ? `<div class="card__foot"><span class="dim kecil">Terakhir dikirim: ${Inti.esc(Inti.waktuID(terkirim))}</span></div>` : ''}
      </div>

      <div class="card">
        <div class="card__head"><h3>Cara mengirim ke pengelola</h3></div>
        <div class="card__body">
          <div class="seg" id="segCara" style="margin-bottom:13px">
            <button data-cara="berkas" class="${state.caraKirim === 'berkas' ? 'on' : ''}">Lewat berkas</button>
            <button data-cara="pesan" class="${state.caraKirim === 'pesan' ? 'on' : ''}">Lewat pesan</button>
          </div>
          <div id="caraIsi"></div>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Ringkasan siap kirim</h3>
          <div class="card__spacer"></div>
          <button class="btn btn--sm" id="salin">${Inti.ikon('copy', '', 14)} Salin</button>
        </div>
        <div class="card__body">
          <pre class="mono kecil" id="teksRingkas" style="white-space:pre-wrap;margin:0;color:var(--t2)">${Inti.esc(teksRingkasan(w, pakai, r))}</pre>
        </div>
      </div>

      <div class="baris-tombol" style="margin-bottom:15px" id="aksiKirim"></div>
    `;

    // Dua cara mengirim: lewat berkas (paling rapi) atau lewat pesan
    // (salin-tempel, andal di dalam APK karena tidak butuh unduh berkas).
    const gambarCara = () => {
      const isi = Inti.q('#caraIsi', root);
      const aksi = Inti.q('#aksiKirim', root);
      const ada = pakai.length > 0;
      if (state.caraKirim === 'berkas') {
        isi.innerHTML = `
          <ol class="aturan">
            <li>Tekan <b>Unduh berkas laporan</b>. Berkas tersimpan di folder Unduhan HP Anda.</li>
            <li>Tekan <b>Kirim lewat WhatsApp</b>, lalu <b>lampirkan berkas</b> tadi pada obrolan.</li>
          </ol>
          <p class="dim kecil" style="margin:12px 0 0">Cara ini paling rapi karena pengelola bisa mengimpor berkasnya langsung.</p>`;
        aksi.innerHTML = `
          <button class="btn btn--pri" id="unduh" style="flex:1" ${ada ? '' : 'disabled'}>${Inti.ikon('download')} Unduh berkas laporan</button>
          <button class="btn btn--wa" id="wa" style="flex:1" ${ada ? '' : 'disabled'}>${Inti.ikon('whatsapp')} Kirim lewat WhatsApp</button>`;
        const unduh = Inti.q('#unduh', root);
        if (unduh) unduh.addEventListener('click', () => {
          Inti.unduh(Data.namaBerkasLaporan(w), Data.teksLaporan(profilLaporan(w), pakai), 'application/json');
          const d = db();
          d.meta = { ...(d.meta || {}), terkirim: new Date().toISOString() };
          S.simpanSegera();
          Inti.toast('Berkas laporan diunduh', 'ok');
          setTimeout(render, 400);
        });
        const wa = Inti.q('#wa', root);
        if (wa) wa.addEventListener('click', () => {
          Inti.bukaWA(w.waPengelola || '', teksRingkasan(w, pakai, r));
          Inti.toast('Lampirkan berkas laporan pada obrolan', 'info');
        });
      } else {
        isi.innerHTML = `
          <ol class="aturan">
            <li>Tekan <b>Kirim lewat WhatsApp</b>. Ringkasan terisi otomatis.</li>
            <li>Bila pengelola ingin data harian lengkap, tekan <b>Salin rincian</b> lalu tempelkan di obrolan.</li>
          </ol>
          <p class="dim kecil" style="margin:12px 0 0">Cara ini cocok dipakai dari dalam aplikasi karena tidak perlu mengunduh berkas.</p>`;
        aksi.innerHTML = `
          <button class="btn btn--wa" id="wa2" style="flex:1" ${ada ? '' : 'disabled'}>${Inti.ikon('whatsapp')} Kirim lewat WhatsApp</button>
          <button class="btn" id="salinRinci" style="flex:1" ${ada ? '' : 'disabled'}>${Inti.ikon('copy')} Salin rincian</button>`;
        const wa2 = Inti.q('#wa2', root);
        if (wa2) wa2.addEventListener('click', () => {
          Inti.bukaWA(w.waPengelola || '', teksRingkasan(w, pakai, r));
          const d = db();
          d.meta = { ...(d.meta || {}), terkirim: new Date().toISOString() };
          S.simpanSegera();
        });
        const sr = Inti.q('#salinRinci', root);
        if (sr) sr.addEventListener('click', async () => {
          const ok = await Inti.salin(teksRincian(w, pakai, r));
          Inti.toast(ok ? 'Rincian disalin, tempel di obrolan' : 'Gagal menyalin', ok ? 'ok' : 'err');
        });
      }
    };
    gambarCara();

    Inti.qa('#segPeriode button', root).forEach((b) =>
      b.addEventListener('click', () => { state.periodeKirim = b.dataset.p; render(); })
    );
    Inti.qa('#segCara button', root).forEach((b) =>
      b.addEventListener('click', () => { state.caraKirim = b.dataset.cara; render(); })
    );
    Inti.q('#salin', root).addEventListener('click', async () => {
      const ok = await Inti.salin(teksRingkasan(w, pakai, r));
      Inti.toast(ok ? 'Ringkasan disalin' : 'Gagal menyalin', ok ? 'ok' : 'err');
    });
  };

  // Rincian per hari dalam bentuk teks, untuk ditempel di obrolan WhatsApp.
  const teksRincian = (w, pakai, r) => {
    const baris = [
      `Rincian harian — ${w.nama}`,
      `Rentang: ${Inti.tglID(r.pertama)} – ${Inti.tglID(r.terakhir)}`,
      '',
      'Tanggal | Pendapatan | Pengeluaran | Laba | Trx',
    ];
    for (const c of pakai) {
      baris.push([
        Inti.tglPendek(c.tgl),
        Inti.rupiah(c.omzet),
        Inti.rupiah(c.pengeluaran),
        Inti.rupiah((c.omzet || 0) - (c.pengeluaran || 0)),
        Inti.angka(c.jumlahTransaksi),
      ].join(' | '));
    }
    baris.push('');
    baris.push(`TOTAL: ${Inti.rupiah(r.totalOmzet)} | Laba ${Inti.rupiah(r.laba)} | ${Inti.angka(r.totalTransaksi)} trx`);
    return baris.join('\n');
  };

  const teksRingkasan = (w, pakai, r) => {
    const baris = [
      `*Laporan Warung Go Digital*`,
      `Warung: ${w.nama}`,
      w.pemilik ? `Pemilik: ${w.pemilik}` : '',
      w.alamat ? `Lokasi: ${w.alamat}` : '',
      '',
      `Hari tercatat: ${r.hariTercatat}`,
      `Total pendapatan: ${Inti.rupiah(r.totalOmzet)}`,
      `Total pengeluaran: ${Inti.rupiah(r.totalPengeluaran)}`,
      `Laba: ${Inti.rupiah(r.laba)}`,
      `Jumlah transaksi: ${Inti.angka(r.totalTransaksi)}`,
      r.pertama ? `Rentang: ${Inti.tglID(r.pertama)} – ${Inti.tglID(r.terakhir)}` : '',
      '',
      `Dikirim: ${Inti.waktuID(new Date().toISOString())}`,
    ];
    return baris.filter((b) => b !== '').join('\n');
  };

  /* ── Outlet ───────────────────────────────────────────── */
  const gambarPemilihOutlet = () => {
    const sel = Inti.q('#outletAktif');
    if (!sel) return;
    const daftar = semuaOutlet();
    sel.hidden = daftar.length < 2;
    sel.innerHTML = daftar.map((o) =>
      `<option value="${Inti.esc(o.id)}">${Inti.esc(o.nama || 'Outlet')}</option>`).join('');
    if (daftar.length) sel.value = idOutlet();
  };

  const pindahOutlet = (id) => {
    if (!semuaOutlet().some((o) => o.id === id)) return;
    state.outletId = id;
    try { localStorage.setItem(KUNCI_OUTLET, id); } catch (e) { /* abaikan */ }
    state.draf = null;
    state.keranjang = [];
    state.kasirDiskon = 0;
    state.kasirBayar = 0;
    if (state.tab === 'catat') {
      muatDraf(state.tgl);
      state.draf._tgl = state.tgl;
    }
    render();
    if (autoKirim) autoKirim.jadwalkan();
    if (typeof PesananPemilik !== 'undefined') PesananPemilik.tarik();
  };

  const bukaOutlet = (id) => {
    const daftar = semuaOutlet();
    const x = id ? daftar.find((o) => o.id === id) : null;
    const utama = db().warung;
    if (!x && !utama) { Inti.toast('Isi data warung utama dulu', 'err'); return; }
    const m = Inti.modal({
      judul: x ? 'Ubah outlet' : 'Tambah outlet',
      isi: `
        <div class="field"><label for="olNama">Nama outlet</label><input class="inp" id="olNama" value="${Inti.esc(x ? x.nama : '')}" placeholder="Mis. Warung Bu Sari — Cabang 2"></div>
        <div class="field"><label for="olAlamat">Alamat / lokasi</label><textarea class="inp" id="olAlamat" rows="2" placeholder="Mis. Jl. Melati No. 12">${Inti.esc(x ? x.alamat || '' : '')}</textarea></div>
        <div class="notis notis--biru">${Inti.ikon('info', '', 18)}<span>Setiap outlet punya catatan, menu, dan stok sendiri. Profil usaha dan nomor WhatsApp diwarisi dari outlet utama saat dibuat.</span></div>`,
      aksi: `<button class="btn" data-tutup>Batal</button><button class="btn btn--pri" id="simpanOutlet">Simpan</button>`,
    });
    Inti.q('#simpanOutlet', m).addEventListener('click', () => {
      const nama = Inti.q('#olNama', m).value.trim();
      if (!nama) { Inti.toast('Nama outlet wajib diisi', 'err'); return; }
      const alamat = Inti.q('#olAlamat', m).value.trim();
      let tujuan;
      if (x) {
        simpanWarung({ ...x, nama, alamat });
        tujuan = x.id;
        catatAudit('Ubah outlet', nama);
      } else {
        const induk = utama.id;
        tujuan = Data.uid('wr');
        const menu = (utama.menu || []).map((item) => ({
          ...item, id: Data.uid('mn'), stok: null,
        }));
        const baru = {
          ...utama,
          id: tujuan,
          indukId: utama.indukId || induk,
          outletId: tujuan,
          nama,
          alamat,
          menu,
          lat: null,
          lng: null,
          placeId: null,
          ratingMaps: null,
          jumlahUlasan: 0,
        };
        const d = db();
        if (!Array.isArray(d.outlets)) d.outlets = [];
        d.outlets.push(baru);
        S.simpanSegera();
        catatAudit('Tambah outlet', nama);
      }
      Inti.tutupModal();
      pindahOutlet(tujuan);
      Inti.toast(x ? 'Outlet diperbarui' : 'Outlet ditambahkan', 'ok');
    });
  };

  const hapusOutlet = async (id) => {
    const d = db();
    if (!d.warung || id === d.warung.id) {
      Inti.toast('Outlet utama tidak bisa dihapus', 'err');
      return;
    }
    const x = (d.outlets || []).find((o) => o.id === id);
    if (!x) return;
    const jumlah = (d.catatan || []).filter((c) => c.outletId === id).length;
    if (jumlah) {
      Inti.toast(`Outlet masih punya ${jumlah} catatan. Hapus catatannya dulu.`, 'err');
      return;
    }
    const ya = await Inti.konfirmasi({
      judul: 'Hapus outlet?',
      pesan: `${x.nama} akan dihapus dari perangkat ini. Menu dan stoknya ikut hilang.`,
      labelYa: 'Hapus outlet', bahaya: true,
    });
    if (!ya) return;
    d.outlets = (d.outlets || []).filter((o) => o.id !== id);
    S.simpanSegera();
    catatAudit('Hapus outlet', x.nama);
    if (state.outletId === id) {
      state.outletId = d.warung.id;
      try { localStorage.setItem(KUNCI_OUTLET, state.outletId); } catch (e) { /* abaikan */ }
    }
    Inti.toast('Outlet dihapus', 'ok');
    render();
  };

  /* ═══════════════ TAB: WARUNG ═══════════════ */
  const renderWarung = (root) => {
    const w = warung() || { id: '', nama: '', pemilik: '', wa: '', waPengelola: '', alamat: '', jenis: '', lat: null, lng: null };
    const jumlahCatatan = catatan().length;
    const audit = (db().audit || []).slice(0, 12);
    const pelanggan = daftarPelanggan().slice().sort((a, b) => (Number(b.belanja) || 0) - (Number(a.belanja) || 0)).slice(0, 6);

    root.innerHTML = `
      ${htmlPanduan()}
      <div class="card">
        <div class="card__head"><h3>Data warung</h3></div>
        <div class="card__body">
          <div class="field">
            <label for="nama">Nama warung</label>
            <input class="inp" id="nama" value="${Inti.esc(w.nama)}" placeholder="Mis. Warung Bu Sari">
          </div>
          <div class="field">
            <label for="pemilik">Nama pemilik</label>
            <input class="inp" id="pemilik" value="${Inti.esc(w.pemilik)}" placeholder="Nama Anda">
          </div>
          <div class="field">
            <label for="jenis">Jenis usaha</label>
            <input class="inp" id="jenis" value="${Inti.esc(w.jenis)}" placeholder="Mis. Makanan, Minuman, Kelontong">
          </div>
          <div class="field">
            <label for="wa">Nomor WhatsApp warung</label>
            <input class="inp" id="wa" inputmode="tel" value="${Inti.esc(w.wa)}" placeholder="62812xxxxxxx">
            <span class="hint">Diawali 62, tanpa tanda + atau spasi.</span>
          </div>
          <div class="field">
            <label for="waPengelola">Nomor WhatsApp pengelola</label>
            <input class="inp" id="waPengelola" inputmode="tel" value="${Inti.esc(w.waPengelola || '')}" placeholder="62812xxxxxxx">
            <span class="hint">Nomor tujuan kirim laporan. Tanyakan ke pengelola Warung Go Digital bila belum tahu.</span>
          </div>
          <div class="field">
            <label for="alamat">Alamat / lokasi jualan</label>
            <textarea class="inp" id="alamat" rows="2" placeholder="Mis. Jl. Melati No. 12, Sleman">${Inti.esc(w.alamat)}</textarea>
          </div>
          <div class="baris-tombol" style="margin-bottom:13px">
            <button class="btn btn--sm" id="ambilLokasi">${Inti.ikon('pin', '', 14)} Ambil titik lokasi</button>
            ${w.lat ? `<span class="pill pill--hijau">Titik tersimpan</span>` : ''}
          </div>
          ${w.lat ? `<div class="kv"><span class="kv__k">Titik peta</span><span class="kv__v mono kecil">${Number(w.lat).toFixed(5)}, ${Number(w.lng).toFixed(5)}</span></div>` : ''}
        </div>
        <div class="card__foot">
          <button class="btn btn--pri btn--blok" id="simpanWarung">${Inti.ikon('save')} Simpan Data Warung</button>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Outlet</h3><div class="card__spacer"></div><button class="btn btn--sm" id="tambahOutlet">${Inti.ikon('plus', '', 14)} Tambah</button></div>
        <div class="card__body">
          <p class="dim kecil" style="margin-top:0">Satu usaha, beberapa lokasi. Catatan, menu, dan stok dipisah per outlet. Pilih outlet aktif di bilah atas sebelum mencatat.</p>
          ${semuaOutlet().map((o) => {
            const utama = db().warung ? db().warung.id : null;
            const jumlah = (db().catatan || []).filter((c) => (c.outletId || utama) === o.id).length;
            return `<div class="utang-baris">
              <div style="min-width:0"><b>${Inti.esc(o.nama || 'Outlet')}</b><div class="dim kecil">${Inti.esc(o.alamat || 'Lokasi belum diisi')} · ${jumlah} hari catatan</div></div>
              <div class="utang-aksi">
                ${o.id === idOutlet() ? '<span class="pill pill--hijau">Aktif</span>' : `<button class="btn btn--sm" data-pilih-outlet="${Inti.esc(o.id)}">Pilih</button>`}
                ${o.id === utama ? '<span class="pill">Utama</span>' : `<button class="btn btn--sm btn--icon btn--dgr" data-hapus-outlet="${Inti.esc(o.id)}" aria-label="Hapus outlet">${Inti.ikon('trash', '', 13)}</button>`}
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Data di perangkat ini</h3></div>
        <div class="card__body">
          <p class="dim kecil" style="margin-top:0">Semua catatan tersimpan di HP ini saja. Pengelola tidak dapat membuka HP Anda; Anda yang mengirim laporan lewat tab <b>Kirim</b>.</p>
          <div class="kv"><span class="kv__k">Catatan tersimpan</span><span class="kv__v">${jumlahCatatan} hari</span></div>
          <div class="kv"><span class="kv__k">Kode warung</span><span class="kv__v mono kecil">${Inti.esc(w.id || '—')}</span></div>
        </div>
        <div class="card__foot">
          <div class="baris-tombol">
            <button class="btn btn--sm" id="ekspor">${Inti.ikon('download', '', 14)} Cadangkan semua</button>
            <button class="btn btn--sm" id="impor">${Inti.ikon('upload', '', 14)} Pulihkan cadangan</button>
            ${S.adaCadangan() ? `<button class="btn btn--sm" id="pulihkanCadangan">${Inti.ikon('refresh', '', 14)} Cadangan terakhir</button>` : ''}
            <button class="btn btn--sm btn--dgr" id="hapusSemua">${Inti.ikon('trash', '', 14)} Hapus semua</button>
          </div>
          <input type="file" id="fileImpor" accept="application/json" hidden>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Pelanggan &amp; loyalitas</h3><div class="card__spacer"></div><button class="btn btn--sm" id="tambahPelanggan">${Inti.ikon('plus', '', 14)} Pelanggan</button></div>
        <div class="card__body">
          ${pelanggan.length ? pelanggan.map((x) => `<div class="utang-baris">
            <div style="min-width:0"><b>${Inti.esc(x.nama)}</b><div class="dim kecil">${Inti.esc(x.wa || 'tanpa WA')} · ${Inti.angka(x.kunjungan || 0)} kunjungan · ${Inti.angka(x.poin || 0)} poin</div></div>
            <div class="utang-aksi">
              <b>${Inti.rupiah(x.belanja || 0)}</b>
              <button class="btn btn--sm btn--icon" data-ubah-pelanggan="${x.id}" aria-label="Ubah">${Inti.ikon('edit', '', 13)}</button>
              <button class="btn btn--sm btn--icon btn--dgr" data-hapus-pelanggan="${x.id}" aria-label="Hapus">${Inti.ikon('trash', '', 13)}</button>
            </div>
          </div>`).join('') : '<p class="dim kecil" style="margin:0">Belum ada pelanggan. Catat pelanggan tetap agar poin dan riwayat belanjanya terlihat.</p>'}
          <p class="dim kecil" style="margin:9px 0 0">Poin bertambah 1 per Rp10.000 dari penjualan kasir. Bukan poin yang dikarang atau dihitung dari transaksi lama.</p>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Log aktivitas</h3><div class="card__spacer"></div><span class="pill">${(db().audit || []).length}</span></div>
        <div class="card__body">
          ${audit.length ? audit.map((x) => `<div class="utang-baris">
            <div style="min-width:0"><b>${Inti.esc(x.aksi)}</b><div class="dim kecil">${Inti.esc(x.detail || '')}${x.oleh ? ' · ' + Inti.esc(x.oleh) : ''}</div></div>
            <span class="dim kecil" style="white-space:nowrap">${new Date(x.waktu).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
          </div>`).join('') : '<p class="dim kecil" style="margin:0">Belum ada aktivitas tercatat. Perubahan penting akan muncul di sini.</p>'}
          <p class="dim kecil" style="margin:9px 0 0">Catatan lokal untuk membantu menelusuri perubahan. Ini bukan log server dan tidak mengunci perangkat.</p>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Kirim otomatis</h3></div>
        <div class="card__body">
          <p class="dim kecil" style="margin-top:0">Bila pengelola memberi alamat server, catatan Anda bisa terkirim sendiri tanpa perlu menekan Kirim.</p>
          <div class="kv"><span class="kv__k">Status</span><span class="kv__v">${Sinkron.aktif() ? 'Aktif' : 'Belum diatur'}</span></div>
        </div>
        <div class="card__foot">
          <button class="btn btn--sm" id="bukaSinkron">${Inti.ikon('refresh', '', 14)} Atur kirim otomatis</button>
        </div>
      </div>

      ${htmlPanduanTersembunyi()}
    `;

    Inti.q('#bukaSinkron', root).addEventListener('click', () => pindah('sinkron'));
    Inti.q('#tambahOutlet', root).addEventListener('click', () => bukaOutlet());
    Inti.qa('[data-pilih-outlet]', root).forEach((b) =>
      b.addEventListener('click', () => pindahOutlet(b.dataset.pilihOutlet)));
    Inti.qa('[data-hapus-outlet]', root).forEach((b) =>
      b.addEventListener('click', () => hapusOutlet(b.dataset.hapusOutlet)));

    Inti.q('#ambilLokasi', root).addEventListener('click', () => {
      if (!navigator.geolocation) { Inti.toast('Perangkat tidak mendukung lokasi', 'err'); return; }
      Inti.toast('Mengambil lokasi...', 'info');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const w2 = warung() || { id: Data.uid('wr'), nama: '', pemilik: '', wa: '', alamat: '', jenis: '', lat: null, lng: null };
          w2.lat = pos.coords.latitude;
          w2.lng = pos.coords.longitude;
          simpanWarung(w2);
          Inti.toast('Titik lokasi tersimpan', 'ok');
          render();
        },
        () => Inti.toast('Gagal mengambil lokasi. Isi alamat manual saja.', 'err'),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });

    Inti.q('#simpanWarung', root).addEventListener('click', () => {
      const nama = Inti.q('#nama', root).value.trim();
      if (!nama) { Inti.toast('Nama warung wajib diisi', 'err'); return; }
      const lama = warung() || {};
      simpanWarung({
        id: lama.id || Data.uid('wr'),
        nama,
        pemilik: Inti.q('#pemilik', root).value.trim(),
        jenis: Inti.q('#jenis', root).value.trim(),
        wa: Inti.q('#wa', root).value.replace(/[^0-9]/g, ''),
        waPengelola: Inti.q('#waPengelola', root).value.replace(/[^0-9]/g, ''),
        alamat: Inti.q('#alamat', root).value.trim(),
        lat: lama.lat ?? null,
        lng: lama.lng ?? null,
      });
      Inti.toast('Data warung tersimpan', 'ok');
      render();
    });

    Inti.q('#ekspor', root).addEventListener('click', () => {
      Inti.unduh('cadangan-warung-' + Inti.hariIni() + '.json', JSON.stringify(db(), null, 2), 'application/json');
      Inti.toast('Cadangan diunduh', 'ok');
    });

    const tombolCadangan = Inti.q('#pulihkanCadangan', root);
    if (tombolCadangan) {
      tombolCadangan.addEventListener('click', () => {
        try {
          const mentah = localStorage.getItem(S.kunci + '-cadangan');
          if (!mentah) { Inti.toast('Cadangan tidak ditemukan', 'err'); return; }
          S.ganti(JSON.parse(mentah));
          Inti.toast('Cadangan terakhir dipulihkan', 'ok');
          render();
        } catch (e) {
          Inti.toast('Cadangan tidak dapat dibaca', 'err');
        }
      });
    }

    const inpImpor = Inti.q('#fileImpor', root);
    Inti.q('#impor', root).addEventListener('click', () => inpImpor.click());
    inpImpor.addEventListener('change', () => {
      const f = inpImpor.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const isi = JSON.parse(rd.result);
          if (!isi || !isi.meta) throw new Error('bukan berkas cadangan');
          S.ganti(isi);
          catatAudit('Pulihkan cadangan', f.name || '');
          Inti.toast('Cadangan dipulihkan', 'ok');
          render();
        } catch (e) {
          Inti.toast('Berkas tidak dikenali', 'err');
        }
      };
      rd.readAsText(f);
      inpImpor.value = '';
    });

    Inti.q('#hapusSemua', root).addEventListener('click', async () => {
      const ya = await Inti.konfirmasi({
        judul: 'Hapus semua data?',
        pesan: 'Seluruh catatan penjualan dan data warung di HP ini akan dihapus permanen.',
        labelYa: 'Ya, hapus semua', bahaya: true,
      });
      if (ya) { S.hapusSemua(); catatAudit('Hapus semua data', 'Dari pengaturan'); state.draf = null; Inti.toast('Semua data dihapus', 'ok'); render(); }
    });

    const bukaPelanggan = (id) => {
      const x = id ? daftarPelanggan().find((p) => p.id === id) : null;
      const modal = Inti.modal({
        judul: x ? 'Ubah pelanggan' : 'Pelanggan baru',
        isi: `
          <div class="field"><label for="plNama">Nama pelanggan</label><input class="inp" id="plNama" value="${Inti.esc(x ? x.nama : '')}" placeholder="Mis. Bu Rina"></div>
          <div class="field"><label for="plWa">Nomor WhatsApp (opsional)</label><input class="inp" id="plWa" inputmode="tel" value="${Inti.esc(x ? x.wa || '' : '')}" placeholder="0812..."></div>
          <div class="field" style="margin-bottom:0"><label for="plKet">Catatan (opsional)</label><input class="inp" id="plKet" value="${Inti.esc(x ? x.ket || '' : '')}" placeholder="Mis. langganan nasi goreng"></div>`,
        aksi: `<button class="btn" data-tutup>Batal</button><button class="btn btn--pri" id="simpanPelanggan">Simpan</button>`,
      });
      Inti.q('#simpanPelanggan', modal).addEventListener('click', () => {
        const nama = Inti.q('#plNama', modal).value.trim();
        if (!nama) { Inti.toast('Nama pelanggan wajib diisi', 'err'); return; }
        const rek = { nama, wa: Inti.q('#plWa', modal).value.trim(), ket: Inti.q('#plKet', modal).value.trim() };
        if (x) ubahPelanggan(x.id, rek); else tambahPelanggan(rek);
        Inti.tutupModal();
        Inti.toast(x ? 'Pelanggan diperbarui' : 'Pelanggan disimpan', 'ok');
        render();
      });
    };

    Inti.q('#tambahPelanggan', root).addEventListener('click', () => bukaPelanggan());
    Inti.qa('[data-ubah-pelanggan]', root).forEach((b) =>
      b.addEventListener('click', () => bukaPelanggan(b.dataset.ubahPelanggan)));
    Inti.qa('[data-hapus-pelanggan]', root).forEach((b) =>
      b.addEventListener('click', async () => {
        const x = daftarPelanggan().find((p) => p.id === b.dataset.hapusPelanggan);
        if (!x) return;
        const ya = await Inti.konfirmasi({
          judul: 'Hapus pelanggan?',
          pesan: x.nama + ' akan dihapus. Riwayat penjualan tetap tersimpan.',
          labelYa: 'Hapus', bahaya: true,
        });
        if (ya) { hapusPelanggan(x.id); Inti.toast('Pelanggan dihapus', 'ok'); render(); }
      }));

    pasangPanduan(root);
  };

  /* ═══════════════ TAB: PESANAN ═══════════════ */
  const renderPesanan = (root) => {
    const daftar = PesananPemilik.semua();
    const belumBayar = daftar.filter((p) => p.status === 'menunggu');
    const lewat = PesananPemilik.belumBayarLewatBatas();
    const klaim = daftar.filter((p) => p.status === 'dibayar-klaim');
    const lunas = daftar.filter((p) => p.status === 'lunas');
    const nilaiLunas = lunas.reduce((s, p) => s + (Number(p.total) || 0), 0);

    const kartuPesanan = (p) => {
      const sudahLewat = Pesanan.lewatBatas(p);
      const warna = p.status === 'lunas' ? 'hijau'
        : p.status === 'dibayar-klaim' ? 'biru'
        : sudahLewat ? 'merah' : 'kuning';
      const label = p.status === 'lunas' ? 'Lunas'
        : p.status === 'dibayar-klaim' ? 'Pelanggan bilang sudah bayar'
        : p.status === 'batal' ? 'Dibatalkan'
        : Pesanan.labelSisa(p);
      return `
        <div class="card" style="margin-bottom:12px">
          <div class="card__head">
            <h3>${Inti.esc(p.nama || 'Pelanggan')}${p.meja ? ' · ' + Inti.esc(p.meja) : ''}</h3>
            <div class="card__spacer"></div>
            <span class="badge badge--${warna}"><span class="dot dot--${warna}"></span>${Inti.esc(label)}</span>
          </div>
          <div class="card__body">
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
              ${p.layanan ? `<span class="pill">${{ makan: 'Makan di tempat', bungkus: 'Bawa pulang', antar: 'Antar' }[p.layanan] || Inti.esc(p.layanan)}</span>` : ''}
              ${p.hargaSumber === 'klien' ? '<span class="badge badge--kuning"><span class="dot dot--kuning"></span>Harga belum diverifikasi server</span>' : ''}
            </div>
            ${p.item.map((i) => `<div class="kv"><span class="kv__k">${Inti.esc(i.nama)} × ${i.jumlah}</span><span class="kv__v mono">${Inti.rupiah(i.harga * i.jumlah)}</span></div>`).join('')}
            <div class="kv" style="border-top:2px solid var(--line);margin-top:6px;padding-top:9px">
              <span class="kv__k"><b>Total</b></span>
              <span class="kv__v mono" style="font-size:16px"><b>${Inti.rupiah(p.total)}</b></span>
            </div>
            ${p.catatan ? `<p class="dim kecil" style="margin:8px 0 0">Catatan: ${Inti.esc(p.catatan)}</p>` : ''}
            <p class="dim kecil" style="margin:8px 0 0">Dipesan ${Inti.waktuID(p.dibuat)}${sudahLewat && p.status === 'menunggu' ? ` · <b style="color:#b4451f">lewat batas 30 menit</b>` : ''}</p>
          </div>
          <div class="card__foot">
            <div class="baris-tombol">
              ${p.status !== 'lunas' ? `<button class="btn btn--sm btn--pri" data-lunas="${p.id}">${Inti.ikon('check', '', 14)} Uang sudah masuk</button>` : ''}
              ${p.status !== 'batal' && p.status !== 'lunas' ? `<button class="btn btn--sm btn--dgr" data-batal="${p.id}">${Inti.ikon('x', '', 14)} Batalkan</button>` : ''}
              ${p.status === 'lunas' ? `<span class="pill pill--hijau">${Inti.ikon('check', '', 13)} Sudah lunas</span>` : ''}
            </div>
          </div>
        </div>`;
    };

    root.innerHTML = `
      <div class="grid grid--4" style="margin-bottom:15px">
        ${Inti.kartuStat({ ikon: 'cart', warna: 'kuning', label: 'Belum bayar', nilai: belumBayar.length, sub: lewat ? lewat + ' lewat batas' : 'Semua dalam batas waktu' })}
        ${Inti.kartuStat({ ikon: 'wallet', warna: 'biru', label: 'Menunggu dipastikan', nilai: klaim.length, sub: 'Pelanggan bilang sudah bayar' })}
        ${Inti.kartuStat({ ikon: 'check', warna: 'hijau', label: 'Lunas hari ini', nilai: lunas.length, sub: Inti.rupiah(nilaiLunas) })}
        ${Inti.kartuStat({ ikon: 'clock', warna: 'merah', label: 'Lewat 30 menit', nilai: lewat, sub: lewat ? 'Perlu ditagih' : 'Tidak ada' })}
      </div>

      ${!Sinkron.aktif() ? `<div class="notis notis--kuning" style="margin-bottom:14px">${Inti.ikon('alert', '', 18)}<span>Pesanan dari pelanggan baru bisa masuk setelah <b>alamat server</b> diisi di tab Sinkron. Tanpa itu, notifikasi pembayaran tidak dapat sampai ke HP ini.</span></div>` : ''}

      ${daftar.length ? daftar.map(kartuPesanan).join('') : Inti.kosong({
        ikon: 'cart', judul: 'Belum ada pesanan',
        pesan: 'Saat pelanggan memindai QR menu dan memesan, pesanannya muncul di sini beserta notifikasi bunyi.',
      })}

      <div class="card" style="margin-top:14px">
        <div class="card__body">
          <div class="baris-tombol">
            <button class="btn btn--sm" id="tarikPesanan">${Inti.ikon('refresh', '', 14)} Periksa pesanan baru</button>
            <button class="btn btn--sm" id="ujiBunyi">${Inti.ikon('play', '', 14)} Uji bunyi notifikasi</button>
          </div>
          <p class="dim kecil" style="margin:10px 0 0">Aplikasi memeriksa pesanan baru setiap ${Math.round(PesananPemilik.JEDA_TARIK / 1000)} detik selama aplikasi terbuka.</p>
        </div>
      </div>`;

    Inti.qa('[data-lunas]', root).forEach((b) =>
      b.addEventListener('click', async () => {
        b.disabled = true;
        const h = await PesananPemilik.ubahStatus(b.dataset.lunas, 'lunas');
        Inti.toast(h.ok ? 'Ditandai lunas' : h.pesan, h.ok ? 'ok' : 'err');
        render();
      }));
    Inti.qa('[data-batal]', root).forEach((b) =>
      b.addEventListener('click', async () => {
        const ya = await Inti.konfirmasi({
          judul: 'Batalkan pesanan?',
          pesan: 'Pesanan ini ditandai batal dan tidak dihitung sebagai penjualan.',
          labelYa: 'Ya, batalkan', bahaya: true,
        });
        if (!ya) return;
        const h = await PesananPemilik.ubahStatus(b.dataset.batal, 'batal');
        Inti.toast(h.ok ? 'Pesanan dibatalkan' : h.pesan, h.ok ? 'ok' : 'err');
        render();
      }));

    Inti.q('#tarikPesanan', root).addEventListener('click', async (e) => {
      e.target.disabled = true;
      const h = await PesananPemilik.tarik();
      Inti.toast(h.ok ? 'Pesanan diperbarui' : h.pesan, h.ok ? 'ok' : 'err');
      render();
    });
    Inti.q('#ujiBunyi', root).addEventListener('click', () => {
      if (typeof Bunyi === 'undefined') return;
      Bunyi.pembayaran(25000);
    });
  };

  /* ═══════════════ TAB: MENU (daftar makanan) ═══════════════ */
  const renderMenu = (root) => {
    const w = warung() || {};
    const menu = Array.isArray(w.menu) ? w.menu : [];
    const b = w.bayar || { bank: '', nomor: '', atasNama: '', tautan: '', qris: '' };
    const rendah = stokRendah();
    const terlacak = menu.filter(stokTerlacak).length;
    const logStok = (db().stokLog || []).slice(0, 8);
    const pemasok = daftarPemasok();
    const pembelian = (db().pembelian || []).slice(0, 5);
    const restock = saranRestock();

    root.innerHTML = `
      <div class="card">
        <div class="card__head"><h3>Stok &amp; inventaris</h3></div>
        <div class="card__body">
          <div class="stok-grid">
            <div><span>Menu dilacak</span><b>${terlacak}/${menu.length}</b></div>
            <div><span>Nilai stok</span><b>${Inti.rupiah(nilaiInventaris())}</b></div>
            <div><span>Menipis</span><b>${rendah.length}</b></div>
          </div>
          ${rendah.length ? `<div class="notis notis--kuning" style="margin:12px 0 0">
            ${Inti.ikon('alert', '', 18)}
            <span><b>Stok menipis:</b> ${Inti.esc(rendah.slice(0, 4).map((m) => m.nama).join(', '))}${rendah.length > 4 ? ', …' : ''}.</span>
          </div>` : ''}
          ${logStok.length ? `<details class="stok-log" style="margin-top:12px">
            <summary>Riwayat stok terakhir (${logStok.length})</summary>
            <div style="margin-top:8px">
              ${logStok.map((x) => `<div class="kv"><span class="kv__k">${Inti.esc(x.nama || '—')} · ${new Date(x.tgl).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span><span class="kv__v">${x.jenis === 'masuk' ? '+' : x.jenis === 'keluar' ? '−' : '='}${Number(x.jumlah) || 0} → ${Number(x.stok) || 0}</span></div>`).join('')}
            </div>
          </details>` : terlacak
            ? `<p class="dim kecil" style="margin:12px 0 0">Belum ada perubahan stok tercatat. Penjualan akan muncul di sini.</p>`
            : `<p class="dim kecil" style="margin:12px 0 0">Stok belum diatur. Tekan <b>Atur stok</b> pada item untuk mulai melacak.</p>`}
        </div>
      </div>

      ${restock.length ? `
      <div class="card">
        <div class="card__head"><h3>Perlu restock</h3><div class="card__spacer"></div><span class="pill">${restock.length} item</span></div>
        <div class="card__body">
          ${restock.slice(0, 6).map((x) => `<div class="utang-baris">
            <div style="min-width:0"><b>${Inti.esc(x.menu.nama)}</b><div class="dim kecil">stok ${Number(x.menu.stok) || 0} · min ${Number(x.menu.stokMin) || 0}</div></div>
            <div class="utang-aksi"><b>+${x.saran}</b><button class="btn btn--sm" data-restock="${x.menu.id}">${Inti.ikon('plus', '', 13)} Beli</button></div>
          </div>`).join('')}
          <p class="dim kecil" style="margin:9px 0 0">Saran jumlah hanya dari stok minimum. Sesuaikan dengan ruang penyimpanan dan penjualan.</p>
        </div>
      </div>` : ''}

      <div class="card">
        <div class="card__head"><h3>Pemasok</h3><div class="card__spacer"></div><button class="btn btn--sm" id="tambahPemasok">${Inti.ikon('plus', '', 14)} Pemasok</button></div>
        <div class="card__body">
          ${pemasok.length ? pemasok.map((x) => `<div class="utang-baris">
            <div style="min-width:0"><b>${Inti.esc(x.nama)}</b><div class="dim kecil">${Inti.esc(x.wa || 'tanpa WA')}${x.alamat ? ' · ' + Inti.esc(x.alamat) : ''}</div></div>
            <div class="utang-aksi">
              ${x.wa ? `<button class="btn btn--sm" data-wa-pemasok="${x.id}">WA</button>` : ''}
              <button class="btn btn--sm btn--icon" data-ubah-pemasok="${x.id}" aria-label="Ubah">${Inti.ikon('edit', '', 13)}</button>
              <button class="btn btn--sm btn--icon btn--dgr" data-hapus-pemasok="${x.id}" aria-label="Hapus">${Inti.ikon('trash', '', 13)}</button>
            </div>
          </div>`).join('') : '<p class="dim kecil" style="margin:0">Belum ada pemasok. Catat nama dan nomor WA agar mudah memesan ulang.</p>'}
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Pembelian terakhir</h3><div class="card__spacer"></div><button class="btn btn--sm" id="catatPembelian" ${menu.length ? '' : 'disabled'}>${Inti.ikon('plus', '', 14)} Pembelian</button></div>
        <div class="card__body">
          ${pembelian.length ? pembelian.map((x) => `<div class="utang-baris">
            <div style="min-width:0"><b>${Inti.esc(x.nama)}</b><div class="dim kecil">${Inti.tglID(x.tgl)} · ${Inti.esc(x.pemasokNama || 'tanpa pemasok')} · ${x.jumlah} × ${Inti.rupiah(x.hargaBeli)}</div></div>
            <b>${Inti.rupiah(x.total)}</b>
          </div>`).join('') : '<p class="dim kecil" style="margin:0">Belum ada pembelian. Pembelian menambah stok dan mencatat harga beli terakhir.</p>'}
          <p class="dim kecil" style="margin:9px 0 0">Nilai pembelian tidak otomatis masuk pengeluaran harian agar tidak dihitung dua kali.</p>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Daftar makanan &amp; minuman</h3></div>
        <div class="card__body">
          <p class="dim kecil" style="margin-top:0">Daftar ini yang dilihat pelanggan saat memindai QR. Urutan di HP pelanggan mengikuti yang paling laris, dihitung dari catatan penjualan Anda.</p>
          <div id="daftarMenu"></div>
          <div class="baris-tombol" style="margin-top:11px">
            <button class="btn btn--sm" id="tambahMenu">${Inti.ikon('plus', '', 14)} Tambah item</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Cara pelanggan membayar</h3></div>
        <div class="card__body">
          <p class="dim kecil" style="margin-top:0">Isi nomor rekening atau QRIS warung. Angka ini yang ditampilkan ke pelanggan, dan mereka menekan "saya sudah bayar" setelah mengirim uang.</p>
          <div class="field">
            <label for="bBank">Bank / e-wallet</label>
            <input class="inp" id="bBank" value="${Inti.esc(b.bank || '')}" placeholder="mis. BCA, DANA, GoPay">
          </div>
          <div class="field">
            <label for="bNomor">Nomor rekening / nomor tujuan</label>
            <input class="inp" id="bNomor" inputmode="numeric" value="${Inti.esc(b.nomor || '')}" placeholder="mis. 1234567890">
          </div>
          <div class="field">
            <label for="bAtasNama">Atas nama</label>
            <input class="inp" id="bAtasNama" value="${Inti.esc(b.atasNama || '')}" placeholder="mis. Sari Wulandari">
          </div>
          <div class="field">
            <label for="bTautan">Tautan pembayaran (opsional)</label>
            <input class="inp" id="bTautan" value="${Inti.esc(b.tautan || '')}" placeholder="https://...">
          </div>
          <div class="field">
            <label for="bQris">Gambar QRIS (opsional)</label>
            <input class="inp" id="bQris" type="file" accept="image/*">
            <span class="hint">Foto QRIS warung Anda. Ditampilkan di layar pembayaran pelanggan.</span>
            ${b.qris ? `<div style="margin-top:9px"><img src="${b.qris}" alt="QRIS" style="max-width:150px;border-radius:10px;border:1px solid var(--line)"></div>` : ''}
          </div>
        </div>
        <div class="card__foot">
          <button class="btn btn--pri btn--blok" id="simpanBayar">${Inti.ikon('save')} Simpan cara pembayaran</button>
        </div>
      </div>`;

    const bukaStok = (i) => {
      const m = menu[i];
      if (!m) return;
      const sekarang = stokTerlacak(m) ? Number(m.stok) : 0;
      const modal = Inti.modal({
        judul: 'Atur stok — ' + (m.nama || 'item'),
        isi: `
          <p class="teks-biasa">Stok sekarang: <b>${sekarang}</b> ${Inti.esc(m.satuan || '')}</p>
          <div class="field">
            <label for="stokJenis">Jenis perubahan</label>
            <select class="inp" id="stokJenis">
              <option value="opname">Sesuaikan (isi stok akhir)</option>
              <option value="masuk">Stok masuk (belanja/tambahan)</option>
              <option value="keluar">Stok keluar (rusak/hilang)</option>
            </select>
          </div>
          <div class="field">
            <label for="stokJumlah">Jumlah</label>
            <input class="inp" id="stokJumlah" inputmode="numeric" placeholder="${sekarang}" value="${sekarang}">
            <span class="hint">Untuk "Sesuaikan", isi jumlah stok yang benar-benar ada.</span>
          </div>
          <div class="field" style="margin-bottom:0">
            <label for="stokKet">Catatan (opsional)</label>
            <input class="inp" id="stokKet" placeholder="Mis. belanja pasar, rusak, opname">
          </div>`,
        aksi: `<button class="btn" data-tutup>Batal</button><button class="btn btn--pri" id="simpanStok">Simpan stok</button>`,
      });
      Inti.q('#simpanStok', modal).addEventListener('click', () => {
        const jenis = Inti.q('#stokJenis', modal).value;
        const jumlah = Number(Inti.q('#stokJumlah', modal).value.replace(/[^0-9]/g, '')) || 0;
        const ket = Inti.q('#stokKet', modal).value.trim();
        if (!ubahStok(m, jenis, jumlah, ket)) return;
        Inti.tutupModal();
        Inti.toast('Stok diperbarui', 'ok');
        render();
      });
    };

    const gambarItem = () => {
      const wadah = Inti.q('#daftarMenu', root);
      if (!menu.length) {
        wadah.innerHTML = `<p class="dim kecil">Belum ada item. Tekan "Tambah item".</p>`;
        return;
      }
      wadah.innerHTML = menu.map((m, i) => {
        const stok = stokTerlacak(m) ? Number(m.stok) : null;
        const min = Number(m.stokMin) || 0;
        const status = stok === null
          ? `<span class="pill">Belum diatur</span>`
          : stok <= min
            ? `<span class="badge badge--merah">Menipis</span>`
            : `<span class="pill pill--hijau">Aman</span>`;
        return `
        <div class="field" data-baris="${i}" style="border:1px solid var(--line);border-radius:11px;padding:11px;margin-bottom:9px">
          <div class="baris-tombol" style="margin-bottom:8px">
            <input class="inp" data-f="nama" value="${Inti.esc(m.nama)}" placeholder="Nama makanan">
            <input class="inp" data-f="harga" inputmode="numeric" style="max-width:110px" value="${Number(m.harga) || 0}" placeholder="Harga">
            <button class="btn btn--sm btn--icon btn--dgr" data-hapus-menu="${i}" aria-label="Hapus">${Inti.ikon('trash', '', 14)}</button>
          </div>
          <div class="baris-tombol">
            <select class="inp" data-f="kategori">
              ${['Makanan', 'Minuman', 'Tambahan', 'Sembako', 'Jasa'].map((k) => `<option ${m.kategori === k ? 'selected' : ''}>${k}</option>`).join('')}
            </select>
            <input class="inp" data-f="ket" value="${Inti.esc(m.ket || '')}" placeholder="Keterangan (opsional)">
          </div>
          <div class="stok-baris">
            ${status}
            <span class="dim kecil">Stok: <b>${stok === null ? '—' : stok}</b> ${Inti.esc(m.satuan || '')}${stok === null ? '' : ` · min ${min}`}</span>
            <button class="btn btn--sm" data-stok-menu="${i}">${Inti.ikon('box', '', 14)} Atur stok</button>
          </div>
          <details class="stok-edit">
            <summary>Harga beli, batas minimum &amp; satuan</summary>
            <div class="baris-tombol" style="margin-top:8px">
              <label class="mini">Harga beli<input class="inp" data-f="hargaBeli" inputmode="numeric" value="${Number(m.hargaBeli) || 0}"></label>
              <label class="mini">Stok minimum<input class="inp" data-f="stokMin" inputmode="numeric" value="${min}"></label>
              <label class="mini">Satuan<input class="inp" data-f="satuan" value="${Inti.esc(m.satuan || '')}" placeholder="porsi"></label>
            </div>
          </details>
        </div>`;
      }).join('');

      Inti.qa('[data-baris]', wadah).forEach((baris) => {
        const i = Number(baris.dataset.baris);
        Inti.qa('[data-f]', baris).forEach((inp) =>
          inp.addEventListener('input', () => {
            const f = inp.dataset.f;
            menu[i][f] = ['harga', 'hargaBeli', 'stokMin'].includes(f)
              ? Number(String(inp.value).replace(/[^0-9]/g, '')) || 0
              : inp.value;
            jadwalSimpanMenu();
          }));
      });
      Inti.qa('[data-stok-menu]', wadah).forEach((b) =>
        b.addEventListener('click', () => bukaStok(Number(b.dataset.stokMenu))));
      Inti.qa('[data-hapus-menu]', wadah).forEach((b) =>
        b.addEventListener('click', () => {
          menu.splice(Number(b.dataset.hapusMenu), 1);
          simpanMenu();
          gambarItem();
        }));
    };

    const simpanMenu = () => {
      const w2 = warung() || {};
      w2.menu = menu;
      simpanWarung(w2);
      if (typeof Terbit !== 'undefined') {
        Terbit.antre(() => warung(), {});
      }
    };

    let timerMenu = null;
    const jadwalSimpanMenu = () => {
      clearTimeout(timerMenu);
      timerMenu = setTimeout(simpanMenu, 450);
    };

    Inti.q('#tambahMenu', root).addEventListener('click', () => {
      menu.push({ id: Data.uid('mn'), nama: '', harga: 0, kategori: 'Makanan', ket: '', foto: null,
        stok: null, stokMin: 0, hargaBeli: 0, satuan: '' });
      simpanMenu();
      gambarItem();
      const inp = Inti.qa('[data-baris] [data-f="nama"]', root).pop();
      if (inp) inp.focus();
    });

    Inti.q('#simpanBayar', root).addEventListener('click', () => {
      const w2 = warung() || {};
      w2.bayar = {
        bank: Inti.q('#bBank', root).value.trim(),
        nomor: Inti.q('#bNomor', root).value.trim(),
        atasNama: Inti.q('#bAtasNama', root).value.trim(),
        tautan: Inti.q('#bTautan', root).value.trim(),
        qris: w2.bayar ? w2.bayar.qris || '' : '',
      };
      simpanWarung(w2);
      if (typeof Terbit !== 'undefined') Terbit.antre(() => warung(), {});
      Inti.toast('Cara pembayaran tersimpan', 'ok');
      render();
    });

    const inpQris = Inti.q('#bQris', root);
    inpQris.addEventListener('change', () => {
      const f = inpQris.files[0];
      if (!f) return;
      if (f.size > 300 * 1024) { Inti.toast('Gambar terlalu besar (maks 300 KB)', 'err'); return; }
      const rd = new FileReader();
      rd.onload = () => {
        const w2 = warung() || {};
        w2.bayar = { ...(w2.bayar || {}), qris: String(rd.result) };
        simpanWarung(w2);
        if (typeof Terbit !== 'undefined') Terbit.antre(() => warung(), {});
        Inti.toast('QRIS tersimpan', 'ok');
        render();
      };
      rd.readAsDataURL(f);
    });

    const bukaPemasok = (id) => {
      const p = id ? pemasok.find((x) => x.id === id) : null;
      const modal = Inti.modal({
        judul: p ? 'Ubah pemasok' : 'Pemasok baru',
        isi: `
          <div class="field"><label for="psNama">Nama pemasok</label><input class="inp" id="psNama" value="${Inti.esc(p ? p.nama : '')}" placeholder="Mis. Toko Sembako Jaya"></div>
          <div class="field"><label for="psWa">Nomor WhatsApp</label><input class="inp" id="psWa" inputmode="tel" value="${Inti.esc(p ? p.wa || '' : '')}" placeholder="0812..."></div>
          <div class="field"><label for="psAlamat">Alamat (opsional)</label><input class="inp" id="psAlamat" value="${Inti.esc(p ? p.alamat || '' : '')}" placeholder="Pasar / jalan"></div>
          <div class="field" style="margin-bottom:0"><label for="psKet">Catatan (opsional)</label><input class="inp" id="psKet" value="${Inti.esc(p ? p.ket || '' : '')}" placeholder="Mis. langganan telur"></div>`,
        aksi: `<button class="btn" data-tutup>Batal</button><button class="btn btn--pri" id="simpanPemasok">Simpan</button>`,
      });
      Inti.q('#simpanPemasok', modal).addEventListener('click', () => {
        const nama = Inti.q('#psNama', modal).value.trim();
        if (!nama) { Inti.toast('Nama pemasok wajib diisi', 'err'); return; }
        const rek = {
          nama,
          wa: Inti.q('#psWa', modal).value.trim(),
          alamat: Inti.q('#psAlamat', modal).value.trim(),
          ket: Inti.q('#psKet', modal).value.trim(),
        };
        if (p) ubahPemasok(p.id, rek); else tambahPemasok(rek);
        Inti.tutupModal();
        Inti.toast(p ? 'Pemasok diperbarui' : 'Pemasok disimpan', 'ok');
        render();
      });
    };

    const bukaPembelian = (menuId) => {
      const awal = menu.find((x) => x.id === menuId) || menu[0];
      if (!awal) { Inti.toast('Tambahkan menu dulu', 'err'); return; }
      const modal = Inti.modal({
        judul: 'Catat pembelian',
        isi: `
          <div class="field"><label for="beliMenu">Barang</label><select class="inp" id="beliMenu">
            ${menu.map((m) => `<option value="${m.id}" ${m.id === awal.id ? 'selected' : ''}>${Inti.esc(m.nama || 'Tanpa nama')}</option>`).join('')}
          </select></div>
          <div class="field"><label for="beliJumlah">Jumlah masuk</label><input class="inp" id="beliJumlah" inputmode="numeric" value="1"></div>
          <div class="field"><label for="beliHarga">Harga beli per satuan</label><div class="inp--gabung inp"><span>Rp</span><input class="inp" id="beliHarga" inputmode="numeric" value="${formatUang(Number(awal.hargaBeli) || 0)}"></div></div>
          <div class="field"><label for="beliPemasok">Pemasok (opsional)</label><select class="inp" id="beliPemasok">
            <option value="">Tanpa pemasok</option>
            ${pemasok.map((x) => `<option value="${x.id}">${Inti.esc(x.nama)}</option>`).join('')}
          </select></div>
          <div class="field"><label for="beliTgl">Tanggal</label><input class="inp" type="date" id="beliTgl" value="${Inti.hariIni()}"></div>
          <div class="field" style="margin-bottom:0"><label for="beliKet">Catatan (opsional)</label><input class="inp" id="beliKet" placeholder="Mis. belanja pasar pagi"></div>`,
        aksi: `<button class="btn" data-tutup>Batal</button><button class="btn btn--pri" id="simpanPembelian">Simpan pembelian</button>`,
      });
      pasangUang(Inti.q('#beliHarga', modal));
      Inti.q('#beliMenu', modal).addEventListener('change', () => {
        const m = menu.find((x) => x.id === Inti.q('#beliMenu', modal).value);
        if (m) Inti.q('#beliHarga', modal).value = formatUang(Number(m.hargaBeli) || 0);
      });
      Inti.q('#simpanPembelian', modal).addEventListener('click', () => {
        const mid = Inti.q('#beliMenu', modal).value;
        const m = menu.find((x) => x.id === mid);
        const jumlah = Math.max(1, Number(String(Inti.q('#beliJumlah', modal).value).replace(/[^0-9]/g, '')) || 0);
        const hargaBeli = bacaUang(Inti.q('#beliHarga', modal));
        const pid = Inti.q('#beliPemasok', modal).value;
        const ps = pemasok.find((x) => x.id === pid);
        if (!m) { Inti.toast('Barang tidak ditemukan', 'err'); return; }
        const ok = catatPembelian({
          id: Data.uid('pb'), tgl: Inti.q('#beliTgl', modal).value || Inti.hariIni(),
          menuId: mid, nama: m.nama, jumlah, hargaBeli,
          pemasokId: pid, pemasokNama: ps ? ps.nama : '',
          ket: Inti.q('#beliKet', modal).value.trim(),
        });
        if (!ok) { Inti.toast('Pembelian gagal disimpan', 'err'); return; }
        Inti.tutupModal();
        Inti.toast('Pembelian disimpan, stok bertambah', 'ok');
        render();
      });
    };

    Inti.q('#tambahPemasok', root).addEventListener('click', () => bukaPemasok());
    Inti.q('#catatPembelian', root).addEventListener('click', () => bukaPembelian());
    Inti.qa('[data-restock]', root).forEach((b) =>
      b.addEventListener('click', () => bukaPembelian(b.dataset.restock)));
    Inti.qa('[data-ubah-pemasok]', root).forEach((b) =>
      b.addEventListener('click', () => bukaPemasok(b.dataset.ubahPemasok)));
    Inti.qa('[data-wa-pemasok]', root).forEach((b) =>
      b.addEventListener('click', () => {
        const p = pemasok.find((x) => x.id === b.dataset.waPemasok);
        if (p) Inti.bukaWA(p.wa, 'Halo ' + p.nama + ', saya dari ' + ((warung() || {}).nama || 'warung') + '.');
      }));
    Inti.qa('[data-hapus-pemasok]', root).forEach((b) =>
      b.addEventListener('click', async () => {
        const p = pemasok.find((x) => x.id === b.dataset.hapusPemasok);
        if (!p) return;
        const ya = await Inti.konfirmasi({
          judul: 'Hapus pemasok?',
          pesan: p.nama + ' akan dihapus. Riwayat pembelian tetap tersimpan.',
          labelYa: 'Hapus', bahaya: true,
        });
        if (ya) { hapusPemasok(p.id); Inti.toast('Pemasok dihapus', 'ok'); render(); }
      }));

    gambarItem();
  };

  /* ═══════════════ Kerangka ═══════════════ */
  const TAB = [
    { id: 'dasbor', label: 'Dasbor', ic: 'dashboard', judul: 'Dasbor Warung', sub: 'Ringkasan usaha hari ini' },
    { id: 'catat', label: 'Catat', ic: 'plus', judul: 'Catat Penjualan', sub: 'Pendapatan harian warung' },
    { id: 'pesanan', label: 'Pesanan', ic: 'cart', judul: 'Pesanan Masuk', sub: 'Pesanan & pembayaran pelanggan' },
    { id: 'menu', label: 'Menu', ic: 'menu', judul: 'Daftar Menu', sub: 'Makanan, harga & cara bayar' },
    { id: 'riwayat', label: 'Riwayat', ic: 'chart', judul: 'Riwayat', sub: 'Rekap penjualan Anda' },
    { id: 'kirim', label: 'Kirim', ic: 'send', judul: 'Kirim Laporan', sub: 'Ke pengelola Warung Go' },
    { id: 'warung', label: 'Warung', ic: 'store', judul: 'Data Warung', sub: 'Profil & pengaturan' },
    { id: 'sinkron', label: 'Sinkron', ic: 'refresh', judul: 'Kirim Otomatis', sub: 'Sambungkan ke server pengelola' },
  ];

  // Laporan untuk dikirim otomatis: seluruh catatan + data warung.
  // Catatan boleh kosong — perubahannya mungkin hanya daftar menu atau
  // cara pembayaran, dan itu tetap perlu sampai ke situs agar QR pelanggan
  // menampilkan menu terbaru.
  const laporanSinkron = () => {
    const w = profilLaporan();
    return w ? Data.buatLaporan(w, catatan()) : null;
  };


  /* ═══════════════ TAB: DASBOR ═══════════════ */
  // Perayaan kecil saat target harian tercapai — sekali per hari, dan
  // dimatikan saat pengguna meminta kurangi gerak.
  const rayakanTarget = (capai, hari) => {
    if (capai < 100 || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const kunci = 'wgd-rayakan-target-' + hari;
    try {
      if (localStorage.getItem(kunci)) return;
      localStorage.setItem(kunci, '1');
    } catch (e) { return; }
    const c = document.createElement('canvas');
    c.className = 'konfeti';
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    document.body.appendChild(c);
    const g = c.getContext('2d');
    if (!g) { c.remove(); return; }
    const warna = ['#f7871b', '#ffc061', '#0e9b72', '#34d6a0', '#fdf8f0'];
    const butir = Array.from({ length: 110 }, () => ({
      x: Math.random() * c.width,
      y: -18 - Math.random() * c.height * 0.4,
      w: 5 + Math.random() * 7,
      h: 8 + Math.random() * 9,
      vy: 2.4 + Math.random() * 3.4,
      vx: -1.6 + Math.random() * 3.2,
      rot: Math.random() * Math.PI,
      vr: -0.16 + Math.random() * 0.32,
      warna: warna[(Math.random() * warna.length) | 0],
    }));
    const mulai = performance.now();
    const gambar = (t) => {
      const umur = t - mulai;
      g.clearRect(0, 0, c.width, c.height);
      butir.forEach((b) => {
        b.x += b.vx; b.y += b.vy; b.rot += b.vr;
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.rot);
        g.globalAlpha = Math.max(0, 1 - umur / 2600);
        g.fillStyle = b.warna;
        g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        g.restore();
      });
      if (umur < 2600) requestAnimationFrame(gambar);
      else c.remove();
    };
    requestAnimationFrame(gambar);
  };

  const renderDasbor = (root) => {
    const w = warung();
    if (!w) {
      root.innerHTML = `
        <div class="dasbor">
          <section class="dash-hero">
            <span class="dash-hero__orb dash-hero__orb--amber"></span>
            <span class="dash-hero__orb dash-hero__orb--leaf"></span>
            <div class="dash-hero__head">
              <div>
                <div class="dash-eyebrow">MULAI DI SINI</div>
                <h2>Halo, <span>${Inti.esc(pelaku())}</span></h2>
                <p>Lengkapi data warung agar dasbor bisa menampilkan ringkasan usaha.</p>
              </div>
            </div>
            <div class="dash-hero__body">
              <div>
                <div class="dash-hero__label">Langkah pertama</div>
                <div class="dash-hero__val" style="font-size:clamp(22px,5vw,30px)">Isi data warung</div>
                <div class="dash-hero__sub">Nama dan alamat dipakai di menu QR pelanggan.</div>
              </div>
            </div>
          </section>
          <section class="dash-panel">
            ${Inti.kosong({
              ikon: 'store', judul: 'Warung belum lengkap',
              pesan: 'Isi nama, alamat, dan nomor WhatsApp warung untuk mulai mencatat penjualan.',
              aksi: '<button class="btn btn--pri" data-pindah="warung">Isi Data Warung</button>',
            })}
          </section>
        </div>`;
      Inti.qa('[data-pindah]', root).forEach((b) =>
        b.addEventListener('click', () => pindah(b.dataset.pindah))
      );
      return;
    }

    const daftar = catatan();
    const r = Data.ringkas(daftar);
    const hariIni = Inti.hariIni();
    const h = cariCatatan(hariIni);
    const kemarin = cariCatatan(Inti.geserHari(hariIni, -1));
    const omzetHari = h ? Number(h.omzet) || 0 : 0;
    const labaHari = h ? omzetHari - (Number(h.pengeluaran) || 0) : 0;
    const trxHari = h ? Number(h.jumlahTransaksi) || 0 : 0;
    const bulanIni = hariIni.slice(0, 7);
    const rb = Data.ringkas(daftar.filter((c) => String(c.tgl).slice(0, 7) === bulanIni));
    const delta = kemarin && (Number(kemarin.omzet) || 0)
      ? Math.round(((omzetHari - (Number(kemarin.omzet) || 0)) / (Number(kemarin.omzet) || 1)) * 100)
      : null;
    const trend = delta == null ? '' : delta === 0
      ? '<span class="dash-trend stabil">▬ stabil</span>'
      : `<span class="dash-trend ${delta >= 0 ? 'naik' : 'turun'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}%</span>`;
    const grafik = Data.perHari(daftar, state.dasborHari).map((x) => ({
      label: String(Number(x.tgl.slice(8, 10))), nilai: x.omzet, tgl: x.tgl,
    }));
    const ww = wawasan();
    const ut = ringkasUtang();
    const menu = daftarMenu();
    const laris = Data.itemTerlaris(daftar, 6);
    const target = Number(w.targetBulanan) || 0;
    const capai = target ? Math.min(100, Math.round((rb.totalOmzet / target) * 100)) : 0;
    const terbaru = [...daftar].sort((a, b) => String(b.tgl).localeCompare(String(a.tgl))).slice(0, 4);
    const maksLaris = Math.max(...laris.map((x) => x.jumlah), 1);
    const jam = new Date().getHours();
    const salam = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 19 ? 'Selamat sore' : 'Selamat malam';
    const tanggal = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    // Target harian diturunkan dari target bulanan agar pemilik punya
    // sasaran kecil yang bisa dikejar tiap hari, bukan angka bulanan saja.
    const hariBulan = new Date(Number(bulanIni.slice(0, 4)), Number(bulanIni.slice(5, 7)), 0).getDate();
    const hariKe = Number(hariIni.slice(8, 10));
    const targetHarian = target ? Math.round(target / hariBulan) : 0;
    const capaiHarian = targetHarian ? Math.min(100, Math.round((omzetHari / targetHarian) * 100)) : 0;
    const paceBulan = target ? rb.totalOmzet - (target * hariKe) / hariBulan : 0;
    const catatTarget = !target
      ? 'Atur target bulanan agar target harian muncul di sini.'
      : capaiHarian >= 100
        ? 'Target hari ini tercapai. Kerja bagus!'
        : paceBulan >= 0
          ? 'Sedikit di atas jalur bulan ini. Pertahankan.'
          : 'Sedikit di bawah jalur bulan ini. Satu pesanan lagi bisa mengejar.';
    const tglTercatat = new Set(daftar.map((c) => String(c.tgl)));
    let rentet = 0;
    let tglHitung = tglTercatat.has(hariIni) ? hariIni : Inti.geserHari(hariIni, -1);
    while (tglTercatat.has(tglHitung)) { rentet += 1; tglHitung = Inti.geserHari(tglHitung, -1); }
    const pesanRentet = rentet === 0
      ? 'Catat penjualan hari ini untuk memulai rentetan.'
      : rentet >= 7
        ? 'Sepekan penuh tercatat. Laporan bulan ini akan rapi.'
        : rentet === 1
          ? 'Awal bagus. Catat lagi besok agar rentetan bertambah.'
          : 'Terus catat tiap hari supaya tren makin akurat.';

    const warnaDonut = ['var(--amber)', 'var(--leaf)', 'var(--biru)'];
    const kategori = Data.pengeluaranPerKategori(daftar, bulanIni);
    const totalKategori = kategori.reduce((s, x) => s + x.jumlah, 0);
    const potongan = kategori.slice(0, 3).map((x, i) => ({ label: x.kategori, nilai: x.jumlah, warna: warnaDonut[i] }));
    const sisaKategori = Math.max(0, totalKategori - potongan.reduce((s, x) => s + x.nilai, 0));
    if (sisaKategori > 0) potongan.push({ label: 'Lainnya', nilai: sisaKategori, warna: 'var(--krem)' });
    let jalan = 0;
    const gradienDonut = totalKategori
      ? potongan.map((x) => {
          const awal = (jalan / totalKategori) * 100;
          jalan += x.nilai;
          const akhir = (jalan / totalKategori) * 100;
          return `${x.warna} ${awal.toFixed(2)}% ${akhir.toFixed(2)}%`;
        }).join(',')
      : 'var(--line) 0 100%';

    let sinkron = false;
    try { sinkron = !!Sinkron.setelan().alamat; } catch (e) { /* blok sinkron opsional */ }
    const kartu = ({ ikon, warna = 'amber', label, nilai, sub, kaki = '' }) => `
      <article class="dash-stat dash-stat--${warna}">
        <div class="dash-stat__top">
          <span class="dash-stat__ic">${Inti.ikon(ikon, '', 17)}</span>
          ${kaki}
        </div>
        <div class="dash-stat__val">${nilai}</div>
        <div class="dash-stat__label">${Inti.esc(label)}</div>
        <div class="dash-stat__sub">${sub}</div>
      </article>`;

    root.innerHTML = `
      <div class="dasbor">
        ${htmlPanduan()}
        <section class="dash-hero">
          <span class="dash-hero__orb dash-hero__orb--amber"></span>
          <span class="dash-hero__orb dash-hero__orb--leaf"></span>
          <div class="dash-hero__head">
            <div>
              <div class="dash-eyebrow">DASBOR WARUNG · ${Inti.esc(tanggal)}</div>
              <h2>${salam}, <span>${Inti.esc(w.nama || 'Warung Anda')}</span></h2>
              <p>Ringkasan usaha hari ini, langsung dari catatan Anda sendiri.</p>
            </div>
            <div class="dash-hero__tools">
              <button class="dash-chip dash-chip--btn" data-pindah="catat">${Inti.ikon('plus', '', 14)} Catat</button>
              <button class="dash-chip dash-chip--btn" data-pindah="menu">${Inti.ikon('menu', '', 14)} Menu</button>
              <button class="dash-chip dash-chip--btn" data-pindah="pesanan">${Inti.ikon('cart', '', 14)} Pesanan</button>
              <button class="dash-chip dash-chip--btn" data-pindah="kirim">${Inti.ikon('send', '', 14)} Kirim</button>
            </div>
          </div>
          <div class="dash-hero__body">
            <div>
              <div class="dash-hero__label">Pendapatan hari ini</div>
              <div class="dash-hero__val">${Inti.rupiah(omzetHari)}</div>
              <div class="dash-hero__sub">${Inti.angka(trxHari)} transaksi · ${h ? 'catatan hari ini sudah diisi' : 'belum ada catatan hari ini'}</div>
            </div>
            ${trend ? `<div class="dash-hero__trend">${trend}<small>vs kemarin</small></div>` : ''}
          </div>
          <div class="dash-hero__meta">
            <div><span>Bulan ini</span><b>${Inti.rupiah(rb.totalOmzet)}</b></div>
            <div><span>Laba bulan ini</span><b>${Inti.rupiah(rb.laba)}</b></div>
            <div><span>Hari tercatat</span><b>${Inti.angka(r.hariTercatat)}</b></div>
          </div>
        </section>

        <div class="dash-fokus">
          <div class="dash-fokus__card">
            <div class="dash-fokus__label"><span>Target hari ini</span>${Inti.ikon('chart', '', 15)}</div>
            <div class="dash-fokus__big">${targetHarian ? Inti.rupiah(omzetHari) : 'Belum diatur'}${targetHarian ? `<small>dari ${Inti.rupiah(targetHarian)}</small>` : ''}</div>
            <div class="dash-fokus__bar"><i style="width:${capaiHarian}%"></i></div>
            <p class="dash-fokus__note">${Inti.esc(catatTarget)}</p>
          </div>
          <div class="dash-fokus__card dash-fokus__card--rentet">
            <div class="dash-fokus__label"><span>Rentetan mencatat</span>${Inti.ikon('flame', '', 15)}</div>
            <div class="dash-fokus__big">${Inti.angka(rentet)} hari<small>${rentet >= 2 ? 'berturut-turut' : ''}</small></div>
            <div class="dash-fokus__bar"><i style="width:${Math.min(100, Math.round((rentet / 7) * 100))}%"></i></div>
            <p class="dash-fokus__note">${Inti.esc(pesanRentet)}</p>
          </div>
        </div>

        <div class="dash-stats">
          ${kartu({ ikon: 'wallet', warna: 'amber', label: 'Pendapatan hari ini', nilai: Inti.rupiah(omzetHari), sub: `${Inti.angka(trxHari)} transaksi hari ini`, kaki: '<span class="dash-stat__badge">Hari ini</span>' })}
          ${kartu({ ikon: 'chart', warna: labaHari < 0 ? 'merah' : 'hijau', label: 'Laba hari ini', nilai: Inti.rupiah(labaHari), sub: 'Pendapatan dikurangi pengeluaran', kaki: '<span class="dash-stat__badge dash-stat__badge--hijau">Hari ini</span>' })}
          ${kartu({ ikon: 'cart', warna: 'biru', label: 'Transaksi hari ini', nilai: Inti.angka(trxHari), sub: 'Jumlah transaksi tercatat', kaki: '<span class="dash-stat__badge dash-stat__badge--biru">Live</span>' })}
          ${kartu({ ikon: 'wallet', warna: 'ungu', label: 'Pengeluaran bulan ini', nilai: Inti.rupiah(rb.totalPengeluaran), sub: `${Inti.angka(rb.hariTercatat)} hari tercatat`, kaki: '<span class="dash-stat__badge dash-stat__badge--ungu">Bulan ini</span>' })}
        </div>

        <div class="dash-grid">
          <section class="dash-panel dash-panel--wide">
            <div class="dash-panel__head">
              <div>
                <div class="dash-eyebrow">ANALITIK</div>
                <h3>Tren pendapatan</h3>
                <p class="dash-panel__sub">Pendapatan warung Anda</p>
              </div>
              <div class="seg" id="segDasborHari">
                <button data-dasbor-hari="7" class="${state.dasborHari === 7 ? 'on' : ''}">7 hari</button>
                <button data-dasbor-hari="14" class="${state.dasborHari === 14 ? 'on' : ''}">14 hari</button>
                <button data-dasbor-hari="30" class="${state.dasborHari === 30 ? 'on' : ''}">30 hari</button>
              </div>
            </div>
            <div class="dash-chart">${Inti.grafikArea(grafik, { tinggi: 210 })}</div>
            <div class="dash-chart__foot">
              <span>${Inti.angka(r.hariTercatat)} hari tercatat · ${Inti.angka(r.totalTransaksi)} transaksi</span>
              <span>${trend || 'Belum ada pembanding'}</span>
            </div>
          </section>

          <section class="dash-panel dash-panel--side">
            <div class="dash-panel__head">
              <div>
                <div class="dash-eyebrow">KOMPOSISI</div>
                <h3>Pengeluaran bulan ini</h3>
                <p class="dash-panel__sub">Per kategori belanja</p>
              </div>
            </div>
            <div class="dash-donut-wrap">
              <div class="dash-donut" style="background:conic-gradient(${gradienDonut})">
                <div class="dash-donut__hole">
                  <b>${totalKategori ? Inti.angka(Math.round(totalKategori / 1000)) + 'rb' : '—'}</b>
                  <span>pengeluaran</span>
                </div>
              </div>
              <div class="dash-legend">
                ${potongan.length ? potongan.map((x) => `
                  <div class="dash-legend__row">
                    <span class="dash-legend__dot" style="background:${x.warna}"></span>
                    <span class="dash-legend__nama">${Inti.esc(x.label)}</span>
                    <b>${totalKategori ? Math.round((x.nilai / totalKategori) * 100) : 0}%</b>
                  </div>`).join('') : '<p class="dim kecil" style="margin:0">Belum ada pengeluaran bulan ini.</p>'}
              </div>
            </div>
          </section>
        </div>

        <div class="dash-mini-grid">
          <div class="dash-mini"><span>Stok menipis</span><b class="${ww.rendah.length ? 'merah' : 'hijau'}">${Inti.angka(ww.rendah.length)}</b><small>barang perlu dicek</small></div>
          <div class="dash-mini"><span>Utang</span><b>${Inti.rupiah(ut.utang)}</b><small>belum lunas</small></div>
          <div class="dash-mini"><span>Piutang</span><b>${Inti.rupiah(ut.piutang)}</b><small>belum dibayar pelanggan</small></div>
          <div class="dash-mini"><span>Menu terdaftar</span><b>${Inti.angka(menu.length)}</b><small>siap dijual</small></div>
        </div>

        <section class="dash-panel">
          <div class="dash-panel__head">
            <div>
              <div class="dash-eyebrow">TARGET</div>
              <h3>Target bulan ini</h3>
            </div>
            <button class="dash-chip dash-chip--btn" data-atur-target>${Inti.ikon('chart', '', 14)} Atur target</button>
          </div>
          <div class="dash-target">
            <div class="dash-target__bar"><i style="width:${capai}%"></i></div>
            <div class="dash-target__meta">
              <b>${target ? Inti.rupiah(rb.totalOmzet) : 'Belum diatur'}</b>
              <span>${target ? 'dari ' + Inti.rupiah(target) + ' · ' + capai + '%' : 'Tentukan target omzet agar progres terlihat.'}</span>
            </div>
          </div>
        </section>

        <section class="dash-panel">
          <div class="dash-panel__head">
            <div>
              <div class="dash-eyebrow">PRODUK</div>
              <h3>Menu terlaris</h3>
            </div>
            <button class="dash-chip dash-chip--btn" data-pindah="menu">${Inti.ikon('menu', '', 14)} Kelola menu</button>
          </div>
          <div class="dash-list">
            ${laris.length ? laris.map((x, i) => `
              <div class="dash-row">
                <span class="dash-row__rank">${String(i + 1).padStart(2, '0')}</span>
                <span class="dash-row__label">${Inti.esc(x.nama)}</span>
                <span class="dash-row__meter"><i style="width:${Math.max(4, Math.round((x.jumlah / maksLaris) * 100))}%"></i></span>
                <span class="dash-row__val"><b>${Inti.angka(x.jumlah)}</b><small>terjual</small></span>
              </div>`).join('') : '<p class="dim kecil" style="margin:0">Belum ada rincian barang. Catat penjualan lewat kasir cepat atau isi rincian barang.</p>'}
          </div>
        </section>

        <section class="dash-panel">
          <div class="dash-panel__head">
            <div>
              <div class="dash-eyebrow">RIWAYAT</div>
              <h3>Catatan terbaru</h3>
            </div>
            <button class="dash-chip dash-chip--btn" data-pindah="riwayat">${Inti.ikon('chart', '', 14)} Lihat semua</button>
          </div>
          <div class="dash-list">
            ${terbaru.length ? terbaru.map((c, i) => `
              <button class="dash-row" data-pindah="riwayat">
                <span class="dash-row__rank">${String(i + 1).padStart(2, '0')}</span>
                <span class="dash-row__label">${Inti.esc(Inti.tglPendek(c.tgl))} · ${Inti.angka(c.jumlahTransaksi || 0)} trx</span>
                <span class="dash-row__val"><b>${Inti.rupiah(c.omzet)}</b><small>${Number(c.pengeluaran) ? 'keluar ' + Inti.rupiah(c.pengeluaran) : 'tanpa pengeluaran'}</small></span>
              </button>`).join('') : '<p class="dim kecil" style="margin:0">Belum ada catatan. Mulai dari tombol Catat.</p>'}
          </div>
        </section>

        <section class="dash-panel">
          <div class="dash-panel__head">
            <div>
              <div class="dash-eyebrow">SARAN</div>
              <h3>Saran hari ini</h3>
            </div>
            <span class="pill">${ww.saran.length} catatan</span>
          </div>
          <div class="dash-feed">
            ${ww.saran.map((x) => `
              <div class="dash-feed__item">
                <span class="dash-feed__dot"></span>
                <div class="dash-feed__isi"><p>${Inti.ikon(x.ikon, '', 14)} ${Inti.esc(x.teks)}</p></div>
              </div>`).join('')}
          </div>
        </section>

        <section class="dash-panel">
          <div class="dash-panel__head">
            <div>
              <div class="dash-eyebrow">SISTEM</div>
              <h3>Status aplikasi</h3>
            </div>
            <div class="dash-hero__tools">
              <button class="dash-chip dash-chip--btn" data-cadangkan>${Inti.ikon('download', '', 14)} Cadangkan</button>
              <button class="dash-chip dash-chip--btn" data-pindah="sinkron">${Inti.ikon('refresh', '', 14)} Atur sinkron</button>
            </div>
          </div>
          <div class="dash-mini-grid">
            <div class="dash-mini"><span>Penyimpanan</span><b class="hijau">Di HP ini</b><small>tanpa server wajib</small></div>
            <div class="dash-mini"><span>Sinkron otomatis</span><b class="${sinkron ? 'hijau' : ''}">${sinkron ? 'Aktif' : 'Belum diatur'}</b><small>opsional ke pengelola</small></div>
            <div class="dash-mini"><span>Cadangan</span><b>${S.adaCadangan() ? 'Tersedia' : 'Belum ada'}</b><small>dari tab Warung</small></div>
            <div class="dash-mini"><span>Versi data</span><b>v${Inti.angka((db().meta || {}).versi || 4)}</b><small>${Inti.angka(daftarPelanggan().length)} pelanggan</small></div>
          </div>
        </section>
      </div>
    `;

    Inti.qa('[data-pindah]', root).forEach((b) =>
      b.addEventListener('click', () => pindah(b.dataset.pindah))
    );
    Inti.qa('[data-dasbor-hari]', root).forEach((b) =>
      b.addEventListener('click', () => { state.dasborHari = Number(b.dataset.dasborHari); render(); })
    );
    const aturTarget = Inti.q('[data-atur-target]', root);
    if (aturTarget) aturTarget.addEventListener('click', () => bukaTarget());
    const cadangkan = Inti.q('[data-cadangkan]', root);
    if (cadangkan) cadangkan.addEventListener('click', () => {
      Inti.unduh('cadangan-warung-' + Inti.hariIni() + '.json', JSON.stringify(db(), null, 2), 'application/json');
      Inti.toast('Cadangan diunduh', 'ok');
    });
    pasangPanduan(root);
    rayakanTarget(capaiHarian, hariIni);
  };

  const bukaTarget = () => {
    const w = warung();
    if (!w) return;
    const m = Inti.modal({
      judul: 'Target omzet bulan ini',
      isi: `<div class="bidang">
        <label for="targetBulanan">Target pendapatan (Rp)</label>
        <input id="targetBulanan" inputmode="numeric" value="${formatUang(w.targetBulanan)}" placeholder="mis. 5.000.000">
        <div class="dim" style="font-size:12px;margin-top:5px">Target hanya pengingat di dasbor. Tidak mengubah catatan atau laporan.</div>
      </div>`,
      aksi: '<button class="btn" data-tutup>Batal</button><button class="btn btn--pri" id="simpanTarget">Simpan target</button>',
    });
    const inp = Inti.q('#targetBulanan', m);
    pasangUang(inp);
    Inti.q('#simpanTarget', m).addEventListener('click', () => {
      const nilai = bacaUang(inp);
      simpanWarung({ ...warung(), targetBulanan: nilai });
      catatAudit('Atur target omzet', Inti.rupiah(nilai));
      Inti.tutupModal();
      Inti.toast('Target bulan ini disimpan', 'ok');
      render();
    });
  };

  const renderSinkron = (root) => {
    Sinkron.aturPeran('pemilik');
    const s = Sinkron.setelan();
    root.innerHTML = `
      <div class="card">
        <div class="card__head"><h3>Kirim otomatis ke pengelola</h3></div>
        <div class="card__body">
          <p class="teks-biasa">Isi alamat server sinkron dari pengelola. Setelah itu catatan Anda terkirim sendiri setiap kali ada perubahan — Anda tidak perlu lagi menekan Kirim.</p>
          <div class="bidang">
            <label for="alamatSinkron">Alamat server</label>
            <input id="alamatSinkron" type="url" inputmode="url" placeholder="http://192.168.1.10:8787" value="${Inti.esc(s.alamat)}">
          </div>
          <div class="bidang">
            <label for="kunciSinkron">Kunci kirim (KUNCI_TULIS dari pengelola)</label>
            <input id="kunciSinkron" type="password" placeholder="Dari pengelola" value="${Inti.esc(s.kunci)}">
            <div class="dim" style="font-size:12px;margin-top:4px">Kunci ini hanya untuk mengirim. Pengelola memegang kunci lain untuk membaca.</div>
          </div>
          <div class="bidang">
            <label for="tenantSinkron">ID tenant (opsional)</label>
            <input id="tenantSinkron" placeholder="mis. warung-bu-sari" value="${Inti.esc(s.tenant || '')}">
            <div class="dim" style="font-size:12px;margin-top:4px">Isi bila pengelola memberi ID tenant. Kosongkan untuk server lama.</div>
          </div>
          <div class="baris-tombol">
            <button class="btn btn--pri" id="simpanSinkron">${Inti.ikon('save')} Simpan</button>
            <button class="btn" id="ujiSinkron">${Inti.ikon('refresh')} Uji sambungan</button>
            <button class="btn" id="kirimSekarang" ${s.alamat ? '' : 'disabled'}>${Inti.ikon('send')} Kirim sekarang</button>
          </div>
          <div id="statusSinkron" style="margin-top:12px"></div>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h3>Catatan penting</h3></div>
        <div class="card__body">
          <div class="notis notis--hijau">${Inti.ikon('shield', '', 18)}<span>Anda hanya <b>mengirim</b> laporan ke pengelola. Tidak ada cara melihat data warung lain.</span></div>
          <div class="notis notis--kuning">${Inti.ikon('alert', '', 18)}<span>Bila alamat ini dikosongkan, kirim laporan tetap bisa lewat tab <b>Kirim</b> (berkas atau WhatsApp).</span></div>
        </div>
      </div>
    `;

    const kotakStatus = Inti.q('#statusSinkron', root);
    const tulisStatus = (pesan, jenis = 'info') => {
      kotakStatus.innerHTML = `<div class="notis notis--${jenis === 'ok' ? 'hijau' : jenis === 'err' ? 'merah' : 'biru'}">${Inti.ikon(jenis === 'ok' ? 'check' : jenis === 'err' ? 'alert' : 'info', '', 18)}<span>${Inti.esc(pesan)}</span></div>`;
    };

    Inti.q('#simpanSinkron', root).addEventListener('click', () => {
      Sinkron.simpanSetelan({
        alamat: Inti.q('#alamatSinkron', root).value,
        kunci: Inti.q('#kunciSinkron', root).value,
        tenant: Inti.q('#tenantSinkron', root).value,
      });
      Inti.toast('Setelan sinkron disimpan', 'ok');
      render();
    });

    Inti.q('#ujiSinkron', root).addEventListener('click', async () => {
      Sinkron.simpanSetelan({
        alamat: Inti.q('#alamatSinkron', root).value,
        kunci: Inti.q('#kunciSinkron', root).value,
        tenant: Inti.q('#tenantSinkron', root).value,
      });
      tulisStatus('Menghubungi server…');
      try {
        const st = await Sinkron.uji();
        tulisStatus('Server terhubung dan siap menerima laporan.', 'ok');
      } catch (e) {
        tulisStatus(e.message, 'err');
      }
    });

    Inti.q('#kirimSekarang', root).addEventListener('click', async () => {
      const laporan = laporanSinkron();
      if (!laporan) return tulisStatus('Belum ada catatan atau data warung untuk dikirim.', 'err');
      tulisStatus('Mengirim laporan…');
      try {
        const hasil = await Sinkron.kirimLaporan(laporan);
        tulisStatus(`Terkirim. Pengelola kini punya ${hasil.jumlahHari} hari catatan Anda.`, 'ok');
      } catch (e) {
        tulisStatus(e.message, 'err');
      }
    });
  };

  const bangunTabbar = () => {
    const tb = Inti.q('#tabbar');
    const perlu = typeof PesananPemilik !== 'undefined' ? PesananPemilik.perluPerhatian() : 0;
    tb.innerHTML = TAB.map((t) => `
      <button class="tabbar__item ${state.tab === t.id ? 'on' : ''}" data-tab="${t.id}">
        ${Inti.ikon(t.ic, '', 21)}<span>${t.label}</span>
        ${t.id === 'pesanan' && perlu ? `<span class="tabbar__badge">${perlu > 99 ? '99+' : perlu}</span>` : ''}
      </button>`).join('');
    Inti.qa('[data-tab]', tb).forEach((b) =>
      b.addEventListener('click', () => pindah(b.dataset.tab))
    );
    const sb = Inti.q('#sidebarNav');
    if (sb) {
      sb.innerHTML = TAB.map((t) => `
        <button class="sidebar__item ${state.tab === t.id ? 'on' : ''}" data-side-tab="${t.id}">
          ${Inti.ikon(t.ic, '', 18)}<span>${t.label}</span>
          ${t.id === 'pesanan' && perlu ? `<span class="sidebar__badge">${perlu > 99 ? '99+' : perlu}</span>` : ''}
        </button>`).join('');
      Inti.qa('[data-side-tab]', sb).forEach((b) =>
        b.addEventListener('click', () => pindah(b.dataset.sideTab))
      );
    }
  };

  const pindah = (tab) => {
    state.tab = TAB.some((t) => t.id === tab) ? tab : 'dasbor';
    if (state.tab === 'catat' && !state.draf) { muatDraf(state.tgl); state.draf._tgl = state.tgl; }
    render();
  };

  const render = () => {
    const t = TAB.find((x) => x.id === state.tab) || TAB[0];
    Inti.q('#judul').textContent = t.judul;
    Inti.q('#sub').textContent = t.sub;
    document.title = t.judul + ' — Warung Go';
    const view = Inti.q('#view');
    view.innerHTML = '';
    try {
      if (t.id === 'dasbor') renderDasbor(view);
      else if (t.id === 'catat') renderCatat(view);
      else if (t.id === 'pesanan') renderPesanan(view);
      else if (t.id === 'menu') renderMenu(view);
      else if (t.id === 'riwayat') renderRiwayat(view);
      else if (t.id === 'kirim') renderKirim(view);
      else if (t.id === 'sinkron') renderSinkron(view);
      else renderWarung(view);
    } catch (e) {
      console.error(e);
      view.innerHTML = `<div class="card"><div class="card__body">${Inti.kosong({
        ikon: 'alert', judul: 'Terjadi kesalahan', pesan: e.message,
        aksi: '<button class="btn btn--pri" onclick="location.reload()">Muat ulang</button>',
      })}</div></div>`;
    }
    gambarPemilihOutlet();
    bangunTabbar();
    window.scrollTo(0, 0);
  };

  const bantuan = () => {
    if (typeof Tutorial !== 'undefined') Tutorial.bantuan('pemilik');
  };

  // Dipanggil hanya setelah pengguna berhasil masuk.
  const jalan = () => {
    window.addEventListener('wgd-penyimpanan-gagal', () => {
      Inti.toast('Penyimpanan perangkat penuh. Cadangkan data lalu hapus foto lama.', 'err');
    });
    S.load();
    Inti.q('#btnBantuan').innerHTML = Inti.ikon('info', '', 16);
    Inti.q('#btnBantuan').addEventListener('click', bantuan);
    const tombolAkun = Inti.q('#btnAkun');
    tombolAkun.innerHTML = Inti.ikon('users', '', 16);
    tombolAkun.addEventListener('click', () => Masuk.panelAkun('pemilik'));
    const sidebarAkun = Inti.q('#sidebarAkun');
    if (sidebarAkun) sidebarAkun.addEventListener('click', () => Masuk.panelAkun('pemilik'));
    const pemilihOutlet = Inti.q('#outletAktif');
    if (pemilihOutlet) pemilihOutlet.addEventListener('change', () => pindahOutlet(pemilihOutlet.value));
    muatDraf(state.tgl);
    state.draf._tgl = state.tgl;
    // Kunjungan pertama: arahkan ke pengisian data warung.
    if (!warung()) state.tab = 'warung';
    Inti.cariCepat(TAB, pindah);
    render();

    // Tutorial pertama kali hanya di aplikasi (APK/PWA), bukan di peramban web.
    document.addEventListener('wgd-tutorial-pindah', (e) => {
      if (e.detail && e.detail.peran === 'pemilik' && e.detail.tab) pindah(e.detail.tab);
    });
    if (typeof Tutorial !== 'undefined' && Tutorial.modeAplikasi()) {
      setTimeout(() => Tutorial.mulai({ peran: 'pemilik' }), 650);
    }

    // Kirim otomatis ke server sinkron (bila pengelola memberi alamat).
    Sinkron.aturPeran('pemilik');
    autoKirim = Sinkron.pasangAutoKirim(laporanSinkron);

    // Pesanan masuk + notifikasi pembayaran. Saat pesanan baru tiba,
    // tabbar digambar ulang supaya lencananya ikut muncul.
    if (typeof PesananPemilik !== 'undefined') {
      PesananPemilik.mulai(() => {
        bangunTabbar();
        if (state.tab === 'pesanan') render();
      });
    }
  };

  // Aplikasi hanya terbuka setelah masuk. Catatan warung ini milik satu orang;
  // tanpa gerbang, siapa pun yang memegang HP ini bisa membukanya.
  const mulai = () => {
    Masuk.pasang({ peran: 'pemilik', setelahMasuk: jalan });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai);
  else mulai();
})();
