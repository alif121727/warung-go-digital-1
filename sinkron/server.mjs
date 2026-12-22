/* server.mjs — server sinkron Warung Go Digital (Cara 1).
 *
 * Server kecil tanpa dependensi apa pun. Tugasnya hanya satu: menerima
 * laporan dari aplikasi Pemilik, lalu menyimpannya agar Panel Pengelola
 * bisa menariknya. Pemilik tidak pernah bisa membaca isi server ini.
 *
 * Jalankan di komputer/HP Anda:
 *     node sinkron/server.mjs
 * Lalu isi alamat server pada tab "Sinkron" di kedua aplikasi.
 *
 * Setelan lewat variabel lingkungan (semua opsional):
 *     PORT=8787                 port yang dipakai
 *     KUNCI_TULIS=rahasia-1     kunci untuk PEMILIK (hanya boleh mengirim)
 *     KUNCI_BACA=rahasia-2      kunci untuk PENGELOLA (boleh membaca)
 *     KUNCI=rahasia             kunci tunggal; dipakai untuk keduanya
 *     ASAL=*                    asal yang diizinkan (CORS)
 *     KUNCI_ADMIN=rahasia-3     kunci untuk membuat/mendaftar tenant (multi-tenant)
 *
 * Kunci tulis dan kunci baca sengaja dipisah: pemilik hanya memegang
 * kunci tulis, sehingga ia tidak punya cara membaca data mitra lain.
 *
 * Data disimpan di sinkron/data/laporan.json. Cadangkan berkas itu.
 */

import { createServer } from 'node:http';
import { timingSafeEqual, randomBytes, scryptSync } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = path.dirname(fileURLToPath(import.meta.url));
const BERKAS = process.env.DATA || path.join(AKAR, 'data', 'laporan.json');

const PORT = Number(process.env.PORT || 8787);
const KUNCI = String(process.env.KUNCI || '');
const KUNCI_TULIS = String(process.env.KUNCI_TULIS || KUNCI);
const KUNCI_BACA = String(process.env.KUNCI_BACA || KUNCI);
const ASAL = String(process.env.ASAL || '*');
const KUNCI_ADMIN = String(process.env.KUNCI_ADMIN || '');
// Hanya percayai X-Forwarded-For bila server memang di belakang reverse proxy.
const PERCAYA_PROXY = process.env.TRUST_PROXY === '1';
const BATAS = 5000; // batas jumlah laporan tersimpan
const BATAS_PESANAN = 400; // batas pesanan tersimpan (yang lama dibuang)

let data = []; // [{ diterima, warung, catatan }]
let pesanan = []; // [{ id, warungId, dibuat, batas, item, total, status, ... }]

const BERKAS_PESANAN = BERKAS.replace(/\.json$/, '') + '-pesanan.json';
const DIR_DATA = path.dirname(BERKAS);
const BERKAS_TENANT = path.join(DIR_DATA, 'tenant.json');
let tenants = []; // [{ id, nama, kunciTulisHash, kunciBacaHash, dibuat }]

const muat = async () => {
  try {
    if (!existsSync(BERKAS)) return;
    const isi = JSON.parse(await readFile(BERKAS, 'utf8'));
    if (Array.isArray(isi)) data = isi;
  } catch (e) {
    console.warn('Berkas data tidak terbaca, mulai kosong:', e.message);
  }
};

const muatPesanan = async () => {
  try {
    if (!existsSync(BERKAS_PESANAN)) return;
    const isi = JSON.parse(await readFile(BERKAS_PESANAN, 'utf8'));
    if (Array.isArray(isi)) pesanan = isi;
  } catch (e) {
    console.warn('Berkas pesanan tidak terbaca, mulai kosong:', e.message);
  }
};

// Tulis lewat berkas sementara agar tidak rusak bila proses berhenti di tengah.
const simpan = async () => {
  await mkdir(path.dirname(BERKAS), { recursive: true });
  const sementara = BERKAS + '.tmp';
  await writeFile(sementara, JSON.stringify(data), 'utf8');
  await rename(sementara, BERKAS);
};

const simpanPesanan = async () => {
  await mkdir(path.dirname(BERKAS_PESANAN), { recursive: true });
  const sementara = BERKAS_PESANAN + '.tmp';
  await writeFile(sementara, JSON.stringify(pesanan), 'utf8');
  await rename(sementara, BERKAS_PESANAN);
};

const muatTenant = async () => {
  try {
    if (!existsSync(BERKAS_TENANT)) return;
    const isi = JSON.parse(await readFile(BERKAS_TENANT, 'utf8'));
    if (Array.isArray(isi)) tenants = isi;
    // Registry lama menyimpan kunci apa adanya. Migrasikan ke hash saat
    // dimuat, lalu simpan; kunci asli tidak lagi ada di berkas.
    let berubah = false;
    for (const t of tenants) {
      if (t.kunciTulis) { t.kunciTulisHash = hashKunci(t.kunciTulis); delete t.kunciTulis; berubah = true; }
      if (t.kunciBaca) { t.kunciBacaHash = hashKunci(t.kunciBaca); delete t.kunciBaca; berubah = true; }
    }
    if (berubah) await simpanTenant();
  } catch (e) {
    console.warn('Berkas tenant tidak terbaca, mulai kosong:', e.message);
  }
};

const simpanTenant = async () => {
  await mkdir(DIR_DATA, { recursive: true });
  const sementara = BERKAS_TENANT + '.tmp';
  await writeFile(sementara, JSON.stringify(tenants), 'utf8');
  await rename(sementara, BERKAS_TENANT);
};

const berkasTenant = (id) => path.join(DIR_DATA, 'tenant-' + id + '.json');

const muatDataTenant = async (id) => {
  try {
    if (!existsSync(berkasTenant(id))) return [];
    const isi = JSON.parse(await readFile(berkasTenant(id), 'utf8'));
    return Array.isArray(isi) ? isi : [];
  } catch { return []; }
};

const simpanDataTenant = async (id, isi) => {
  await mkdir(DIR_DATA, { recursive: true });
  const berkas = berkasTenant(id);
  const sementara = berkas + '.tmp';
  await writeFile(sementara, JSON.stringify(isi), 'utf8');
  await rename(sementara, berkas);
};

