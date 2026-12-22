/* ══════════════════════════════════════════════════════════
   pesanan.js — pesanan dari pelanggan ke pemilik warung.

   Dipakai dua sisi:
     • Halaman menu (pelanggan)  → buat pesanan, tandai "sudah bayar".
     • Aplikasi Pemilik          → tarik pesanan baru, tandai lunas.

   Jalur server (sinkron/server.mjs):
     POST /api/pesanan          buat pesanan      (terbuka, pelanggan tak punya kunci)
     GET  /api/pesanan?w=<id>   daftar pesanan    (butuh kunci)
     POST /api/pesanan-ubah     ubah status       (butuh kunci)

   Bila alamat server belum diisi, pesanan tetap dicatat di HP pelanggan
   dan ditampilkan sebagai "menunggu dikirim" — tidak ada yang hilang,
   hanya belum sampai ke pemilik sampai server dinyalakan.
   ══════════════════════════════════════════════════════════ */
const Pesanan = (() => {
  'use strict';

  const KUNCI_ANTREAN = 'wgd-antrean-pesanan-v1';
  const KUNCI_SAYA = 'wgd-pesanan-saya-v1';
  const MENIT_BATAS = 30;

  const uid = () => 'ps-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);

  // Token acak adalah satu-satunya kunci untuk membaca status pesanan.
  // Id pesanan dibuat dari waktu sehingga mudah ditebak; token inilah yang
  // membedakan pemilik pesanan dari orang lain.
  const tokenAcak = () => {
    const b = new Uint8Array(18);
    try { crypto.getRandomValues(b); }
    catch (e) { for (let i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256); }
    let s = '';
    for (const x of b) s += String.fromCharCode(x);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  const bacaSaya = () => {
    try {
      const a = JSON.parse(localStorage.getItem(KUNCI_SAYA) || '{}');
      return a && typeof a === 'object' && !Array.isArray(a) ? a : {};
    } catch (e) {
      return {};
    }
  };

  const catatSaya = (p, tambahan = {}) => {
    if (!p || !p.warungId) return;
    const semua = bacaSaya();
    const daftar = Array.isArray(semua[p.warungId]) ? semua[p.warungId] : [];
    const entri = {
      id: p.id,
      token: p.token,
      total: Number(p.total) || 0,
      dibuat: p.dibuat,
      layanan: p.layanan,
      status: p.status || 'menunggu',
      terkirim: true,
      ...tambahan,
    };
    const tanpa = daftar.filter((x) => x.id !== entri.id);
    semua[p.warungId] = [entri, ...tanpa].slice(0, 10);
    try { localStorage.setItem(KUNCI_SAYA, JSON.stringify(semua)); } catch (e) { /* abaikan */ }
  };

  const daftarSaya = (warungId) => {
    const a = bacaSaya()[String(warungId || '')];
    return Array.isArray(a) ? a : [];
  };

  const perbaruiSaya = (warungId, id, tambahan = {}) => {
    const semua = bacaSaya();
    const daftar = Array.isArray(semua[String(warungId || '')]) ? semua[String(warungId || '')] : [];
    semua[String(warungId || '')] = daftar.map((x) => (x.id === id ? { ...x, ...tambahan } : x));
    try { localStorage.setItem(KUNCI_SAYA, JSON.stringify(semua)); } catch (e) { /* abaikan */ }
  };

  const bacaAntrean = () => {
    try {
      const a = JSON.parse(localStorage.getItem(KUNCI_ANTREAN) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) {
      return [];
    }
  };

  const tulisAntrean = (a) => {
    try { localStorage.setItem(KUNCI_ANTREAN, JSON.stringify(a.slice(-50))); } catch (e) { /* abaikan */ }
  };

  // Alamat server bisa datang dari tiga tempat, berurutan: meta halaman
  // (paling diutamakan, agar bisa dikunci saat dipasang), penyimpanan
  // halaman menu, lalu setelan Sinkron milik aplikasi Pemilik/Pengelola.
  const alamatServer = () => {
    const meta = document.querySelector('meta[name="wgd-menu-server"]');
    const dariMeta = meta && meta.content ? meta.content.trim() : '';
    const dariSetelan = (typeof localStorage !== 'undefined' && localStorage.getItem('wgd-menu-server')) || '';
    if (dariMeta || dariSetelan) return (dariMeta || dariSetelan).replace(/\/+$/, '');
    try {
      if (typeof Sinkron !== 'undefined' && Sinkron.aktif()) {
        return String(Sinkron.setelan().alamat || '').replace(/\/+$/, '');
      }
    } catch (e) { /* abaikan */ }
    return '';
  };

  // ID tenant (bila dipakai) ikut menentukan jalur API. Sumbernya sama
  // dengan alamat server: meta halaman, berkas menu, lalu setelan Sinkron.
  const tenant = () => {
    const meta = document.querySelector('meta[name="wgd-menu-tenant"]');
    const dariMeta = meta && meta.content ? meta.content.trim() : '';
    const dariMenu = (typeof localStorage !== 'undefined' && localStorage.getItem('wgd-menu-tenant')) || '';
    if (dariMeta || dariMenu) return String(dariMeta || dariMenu).trim();
    try {
      if (typeof Sinkron !== 'undefined') return String(Sinkron.setelan().tenant || '').trim();
    } catch (e) { /* abaikan */ }
    return '';
  };

  const panggil = async (jalur, opsi = {}) => {
    const alamat = alamatServer();
    if (!alamat) throw new Error('Server belum diatur.');
    const t = tenant();
    const akhiran = t ? jalur.replace(/^\/api/, '') : jalur;
    const prefiks = t ? '/api/v1/tenant/' + encodeURIComponent(t) : '';
    const res = await fetch(alamat + prefiks + akhiran, opsi);
    let isi = null;
    try { isi = await res.json(); } catch (e) { /* biarkan null */ }
    if (!res.ok) throw new Error((isi && isi.pesan) || 'Server menolak (' + res.status + ').');
    return isi;
  };

  /* ── Bentuk pesanan ───────────────────────────────────── */
  const buat = ({ warungId, item, nama, meja, layanan, catatan, klaimBayar }) => {
    const dibuat = new Date();
    return {
      wgd: 3,
      jenis: 'pesanan',
      id: uid(),
      token: tokenAcak(),
      warungId: String(warungId || ''),
      dibuat: dibuat.toISOString(),
      batas: new Date(dibuat.getTime() + MENIT_BATAS * 60000).toISOString(),
      nama: String(nama || '').slice(0, 40),
      meja: String(meja || '').slice(0, 20),
      layanan: ['makan', 'bungkus', 'antar'].includes(layanan) ? layanan : 'makan',
      catatan: String(catatan || '').slice(0, 200),
      item: (item || []).map((i) => ({
        nama: String(i.nama || '').slice(0, 80),
        harga: Number(i.harga) || 0,
        jumlah: Math.max(1, Number(i.jumlah) || 1),
      })),
      total: (item || []).reduce((s, i) => s + (Number(i.harga) || 0) * Math.max(1, Number(i.jumlah) || 1), 0),
      // Pelanggan menekan satu tombol: pesan sekaligus menyatakan sudah bayar.
      // Statusnya harus 'dibayar-klaim' sejak awal supaya pemilik mendengar
      // notifikasi pembayaran (kicauan burung + jumlahnya), bukan notifikasi
      // pesanan biasa.
      status: klaimBayar ? 'dibayar-klaim' : 'menunggu',
      diklaim: klaimBayar ? dibuat.toISOString() : null,
      dibayar: null,
    };
  };

  /* ── Sisa waktu sebelum batas 30 menit ────────────────── */
  const sisaMenit = (p) => {
    const batas = new Date(p.batas || new Date(new Date(p.dibuat).getTime() + MENIT_BATAS * 60000));
    return Math.floor((batas.getTime() - Date.now()) / 60000);
  };

  const lewatBatas = (p) => p.status === 'menunggu' && sisaMenit(p) < 0;

  const labelSisa = (p) => {
    if (p.status === 'dibayar') return 'Sudah dibayar';
    if (p.status === 'batal') return 'Dibatalkan';
    const m = sisaMenit(p);
    if (m < 0) return 'Belum bayar · lewat ' + Math.abs(m) + ' menit';
    if (m === 0) return 'Belum bayar · kurang dari 1 menit';
    return 'Belum bayar · sisa ' + m + ' menit';
  };

  /* ── Kirim pesanan (pelanggan) ────────────────────────── */
  const kirim = async (p) => {
    try {
      const isi = await panggil('/api/pesanan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(p),
      });
      const hasil = {
        ok: true, terkirim: true,
        id: (isi && isi.id) || p.id,
        token: (isi && isi.token) || p.token,
        total: isi && Number(isi.total) > 0 ? Number(isi.total) : null,
        hargaSumber: (isi && isi.hargaSumber) || null,
      };
      catatSaya(p, { ...hasil, status: p.status });
      return hasil;
    } catch (e) {
      const a = bacaAntrean();
      a.push(p);
      tulisAntrean(a);
      catatSaya(p, { terkirim: false, status: p.status });
      return { ok: true, terkirim: false, pesan: e.message, id: p.id, token: p.token };
    }
  };

  /* ── Kirim ulang antrean yang tertinggal ──────────────── */
  const kirimAntrean = async () => {
    const a = bacaAntrean();
    if (!a.length) return { terkirim: 0 };
    const sisa = [];
    let terkirim = 0;
    for (const p of a) {
      try {
        await panggil('/api/pesanan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(p),
        });
        terkirim++;
      } catch (e) {
        sisa.push(p);
      }
    }
    tulisAntrean(sisa);
    return { terkirim };
  };

  /* ── Pelanggan menandai "saya sudah bayar" ────────────── */
  const tandaiDibayarPelanggan = async (p) => {
    const kabar = { ...p, status: 'dibayar-klaim', diklaim: new Date().toISOString() };
    try {
      await panggil('/api/pesanan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(kabar),
      });
      return { ok: true, terkirim: true };
    } catch (e) {
      const a = bacaAntrean();
      a.push(kabar);
      tulisAntrean(a);
      return { ok: true, terkirim: false, pesan: e.message };
    }
  };

  /* ── Pelanggan: baca status dari server ───────────────── */
  const statusDi = async ({ server, tenant: t, id, token }) => {
    const alamat = String(server || '').replace(/\/+$/, '');
    if (!alamat) throw new Error('Server belum diatur.');
    const jalur = (t ? '/api/v1/tenant/' + encodeURIComponent(t) : '/api') +
      '/pesanan/status?id=' + encodeURIComponent(id);
    // Token dikirim lewat header, bukan query, agar tidak tercatat di log
    // akses server/proxy.
    const res = await fetch(alamat + jalur, { cache: 'no-store', headers: { 'x-pesanan-token': token } });
    let isi = null;
    try { isi = await res.json(); } catch (e) { /* biarkan null */ }
    if (!res.ok) throw new Error((isi && isi.pesan) || 'Pesanan tidak ditemukan (' + res.status + ').');
    return (isi && isi.pesanan) || null;
  };

  const status = async (id, token) => statusDi({ server: alamatServer(), tenant: tenant(), id, token });

  // Tautan status menaruh id & token di bagian hash, bukan query: hash tidak
  // ikut terkirim ke server saat halaman dibuka, jadi token tidak masuk log.
  const tautanStatus = (p, opsi = {}) => {
    const server = alamatServer();
    if (!server || !p || !p.id || !p.token) return '';
    const u = new URL('status.html', location.href);
    if (p.warungId) u.searchParams.set('w', p.warungId);
    const h = new URLSearchParams({ id: p.id, token: p.token, server });
    const t = tenant();
    if (t) h.set('tenant', t);
    if (opsi.warungNama) h.set('wn', opsi.warungNama);
    u.hash = h.toString();
    return u.toString();
  };

  /* ── Pemilik: tarik pesanan ───────────────────────────── */
  const tarik = async (warungId, kunci) => {
    const kepala = kunci ? { 'x-kunci-sinkron': kunci } : {};
    const isi = await panggil('/api/pesanan?w=' + encodeURIComponent(warungId), { headers: kepala });
    return (isi && isi.pesanan) || [];
  };

  /* ── Pemilik: ubah status ─────────────────────────────── */
  const ubahStatus = async (id, warungId, status, kunci) => {
    const kepala = { 'Content-Type': 'application/json' };
    if (kunci) kepala['x-kunci-sinkron'] = kunci;
    return panggil('/api/pesanan-ubah', {
      method: 'POST',
      headers: kepala,
      body: JSON.stringify({ id, warungId, status, waktu: new Date().toISOString() }),
    });
  };

  return {
    MENIT_BATAS,
    buat, kirim, kirimAntrean, tandaiDibayarPelanggan,
    status, statusDi, tautanStatus, daftarSaya, perbaruiSaya,
    tarik, ubahStatus,
    sisaMenit, lewatBatas, labelSisa,
    antrean: bacaAntrean,
    alamatServer, tenant,
  };
})();

if (typeof window !== 'undefined') window.Pesanan = Pesanan;