const cariTenant = (id) => tenants.find((t) => t.id === id) || null;

const berkasMenuTenant = (id) => path.join(DIR_DATA, 'tenant-' + id + '-menu.json');
const muatMenuTenant = async (id) => {
  try {
    if (!existsSync(berkasMenuTenant(id))) return {};
    const isi = JSON.parse(await readFile(berkasMenuTenant(id), 'utf8'));
    if (isi && isi.menu && typeof isi.menu === 'object' && !Array.isArray(isi.menu)) return isi.menu;
    // Bentuk lama: satu menu per tenant. Migrasikan ke peta per warung.id.
    if (isi && isi.warung && isi.warung.id) return { [isi.warung.id]: isi };
    return {};
  } catch { return {}; }
};
const simpanMenuTenant = async (id, peta) => {
  await mkdir(DIR_DATA, { recursive: true });
  const berkas = berkasMenuTenant(id);
  const sementara = berkas + '.tmp';
  await writeFile(sementara, JSON.stringify({ menu: peta }), 'utf8');
  await rename(sementara, berkas);
};

const berkasPesananTenant = (id) => path.join(DIR_DATA, 'tenant-' + id + '-pesanan.json');
const muatPesananTenant = async (id) => {
  try {
    if (!existsSync(berkasPesananTenant(id))) return [];
    const isi = JSON.parse(await readFile(berkasPesananTenant(id), 'utf8'));
    return Array.isArray(isi) ? isi : [];
  } catch { return []; }
};
const simpanPesananTenant = async (id, isi) => {
  await mkdir(DIR_DATA, { recursive: true });
  const berkas = berkasPesananTenant(id);
  const sementara = berkas + '.tmp';
  await writeFile(sementara, JSON.stringify(isi), 'utf8');
  await rename(sementara, berkas);
};

// Kunci tenant disimpan sebagai hash scrypt, bukan teks biasa. Kunci asli
// hanya dikembalikan sekali saat tenant dibuat.
const hashKunci = (kunci) => {
  const garam = randomBytes(16);
  const hash = scryptSync(String(kunci), garam, 32);
  return `scrypt$16384$8$1$${garam.toString('base64url')}$${hash.toString('base64url')}`;
};

const cocokHash = (dikirim, tersimpan) => {
  const bagian = String(tersimpan || '').split('$');
  if (bagian.length !== 6 || bagian[0] !== 'scrypt') return false;
  const [, n, r, p, garamB64, hashB64] = bagian;
  try {
    const garam = Buffer.from(garamB64, 'base64url');
    const hash = Buffer.from(hashB64, 'base64url');
    const uji = scryptSync(String(dikirim || ''), garam, hash.length, {
      N: Number(n), r: Number(r), p: Number(p),
    });
    return uji.length === hash.length && timingSafeEqual(uji, hash);
  } catch { return false; }
};

const cocokKunciTenant = (dikirim, t, jenis) => {
  const hash = jenis === 'tulis' ? t.kunciTulisHash : t.kunciBacaHash;
  if (hash) return cocokHash(dikirim, hash);
  // Kompatibilitas registry lama yang masih menyimpan kunci apa adanya.
  const lama = jenis === 'tulis' ? t.kunciTulis : t.kunciBaca;
  return lama ? kunciCocok(dikirim, lama) : false;
};


// Tujuan pembayaran warung. Hanya data ini yang boleh keluar ke pelanggan.
const bersihkanBayar = (b) => {
  if (!b || typeof b !== 'object') return null;
  const bersih = {
    bank: String(b.bank || '').slice(0, 40),
    nomor: String(b.nomor || '').slice(0, 40),
    atasNama: String(b.atasNama || '').slice(0, 60),
    tautan: /^https?:\/\//i.test(String(b.tautan || '')) ? String(b.tautan).slice(0, 300) : '',
    qris: typeof b.qris === 'string' && b.qris.startsWith('data:image/') ? b.qris.slice(0, 400_000) : '',
  };
  return (bersih.nomor || bersih.qris || bersih.tautan) ? bersih : null;
};

const bersihkanLayanan = (l) => {
  const sah = ['makan', 'bungkus', 'antar'];
  const isi = Array.isArray(l) ? [...new Set(l.filter((x) => sah.includes(x)))] : [];
  return isi.length ? isi : ['makan', 'bungkus'];
};

const rapikanWarung = (w) => ({
  id: String(w.id),
  nama: String(w.nama || 'Warung tanpa nama').slice(0, 60),
  pemilik: String(w.pemilik || '').slice(0, 60),
  wa: String(w.wa || '').replace(/[^0-9]/g, '').slice(0, 18),
  alamat: String(w.alamat || '').slice(0, 120),
  jenis: String(w.jenis || '').slice(0, 40),
  lat: w.lat ?? null,
  lng: w.lng ?? null,
  placeId: w.placeId ? String(w.placeId).slice(0, 80) : null,
  rating: Number.isFinite(+w.rating) ? +w.rating : null,
  ulasan: Number.isFinite(+w.ulasan) ? +w.ulasan : null,
  indukId: w.indukId ? String(w.indukId).slice(0, 40) : null,
  outletId: w.outletId ? String(w.outletId).slice(0, 40) : null,
  layanan: bersihkanLayanan(w.layanan),
  bayar: bersihkanBayar(w.bayar),
  menu: Array.isArray(w.menu)
    ? w.menu.slice(0, 200).map((m) => ({
        nama: String(m && m.nama || '').slice(0, 80),
        harga: Number(m && m.harga) || 0,
        kategori: String(m && m.kategori || 'Menu').slice(0, 40),
        ket: String(m && m.ket || '').slice(0, 120),
      })).filter((m) => m.nama)
    : [],
});

// Data etalase yang boleh dilihat pelanggan. Dipakai jalur lama dan tenant.
const rapikanMenuPublik = (isi) => ({
  id: String(isi.warung.id).slice(0, 40),
  nama: String(isi.warung.nama || 'Warung tanpa nama').slice(0, 60),
  pemilik: String(isi.warung.pemilik || '').slice(0, 60),
  wa: String(isi.warung.wa || '').replace(/[^0-9]/g, '').slice(0, 18),
  alamat: String(isi.warung.alamat || '').slice(0, 120),
  jenis: String(isi.warung.kategori || isi.warung.jenis || '').slice(0, 40),
  placeId: isi.warung.placeId ? String(isi.warung.placeId).slice(0, 80) : null,
  rating: Number.isFinite(+isi.warung.rating) ? +isi.warung.rating : null,
  ulasan: Number.isFinite(+isi.warung.ulasan) ? +isi.warung.ulasan : null,
  indukId: isi.warung.indukId ? String(isi.warung.indukId).slice(0, 40) : null,
  outletId: isi.warung.outletId ? String(isi.warung.outletId).slice(0, 40) : null,
  layanan: bersihkanLayanan(isi.warung.layanan),
  bayar: bersihkanBayar(isi.warung.bayar),
  menu: Array.isArray(isi.menu)
    ? isi.menu.slice(0, 200).map((m) => ({
        nama: String(m && m.nama || '').slice(0, 80),
        harga: Number(m && m.harga) || 0,
        kategori: String(m && m.kategori || 'Menu').slice(0, 40),
        ket: String(m && m.ket || '').slice(0, 120),
        foto: m && typeof m.foto === 'string' && m.foto.startsWith('data:image/')
          ? m.foto.slice(0, 400_000) : null,
      })).filter((m) => m.nama)
    : [],
});

const menuPelanggan = (d) => {
  const terjual = new Map();
  for (const c of d.catatan || []) {
    for (const it of (c && c.item) || []) {
      const nama = String((it && it.nama) || '').trim().toLowerCase();
      if (!nama) continue;
      terjual.set(nama, (terjual.get(nama) || 0) + (Number(it.jumlah) || 0));
    }
  }
  return {
    wgd: 2, jenis: 'menu-publik', dibuat: d.diterima || new Date().toISOString(),
    warung: {
      id: d.warung.id, nama: d.warung.nama, pemilik: d.warung.pemilik,
      wa: d.warung.wa, alamat: d.warung.alamat, kategori: d.warung.jenis,
      placeId: d.warung.placeId || null, rating: d.warung.rating ?? null,
      ulasan: d.warung.ulasan ?? null,
      indukId: d.warung.indukId || null, outletId: d.warung.outletId || null,
      layanan: bersihkanLayanan(d.warung.layanan),
      bayar: d.warung.bayar || null,
    },
    menu: Array.isArray(d.warung.menu)
      ? d.warung.menu.map((m) => ({
          nama: m.nama, harga: m.harga, kategori: m.kategori, ket: m.ket || '',
          foto: m.foto || null,
          laris: terjual.get(String(m.nama || '').trim().toLowerCase()) || 0,
        }))
      : [],
  };
};

// Harga pesanan TIDAK boleh dipercaya dari peramban. Bila daftar menu warung
// tersedia, harga diambil dari menu dan nama yang tidak ada ditolak. Hanya
// server lama tanpa menu sama sekali yang memakai harga kiriman klien, dan
// fakta itu ditandai `hargaSumber` agar pemilik bisa memeriksa manual.
const petaHargaMenu = (menu) => {
  const peta = new Map();
  for (const m of Array.isArray(menu) ? menu : []) {
    const kunci = String((m && m.nama) || '').trim().toLowerCase();
    if (kunci) peta.set(kunci, Number(m.harga) || 0);
  }
  return peta;
};

const tokenBersih = (t) => (/^[A-Za-z0-9_-]{8,64}$/.test(String(t || '')) ? String(t) : '');
const tokenBaru = () => randomBytes(18).toString('base64url');
const tokenCocok = (dikirim, benar) => {
  if (!benar) return false;
  const a = Buffer.from(String(dikirim || ''));
  const b = Buffer.from(String(benar));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
};

// Status publik sengaja hanya memuat hal yang dibutuhkan pelanggan untuk
// mengenali pesanannya. Nama/meja/catatan tidak ikut karena tautan status
// bisa saja terbuka di layar bersama.
const statusPublik = (p) => ({
  id: p.id,
  warungId: p.warungId,
  status: p.status,
  total: p.total,
  dibuat: p.dibuat,
  batas: p.batas,
  layanan: p.layanan,
  item: (p.item || []).map((i) => ({ nama: i.nama, harga: i.harga, jumlah: i.jumlah })),
  diubah: p.diubah || null,
});

const buatPesanan = (isi, menu) => {
  if (!isi || isi.jenis !== 'pesanan' || !isi.warungId || !Array.isArray(isi.item) || !isi.item.length) {
    throw new Error('Ini bukan pesanan yang sah.');
  }
  const peta = petaHargaMenu(menu);
  const pakaiMenu = peta.size > 0;
  const item = isi.item.slice(0, 60).map((i) => {
    const nama = String((i && i.nama) || '').slice(0, 80);
    const jumlah = Math.max(1, Math.min(999, Number(i && i.jumlah) || 1));
    let harga = Number(i && i.harga) || 0;
    if (pakaiMenu && nama) {
      const kunci = nama.trim().toLowerCase();
      if (!peta.has(kunci)) throw new Error(`Menu "${nama}" tidak ada di daftar warung.`);
      harga = peta.get(kunci);
    }
    return { nama, harga, jumlah };
  }).filter((i) => i.nama);
  if (!item.length) throw new Error('Pesanan tanpa item.');
  const total = item.reduce((s, i) => s + i.harga * i.jumlah, 0);
  const idPesanan = String(isi.id || '').slice(0, 60) || 'ps-' + Date.now().toString(36);
  const dibuat = isi.dibuat && !Number.isNaN(Date.parse(isi.dibuat)) ? isi.dibuat : new Date().toISOString();
  return {
    id: idPesanan,
    token: tokenBersih(isi.token) || tokenBaru(),
    warungId: String(isi.warungId).slice(0, 40),
    dibuat,
    batas: new Date(Date.parse(dibuat) + 30 * 60000).toISOString(),
    nama: String(isi.nama || '').slice(0, 40),
    meja: String(isi.meja || '').slice(0, 20),
    layanan: ['makan', 'bungkus', 'antar'].includes(isi.layanan) ? isi.layanan : 'makan',
    catatan: String(isi.catatan || '').slice(0, 200),
    item,
    total,
    hargaSumber: pakaiMenu ? 'menu' : 'klien',
    status: ['menunggu', 'dibayar-klaim'].includes(isi.status) ? isi.status : 'menunggu',
    diklaim: isi.diklaim ? String(isi.diklaim).slice(0, 40) : null,
    diterima: new Date().toISOString(),
  };
};

const terapkanPesanan = (daftar, catat) => {
  const lama = daftar.findIndex((p) => p.id === catat.id);
  if (lama >= 0) {
    // Id pesanan dipakai untuk menimpa pesanan yang sama saat pelanggan
    // menekan "sudah bayar". Tanpa pemeriksaan token, siapa pun yang bisa
    // menebak id bisa menimpa pesanan orang lain.
    if (daftar[lama].token && !tokenCocok(catat.token, daftar[lama].token)) {
      throw new Error('Pesanan ini bukan milik perangkat Anda.');
    }
    const akhir = ['lunas', 'batal'].includes(daftar[lama].status);
    daftar[lama] = { ...daftar[lama], ...catat, status: akhir ? daftar[lama].status : catat.status };
  } else {
    daftar.push(catat);
  }
  if (daftar.length > BATAS_PESANAN) daftar.splice(0, daftar.length - BATAS_PESANAN);
};

// Perbandingan kunci dengan waktu tetap: perbandingan string biasa berhenti
// di huruf pertama yang beda, sehingga panjang kecocokan bisa ditebak.
const kunciCocok = (dikirim, benar) => {
  if (!benar) return true; // kunci tidak dipasang: server terbuka (mode lokal)
  const a = Buffer.from(String(dikirim || ''));
  const b = Buffer.from(String(benar));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
};

// Pembatas laju sederhana per alamat IP. Endpoint pesanan memang terbuka
// untuk pelanggan, jadi tanpa batas ini siapa pun bisa membanjiri berkas
// pesanan sampai 400 slot penuh dan menutupi pesanan asli.
const JEJAK = new Map();
const batasi = (ip, jalur, batas, jendelaMs) => {
  const sekarang = Date.now();
  const kunci = ip + '|' + jalur;
  let j = JEJAK.get(kunci);
  if (!j || sekarang > j.reset) { j = { n: 0, reset: sekarang + jendelaMs }; JEJAK.set(kunci, j); }
  j.n += 1;
  if (JEJAK.size > 5000) {
    for (const [k, v] of JEJAK) if (sekarang > v.reset) JEJAK.delete(k);
  }
  return j.n <= batas;
};
const ipDari = (req) => {
  if (PERCAYA_PROXY) {
    const x = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (x) return x;
  }
  return String(req.socket.remoteAddress || 'lokal');
};

const kirim = (res, kode, isi) => {
  res.writeHead(kode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': ASAL,
    'Access-Control-Allow-Headers': 'content-type, x-kunci-sinkron, x-kunci-admin, x-pesanan-token',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(JSON.stringify(isi));
};

const bacaBadan = (req) =>
  new Promise((selesai, gagal) => {
    let teks = '';
    req.on('data', (c) => {
      teks += c;
      if (teks.length > 2_000_000) { gagal(new Error('Badan permintaan terlalu besar')); req.destroy(); }
    });
    req.on('end', () => {
      try { selesai(teks ? JSON.parse(teks) : {}); }
      catch (e) { gagal(new Error('JSON tidak sah')); }
    });
    req.on('error', gagal);
  });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const jalur = url.pathname.replace(/\/+$/, '') || '/';

  if (req.method === 'OPTIONS') return kirim(res, 204, {});

  const kunciKirim = String(req.headers['x-kunci-sinkron'] || '');

  /* ── Multi-tenant (v1) ─────────────────────────────────
     Setiap tenant punya kunci tulis & baca sendiri dan berkas data sendiri.
     Kunci admin hanya untuk membuat tenant; tidak bisa membaca data tenant. */
  if (jalur === '/api/v1/tenant' && req.method === 'POST') {
    if (!KUNCI_ADMIN) return kirim(res, 503, { ok: false, pesan: 'KUNCI_ADMIN belum dipasang di server.' });
    if (!kunciCocok(String(req.headers['x-kunci-admin'] || ''), KUNCI_ADMIN)) {
      return kirim(res, 401, { ok: false, pesan: 'Kunci admin salah.' });
    }
    if (!batasi(ipDari(req), 'tenant-buat', 20, 60_000)) {
      return kirim(res, 429, { ok: false, pesan: 'Terlalu banyak permintaan. Coba lagi sebentar.' });
    }
    let isi;
    try { isi = await bacaBadan(req); } catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }
    const nama = String(isi.nama || '').trim().slice(0, 80);
    if (!nama) return kirim(res, 400, { ok: false, pesan: 'Nama tenant wajib diisi.' });
    const diminta = String(isi.id || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 40);
    if (diminta && tenants.some((x) => x.id === diminta)) {
      return kirim(res, 409, { ok: false, pesan: 'ID tenant sudah dipakai.' });
    }
    const kunciTulis = randomBytes(18).toString('base64url');
    const kunciBaca = randomBytes(18).toString('base64url');
    const t = {
      id: diminta || 'wt-' + randomBytes(6).toString('hex'),
      nama,
      kunciTulisHash: hashKunci(kunciTulis),
      kunciBacaHash: hashKunci(kunciBaca),
      dibuat: new Date().toISOString(),
    };
    tenants.push(t);
    await simpanTenant();
    return kirim(res, 201, { ok: true, id: t.id, nama: t.nama, kunciTulis, kunciBaca });
  }

  if (jalur === '/api/v1/tenant' && req.method === 'GET') {
    if (!KUNCI_ADMIN) return kirim(res, 503, { ok: false, pesan: 'KUNCI_ADMIN belum dipasang di server.' });
    if (!kunciCocok(String(req.headers['x-kunci-admin'] || ''), KUNCI_ADMIN)) {
      return kirim(res, 401, { ok: false, pesan: 'Kunci admin salah.' });
    }
    const daftar = await Promise.all(tenants.map(async (t) => ({
      id: t.id,
      nama: t.nama,
      dibuat: t.dibuat,
      jumlahLaporan: (await muatDataTenant(t.id)).length,
      jumlahPesanan: (await muatPesananTenant(t.id)).length,
    })));
    return kirim(res, 200, { ok: true, tenant: daftar });
  }

  // Hapus tenant (khusus admin). Kunci tenant langsung tidak berlaku dan
  // seluruh berkas tenant dibuang; ini operasi permanen, bukan arsip.
  const hapus = jalur.match(/^\/api\/v1\/tenant\/([^/]+)$/);
  if (hapus && req.method === 'DELETE') {
    if (!KUNCI_ADMIN) return kirim(res, 503, { ok: false, pesan: 'KUNCI_ADMIN belum dipasang di server.' });
    if (!kunciCocok(String(req.headers['x-kunci-admin'] || ''), KUNCI_ADMIN)) {
      return kirim(res, 401, { ok: false, pesan: 'Kunci admin salah.' });
    }
    const id = decodeURIComponent(hapus[1]);
    const t = cariTenant(id);
    if (!t) return kirim(res, 404, { ok: false, pesan: 'Tenant tidak ditemukan.' });
    tenants = tenants.filter((x) => x.id !== id);
    await simpanTenant();
    for (const berkas of [berkasTenant(id), berkasMenuTenant(id), berkasPesananTenant(id)]) {
      try { if (existsSync(berkas)) await unlink(berkas); } catch { /* biarkan; registry sudah dicabut */ }
    }
    return kirim(res, 200, { ok: true, id });
  }

  const mt = jalur.match(/^\/api\/v1\/tenant\/([^/]+)(?:\/(.+))?$/);
  if (mt) {
    const t = cariTenant(decodeURIComponent(mt[1]));
    if (!t) return kirim(res, 404, { ok: false, pesan: 'Tenant tidak ditemukan.' });
    const sub = mt[2] || '';
    const bolehBaca = cocokKunciTenant(kunciKirim, t, 'baca');
    const bolehTulis = cocokKunciTenant(kunciKirim, t, 'tulis');

    if (sub === 'status' && req.method === 'GET') {
      if (!bolehBaca && !bolehTulis) return kirim(res, 401, { ok: false, pesan: 'Kunci tenant salah.' });
      const isi = await muatDataTenant(t.id);
      return kirim(res, 200, { ok: true, id: t.id, nama: t.nama, jumlahLaporan: isi.length });
    }

    if (sub === 'laporan' && req.method === 'POST') {
      if (!bolehTulis) return kirim(res, 401, { ok: false, pesan: 'Kunci tulis tenant salah.' });
      if (!batasi(ipDari(req), 'tenant-laporan', 240, 60_000)) {
        return kirim(res, 429, { ok: false, pesan: 'Terlalu banyak kiriman. Coba lagi sebentar.' });
      }
      let isi;
      try { isi = await bacaBadan(req); } catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }
      if (!isi || isi.wgd !== 1 || !isi.warung || !isi.warung.id || !Array.isArray(isi.catatan)) {
        return kirim(res, 400, { ok: false, pesan: 'Ini bukan laporan Warung Go Digital.' });
      }
      const warung = rapikanWarung(isi.warung);
      const lama = await muatDataTenant(t.id);
      const lamaWarung = lama.find((d) => d.warung && d.warung.id === warung.id);
      const peta = new Map((lamaWarung ? lamaWarung.catatan : []).map((c) => [c.tgl, c]));
      for (const c of isi.catatan) {
        if (c && /^\d{4}-\d{2}-\d{2}$/.test(String(c.tgl || ''))) peta.set(String(c.tgl).slice(0, 10), c);
      }
      const catatan = [...peta.values()].sort((a, b) => (a.tgl < b.tgl ? 1 : -1));
      // Satu tenant bisa punya beberapa outlet. Simpan per warung.id agar
      // kiriman outlet B tidak menghapus catatan outlet A.
      const hasil = lama.filter((d) => d.warung && d.warung.id !== warung.id);
      hasil.push({ warung, catatan, diterima: new Date().toISOString() });
      await simpanDataTenant(t.id, hasil);
      return kirim(res, 200, { ok: true, jumlahHari: catatan.length });
    }

    if (sub === 'laporan' && req.method === 'GET') {
      if (!bolehBaca) return kirim(res, 401, { ok: false, pesan: 'Kunci baca tenant salah.' });
      const daftar = await muatDataTenant(t.id);
      return kirim(res, 200, {
        ok: true,
        jumlah: daftar.length,
        laporan: daftar.map((d) => ({
          wgd: 1, jenis: 'laporan-harian', dibuat: d.diterima, warung: d.warung, catatan: d.catatan,
        })),
      });
    }

    if (sub === 'menu-publik' && req.method === 'POST') {
      if (!bolehTulis && !bolehBaca) return kirim(res, 401, { ok: false, pesan: 'Kunci tenant salah.' });
      let isi;
      try { isi = await bacaBadan(req); } catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }
      if (!isi || isi.jenis !== 'menu-publik' || !isi.warung || !isi.warung.id) {
        return kirim(res, 400, { ok: false, pesan: 'Ini bukan berkas menu publik.' });
      }
      const warung = rapikanMenuPublik(isi);
      const peta = await muatMenuTenant(t.id);
      peta[warung.id] = { warung, diterima: new Date().toISOString() };
      await simpanMenuTenant(t.id, peta);
      return kirim(res, 200, { ok: true, id: warung.id, jumlahMenu: warung.menu.length });
    }

    if (sub === 'menu' && req.method === 'GET') {
      const peta = await muatMenuTenant(t.id);
      const diminta = String(url.searchParams.get('id') || url.searchParams.get('w') || '');
      const menu = diminta ? peta[diminta] : Object.values(peta)[0];
      if (!menu) return kirim(res, 404, { ok: false, pesan: 'Menu warung tidak ditemukan.' });
      const laporan = await muatDataTenant(t.id);
      const dataWarung = laporan.find((d) => d.warung && d.warung.id === menu.warung.id);
      const d = {
        warung: menu.warung,
        catatan: dataWarung ? dataWarung.catatan : [],
        diterima: menu.diterima,
      };
      return kirim(res, 200, { ...menuPelanggan(d), tenant: t.id });
    }

    if (sub === 'pesanan/status' && req.method === 'GET') {
      if (!batasi(ipDari(req), 'tenant-pesanan-status-' + t.id, 120, 10 * 60_000)) {
        return kirim(res, 429, { ok: false, pesan: 'Terlalu banyak permintaan status. Coba lagi nanti.' });
      }
      const id = String(url.searchParams.get('id') || '');
      const token = String(url.searchParams.get('token') || req.headers['x-pesanan-token'] || '');
      const daftar = await muatPesananTenant(t.id);
      const p = daftar.find((x) => x.id === id);
      if (!p || !tokenCocok(token, p.token)) {
        return kirim(res, 404, { ok: false, pesan: 'Pesanan tidak ditemukan.' });
      }
      return kirim(res, 200, { ok: true, pesanan: statusPublik(p) });
    }

    if (sub === 'pesanan' && req.method === 'POST') {
      if (!batasi(ipDari(req), 'tenant-pesanan-' + t.id, 20, 10 * 60_000)) {
        return kirim(res, 429, { ok: false, pesan: 'Terlalu banyak pesanan dari perangkat ini.' });
      }
      let isi;
      try { isi = await bacaBadan(req); } catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }
      let catat;
      try {
        const petaMenu = await muatMenuTenant(t.id);
        const entri = petaMenu[String((isi && isi.warungId) || '')];
        const menu = entri && entri.warung && entri.warung.menu;
        catat = buatPesanan(isi, menu);
      } catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }
      const daftar = await muatPesananTenant(t.id);
      try { terapkanPesanan(daftar, catat); }
      catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }
      await simpanPesananTenant(t.id, daftar);
      return kirim(res, 200, { ok: true, id: catat.id, token: catat.token, total: catat.total, hargaSumber: catat.hargaSumber });
    }

    if (sub === 'pesanan' && req.method === 'GET') {
      if (!bolehBaca && !bolehTulis) return kirim(res, 401, { ok: false, pesan: 'Kunci tenant salah.' });
      const w = String(url.searchParams.get('w') || '');
      if (!w) return kirim(res, 400, { ok: false, pesan: 'Kode warung tidak ada.' });
      const sejak = url.searchParams.get('sejak');
      const daftar = (await muatPesananTenant(t.id))
        .filter((p) => p.warungId === w)
        .filter((p) => (sejak ? String(p.diterima) > String(sejak) : true))
        .sort((a, b) => (a.diterima < b.diterima ? 1 : -1))
        .map(({ token, ...sisa }) => sisa);
      return kirim(res, 200, { ok: true, waktu: new Date().toISOString(), jumlah: daftar.length, pesanan: daftar });
    }

    if (sub === 'pesanan-ubah' && req.method === 'POST') {
      if (!bolehBaca && !bolehTulis) return kirim(res, 401, { ok: false, pesan: 'Kunci tenant salah.' });
      let isi;
      try { isi = await bacaBadan(req); } catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }
      const daftar = await muatPesananTenant(t.id);
      const p = daftar.find((x) => x.id === String((isi && isi.id) || ''));
      if (!p) return kirim(res, 404, { ok: false, pesan: 'Pesanan tidak ditemukan.' });
      if (isi.warungId && p.warungId !== String(isi.warungId)) {
        return kirim(res, 403, { ok: false, pesan: 'Pesanan ini bukan milik warung Anda.' });
      }
      const sah = ['menunggu', 'dibayar-klaim', 'lunas', 'batal'];
      if (!sah.includes(isi.status)) return kirim(res, 400, { ok: false, pesan: 'Status tidak dikenali.' });
      p.status = isi.status;
      p.diubah = new Date().toISOString();
      await simpanPesananTenant(t.id, daftar);
      return kirim(res, 200, { ok: true, id: p.id, status: p.status });
    }

    return kirim(res, 404, { ok: false, pesan: 'Jalur tenant tidak dikenali.' });
  }

  // Pemeriksaan kesehatan untuk container/reverse proxy. Tanpa data bisnis.
  if (jalur === '/health') {
    return kirim(res, 200, { ok: true, layanan: 'warung-go-digital-sinkron', waktu: new Date().toISOString() });
  }

  // Periksa status: tidak pernah membocorkan isi laporan.
  if (jalur === '/' || jalur === '/api/status') {
    return kirim(res, 200, {
      ok: true,
      layanan: 'Warung Go Digital — server sinkron',
      jumlahLaporan: kunciCocok(kunciKirim, KUNCI_BACA) ? data.length : null,
      butuhKunci: Boolean(KUNCI_TULIS || KUNCI_BACA),
      waktu: new Date().toISOString(),
    });
  }

  // Pemilik mengirim laporan ke sini (butuh kunci tulis).
  if (req.method === 'POST' && jalur === '/api/laporan') {
    if (!batasi(ipDari(req), 'laporan', 240, 60_000)) {
      return kirim(res, 429, { ok: false, pesan: 'Terlalu banyak kiriman. Coba lagi sebentar.' });
    }
    if (!kunciCocok(kunciKirim, KUNCI_TULIS)) {
      return kirim(res, 401, { ok: false, pesan: 'Kunci sinkron salah atau kosong.' });
    }
    let isi;
    try { isi = await bacaBadan(req); }
    catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }

    if (!isi || isi.wgd !== 1 || !isi.warung || !isi.warung.id || !Array.isArray(isi.catatan)) {
      return kirim(res, 400, { ok: false, pesan: 'Ini bukan laporan Warung Go Digital.' });
    }
    // Bila pemilik mengirim catatan kosong tetapi menyertakan menu, ini
    // berarti pembaruan menu saja — tetap sah. Lihat berkas menu publik.

    const warung = rapikanWarung(isi.warung);

    // Simpan per warung, bukan per kiriman: kiriman baru menimpa catatan
    // tanggal yang sama, sehingga riwayat tidak menumpuk.
    const lama = data.find((d) => d.warung.id === warung.id);
    const peta = new Map((lama ? lama.catatan : []).map((c) => [c.tgl, c]));
    for (const c of isi.catatan) {
      if (c && /^\d{4}-\d{2}-\d{2}$/.test(String(c.tgl || ''))) peta.set(String(c.tgl).slice(0, 10), c);
    }
    const catatan = [...peta.values()].sort((a, b) => (a.tgl < b.tgl ? 1 : -1));

    if (lama) { lama.warung = warung; lama.catatan = catatan; lama.diterima = new Date().toISOString(); }
    else data.push({ warung, catatan, diterima: new Date().toISOString() });

    if (data.length > BATAS) data = data.slice(-BATAS);
    await simpan();
    return kirim(res, 200, { ok: true, jumlahHari: catatan.length, jumlahMitra: data.length });
  }

  // Terima berkas menu publik dari Panel Mitra (penerbitan otomatis).
  // Berbeda dari /api/laporan: yang dikirim di sini HANYA data etalase, dan
  // pengirimnya pengelola (memegang kunci baca). Karena itu kunci yang
  // diterima adalah kunci baca ATAU kunci tulis.
  if (req.method === 'POST' && jalur === '/api/menu-publik') {
    if (!kunciCocok(kunciKirim, KUNCI_BACA) && !kunciCocok(kunciKirim, KUNCI_TULIS)) {
      return kirim(res, 401, { ok: false, pesan: 'Kunci salah atau kosong.' });
    }
    let isi;
    try { isi = await bacaBadan(req); }
    catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }

    if (!isi || isi.jenis !== 'menu-publik' || !isi.warung || !isi.warung.id) {
      return kirim(res, 400, { ok: false, pesan: 'Ini bukan berkas menu publik.' });
    }

    const warung = {
      id: String(isi.warung.id).slice(0, 40),
      nama: String(isi.warung.nama || 'Warung tanpa nama').slice(0, 60),
      pemilik: String(isi.warung.pemilik || '').slice(0, 60),
      wa: String(isi.warung.wa || '').replace(/[^0-9]/g, '').slice(0, 18),
      alamat: String(isi.warung.alamat || '').slice(0, 120),
      jenis: String(isi.warung.kategori || isi.warung.jenis || '').slice(0, 40),
      placeId: isi.warung.placeId ? String(isi.warung.placeId).slice(0, 80) : null,
      rating: Number.isFinite(+isi.warung.rating) ? +isi.warung.rating : null,
      ulasan: Number.isFinite(+isi.warung.ulasan) ? +isi.warung.ulasan : null,
      bayar: bersihkanBayar(isi.warung.bayar),
      menu: Array.isArray(isi.menu)
        ? isi.menu.slice(0, 200).map((m) => ({
            nama: String(m && m.nama || '').slice(0, 80),
            harga: Number(m && m.harga) || 0,
            kategori: String(m && m.kategori || 'Menu').slice(0, 40),
            ket: String(m && m.ket || '').slice(0, 120),
            foto: m && typeof m.foto === 'string' && m.foto.startsWith('data:image/')
              ? m.foto.slice(0, 400_000) : null,
          })).filter((m) => m.nama)
        : [],
    };

    // Menu saja yang diperbarui; catatan harian yang sudah ada dibiarkan.
    const lama = data.find((d) => d.warung.id === warung.id);
    if (lama) { lama.warung = { ...lama.warung, ...warung }; lama.diterima = new Date().toISOString(); }
    else data.push({ warung, catatan: [], diterima: new Date().toISOString() });

    await simpan();
    return kirim(res, 200, { ok: true, id: warung.id, jumlahMenu: warung.menu.length });
  }

  // Menu publik sebuah warung, supaya halaman menu.html bisa dibuka dari HP
  // mana pun saat server sinkron dipakai. Sengaja TIDAK butuh kunci: isinya
  // memang untuk pelanggan. Yang keluar hanya data etalase (nama, WA, alamat,
  // daftar menu) — bukan catatan harian atau transaksi.
  if (req.method === 'GET' && jalur === '/api/menu') {
    const id = String(url.searchParams.get('id') || '');
    const d = data.find((x) => x.warung.id === id);
    if (!d) return kirim(res, 404, { ok: false, pesan: 'Menu warung tidak ditemukan.' });

    // Hitung jumlah terjual per nama menu dari catatan harian pemilik.
    // Inilah yang membuat menu terlaris muncul paling atas di HP pelanggan.
    const terjual = new Map();
    for (const c of d.catatan || []) {
      for (const it of (c && c.item) || []) {
        const nama = String((it && it.nama) || '').trim().toLowerCase();
        if (!nama) continue;
        terjual.set(nama, (terjual.get(nama) || 0) + (Number(it.jumlah) || 0));
      }
    }

    return kirim(res, 200, {
      wgd: 2, jenis: 'menu-publik', dibuat: d.diterima || new Date().toISOString(),
      warung: {
        id: d.warung.id, nama: d.warung.nama, pemilik: d.warung.pemilik,
        wa: d.warung.wa, alamat: d.warung.alamat, kategori: d.warung.jenis,
        placeId: d.warung.placeId || null, rating: d.warung.rating ?? null,
        ulasan: d.warung.ulasan ?? null,
        bayar: d.warung.bayar || null,
      },
      menu: Array.isArray(d.warung.menu)
        ? d.warung.menu.map((m) => ({
            nama: m.nama, harga: m.harga, kategori: m.kategori, ket: m.ket || '',
            foto: m.foto || null,
            laris: terjual.get(String(m.nama || '').trim().toLowerCase()) || 0,
          }))
        : [],
    });
  }

  // Pengelola menarik semua laporan yang tersimpan (butuh kunci baca).
  if (req.method === 'GET' && jalur === '/api/laporan') {
    if (!kunciCocok(kunciKirim, KUNCI_BACA)) {
      return kirim(res, 401, { ok: false, pesan: 'Kunci baca salah atau kosong.' });
    }
    const sejak = url.searchParams.get('sejak');
    const daftar = sejak
      ? data.filter((d) => String(d.diterima) > String(sejak))
      : data;
    return kirim(res, 200, {
      ok: true,
      waktu: new Date().toISOString(),
      jumlah: daftar.length,
      laporan: daftar.map((d) => ({
        wgd: 1, jenis: 'laporan-harian', dibuat: d.diterima, warung: d.warung, catatan: d.catatan,
      })),
    });
  }

  // Pelanggan memeriksa status pesanannya dengan id + token acak. Tanpa
  // token, id saja tidak cukup: id pesanan mudah ditebak dari waktu.
  if (req.method === 'GET' && jalur === '/api/pesanan/status') {
    if (!batasi(ipDari(req), 'pesanan-status', 120, 10 * 60_000)) {
      return kirim(res, 429, { ok: false, pesan: 'Terlalu banyak permintaan status. Coba lagi nanti.' });
    }
    const id = String(url.searchParams.get('id') || '');
    const token = String(url.searchParams.get('token') || req.headers['x-pesanan-token'] || '');
    const p = pesanan.find((x) => x.id === id);
    if (!p || !tokenCocok(token, p.token)) {
      return kirim(res, 404, { ok: false, pesan: 'Pesanan tidak ditemukan.' });
    }
    return kirim(res, 200, { ok: true, pesanan: statusPublik(p) });
  }

  /* ── Pesanan dari pelanggan ──────────────────────────────
     Pelanggan tidak memegang kunci apa pun, jadi POST di sini
     TERBUKA. Yang dijaga: bentuknya harus pesanan yang sah, dan
     jumlahnya dibatasi supaya tidak bisa dipakai membanjiri server. */
  if (req.method === 'POST' && jalur === '/api/pesanan') {
    if (!batasi(ipDari(req), 'pesanan', 20, 10 * 60_000)) {
      return kirim(res, 429, { ok: false, pesan: 'Terlalu banyak pesanan dari perangkat ini. Coba lagi beberapa menit lagi.' });
    }
    let isi;
    try { isi = await bacaBadan(req); }
    catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }

    const d = data.find((x) => x.warung.id === String((isi && isi.warungId) || ''));
    let catat;
    try { catat = buatPesanan(isi, d && d.warung && d.warung.menu); }
    catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }

    // Pesanan dengan id sama ditimpa — ini yang membuat pelanggan bisa
    // mengubah "menunggu" menjadi "sudah bayar" dengan id yang sama.
    // Tetapi status akhir milik pemilik tidak boleh diturunkan oleh kiriman
    // pelanggan: pesanan yang sudah 'lunas'/'batal' tetap begitu.
    const lama = pesanan.findIndex((p) => p.id === catat.id);
    if (lama >= 0) {
      if (pesanan[lama].token && !tokenCocok(catat.token, pesanan[lama].token)) {
        return kirim(res, 400, { ok: false, pesan: 'Pesanan ini bukan milik perangkat Anda.' });
      }
      const akhir = ['lunas', 'batal'].includes(pesanan[lama].status);
      pesanan[lama] = { ...pesanan[lama], ...catat, status: akhir ? pesanan[lama].status : catat.status };
    } else {
      pesanan.push(catat);
    }

    if (pesanan.length > BATAS_PESANAN) pesanan = pesanan.slice(-BATAS_PESANAN);
    await simpanPesanan();
    return kirim(res, 200, { ok: true, id: catat.id, token: catat.token, total: catat.total, hargaSumber: catat.hargaSumber });
  }

  // Pemilik menarik pesanan warungnya (butuh kunci baca atau tulis).
  if (req.method === 'GET' && jalur === '/api/pesanan') {
    if (!kunciCocok(kunciKirim, KUNCI_BACA) && !kunciCocok(kunciKirim, KUNCI_TULIS)) {
      return kirim(res, 401, { ok: false, pesan: 'Kunci salah atau kosong.' });
    }
    const w = String(url.searchParams.get('w') || '');
    if (!w) return kirim(res, 400, { ok: false, pesan: 'Kode warung tidak ada.' });
    const sejak = url.searchParams.get('sejak');
    const daftar = pesanan
      .filter((p) => p.warungId === w)
      .filter((p) => (sejak ? String(p.diterima) > String(sejak) : true))
      .sort((a, b) => (a.diterima < b.diterima ? 1 : -1))
      .map(({ token, ...sisa }) => sisa);
    return kirim(res, 200, { ok: true, waktu: new Date().toISOString(), jumlah: daftar.length, pesanan: daftar });
  }

  // Pemilik mengubah status pesanan (mis. menandai lunas).
  if (req.method === 'POST' && jalur === '/api/pesanan-ubah') {
    if (!kunciCocok(kunciKirim, KUNCI_BACA) && !kunciCocok(kunciKirim, KUNCI_TULIS)) {
      return kirim(res, 401, { ok: false, pesan: 'Kunci salah atau kosong.' });
    }
    let isi;
    try { isi = await bacaBadan(req); }
    catch (e) { return kirim(res, 400, { ok: false, pesan: e.message }); }

    const idPesanan = String((isi && isi.id) || '');
    const p = pesanan.find((x) => x.id === idPesanan);
    if (!p) return kirim(res, 404, { ok: false, pesan: 'Pesanan tidak ditemukan.' });
    if (isi.warungId && p.warungId !== String(isi.warungId)) {
      return kirim(res, 403, { ok: false, pesan: 'Pesanan ini bukan milik warung Anda.' });
    }
    const sah = ['menunggu', 'dibayar-klaim', 'lunas', 'batal'];
    if (!sah.includes(isi.status)) return kirim(res, 400, { ok: false, pesan: 'Status tidak dikenali.' });
    p.status = isi.status;
    p.diubah = new Date().toISOString();
    await simpanPesanan();
    return kirim(res, 200, { ok: true, id: p.id, status: p.status });
  }

  return kirim(res, 404, { ok: false, pesan: 'Jalur tidak dikenali.' });
});

await muat();
await muatPesanan();
await muatTenant();
server.headersTimeout = 15_000;
server.requestTimeout = 30_000;
server.maxHeadersCount = 100;

let menutup = false;
const tutup = (sinyal) => {
  if (menutup) return;
  menutup = true;
  console.log(`Menerima ${sinyal}, menutup server...`);
  server.close(() => process.exit(0));
  setTimeout(() => {
    if (server.closeAllConnections) server.closeAllConnections();
    process.exit(1);
  }, 5000).unref();
};
process.on('SIGTERM', () => tutup('SIGTERM'));
process.on('SIGINT', () => tutup('SIGINT'));

server.listen(PORT, () => {
  console.log(`Server sinkron Warung Go Digital berjalan di http://localhost:${PORT}`);
  console.log(KUNCI ? 'Kunci sinkron: aktif' : 'Kunci sinkron: tidak dipakai (terbuka)');
  console.log(`Laporan tersimpan: ${data.length}`);
  console.log(`Pesanan tersimpan: ${pesanan.length}`);
});
