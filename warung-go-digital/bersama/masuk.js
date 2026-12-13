/* ══════════════════════════════════════════════════════════
   masuk.js — gerbang masuk untuk Pemilik Warung & Pengelola.

   ATURAN UTAMA
   1. Cara masuk yang selalu tersedia adalah NAMA PENGGUNA + KATA SANDI.
      Tidak perlu Google. Ini penting karena di dalam APK (WebView Android)
      Google menolak menampilkan layar masuknya, sehingga gerbang yang
      bergantung pada Google membuat aplikasi tidak bisa dibuka sama sekali.
   2. Google hanya BONUS. Bila `WGD_GOOGLE_CLIENT_ID` diisi, tombol Google
      muncul sebagai jalan pintas di peramban biasa. Bila tidak, ia tidak
      ditampilkan dan tidak ada yang hilang.
   3. Kata sandi tidak pernah disimpan apa adanya. Yang disimpan hanya
      sidik jarinya (PBKDF2-SHA256 + garam acak per akun).
   4. Pengelola mengelola akun: membuat dan menghapus akun Pemilik maupun
      Pengelola, serta mengganti kata sandinya sendiri.
   5. Setiap pengguna bisa mengganti kata sandinya sendiri.

   AKUN PERTAMA DIBUAT SENDIRI
   TIDAK ada akun bawaan dengan kata sandi tetap, dan tidak ada kredensial
   yang pernah ditampilkan di layar masuk. Kata sandi tetap yang tertulis di
   kode publik sama saja dengan tidak terkunci: siapa pun yang membuka sumber
   berkas ini bisa membacanya. Karena itu, bila belum ada akun untuk sebuah
   peran, gerbang menawarkan "Buat akun" dan pemiliknya memilih sendiri nama
   pengguna & kata sandinya. Penanda `harusGanti` masih dikenali supaya akun
   lama di perangkat yang pernah memakai akun bawaan tetap diperingatkan.

   SATU DAFTAR AKUN UNTUK DUA APLIKASI
   Akun disimpan di kunci `wgd-akun-v1` yang dibaca kedua aplikasi. Ini
   disengaja: pengelola harus bisa membuat dan menghapus akun pemilik, dan
   itu mustahil bila keduanya memakai daftar yang terpisah. Yang dibagi
   hanya nama pengguna dan sidik kata sandi. Data usaha (laporan, mitra,
   catatan penjualan) tetap TERPISAH di kunci masing-masing aplikasi —
   `wgd-pemilik-v1` dan `wgd-admin-v1`.

   CATATAN JUJUR SOAL KEAMANAN
   Seluruh pemeriksaan di berkas ini berjalan di peramban pengguna. Artinya
   ini penjaga pintu, bukan brankas: orang yang menguasai perangkat bisa
   membuka data yang tersimpan di perangkat itu juga. Tujuannya mencegah
   orang lain memakai aplikasi tanpa izin, dan mencegah kata sandi yang
   sama bocor antar-layanan — bukan melindungi dari penyerang yang sudah
   memegang perangkat.
   ══════════════════════════════════════════════════════════ */
const Masuk = (() => {
  'use strict';

  // Client ID Google boleh diisi lewat <meta name="google-client-id"> pada
  // halaman. Cara ini dipilih supaya ID bisa diganti tanpa menyentuh kode.
  // window.WGD_GOOGLE_CLIENT_ID (bila diisi lebih dulu) tetap diutamakan.
  (() => {
    if (String(window.WGD_GOOGLE_CLIENT_ID || '').trim()) return;
    const meta = document.querySelector('meta[name="google-client-id"]');
    const nilai = meta && String(meta.content || '').trim();
    if (nilai) window.WGD_GOOGLE_CLIENT_ID = nilai;
  })();

  const AWALAN = { pemilik: 'pemilik', pengelola: 'admin' };
  const kunciSesi = (peran) => 'wgd-' + AWALAN[peran] + '-sesi-v1';
  const KUNCI_AKUN = 'wgd-akun-v1';
  // Sebelum versi 1.4.1 akun disimpan terpisah per peran (lihat migrasi di bawah).
  const KUNCI_LAMA = ['wgd-pemilik-akun-v1', 'wgd-admin-akun-v1'];
  const LAMA_SESI_JAM = 12;
  const LAMA_SESI_INGAT_HARI = 30;
  const kunciTerakhir = (peran) => 'wgd-' + AWALAN[peran] + '-terakhir-masuk-v1';
  const kunciPernah = (peran) => 'wgd-' + AWALAN[peran] + '-pernah-akun-v1';
  const kunciGagal = (peran) => 'wgd-' + AWALAN[peran] + '-gagal-v1';
  // Akun lama memakai 150.000 putaran. Akun baru memakai 310.000; saat login
  // berhasil, sidik lama dinaikkan diam-diam tanpa mengubah kata sandi.
  const PBKDF2_LAMA = 150000;
  const PBKDF2_ULANGAN = 310000;
  const GAGAL_BATAS = 5;
  const GAGAL_JEDA_MS = 30 * 1000;
  const GAGAL_BESAR = 10;
  const GAGAL_JEDA_BESAR_MS = 5 * 60 * 1000;

  const S = Data.buatPenyimpanan(KUNCI_AKUN);

  /* ── Migrasi dari kunci akun lama ─────────────────────── */
  // Versi 1.4.0 dan sebelumnya menaruh akun di kunci terpisah per peran.
  // Versi 1.4.1 menyatukannya di `wgd-akun-v1` supaya Pengelola bisa membuat
  // akun Pemilik. Tanpa migrasi ini, akun yang dibuat sebelum pembaruan jadi
  // yatim: pemiliknya tidak bisa masuk lagi, dan aplikasi menawarkan "Buat
  // akun" seolah belum pernah ada akun.
  const migrasiAkunLama = () => {
    const isi = S.load();
    const ada = Array.isArray(isi.akun) ? isi.akun : [];
    const dipindah = [];
    for (const kunci of KUNCI_LAMA) {
      let lama = null;
      try { lama = JSON.parse(localStorage.getItem(kunci) || 'null'); } catch { lama = null; }
      if (!lama || !Array.isArray(lama.akun)) continue;
      for (const a of lama.akun) {
        if (!a || !a.username || !a.peran) continue;
        const sudah = ada.some((x) => x.peran === a.peran && x.username === a.username);
        if (sudah) continue;
        ada.push(a);
        dipindah.push(a);
      }
    }
    if (!dipindah.length) return;
    isi.akun = ada;
    S.simpanSegera();
    for (const a of dipindah) {
      try { localStorage.setItem(kunciPernah(a.peran), '1'); } catch { /* abaikan */ }
    }
    // Kunci lama baru boleh dibuang setelah semua akun dipastikan tersimpan di
    // kunci baru. Kalau dibuang lebih dulu dan penulisan gagal (penyimpanan
    // penuh), akunnya hilang. Membiarkannya juga berbahaya: akun yang dihapus
    // Pengelola akan muncul lagi saat pemuatan berikutnya.
    let tersimpan = null;
    try { tersimpan = JSON.parse(localStorage.getItem(KUNCI_AKUN) || 'null'); } catch { tersimpan = null; }
    const daftarBaru = tersimpan && Array.isArray(tersimpan.akun) ? tersimpan.akun : [];
    const semuaAda = dipindah.every((a) =>
      daftarBaru.some((x) => x.peran === a.peran && x.username === a.username));
    if (!semuaAda) return;
    for (const kunci of KUNCI_LAMA) {
      try { localStorage.removeItem(kunci); } catch { /* abaikan */ }
    }
  };

  migrasiAkunLama();

  /* ── Utilitas kripto ──────────────────────────────────── */
  // `crypto.subtle` hanya ada di konteks aman (https, localhost, atau APK
  // Capacitor yang memakai https://localhost). Dibuka lewat file:// ia tidak
  // ada. Dalam keadaan itu kata sandi tidak bisa dibuat — dan tidak boleh
  // dibuat dengan cara yang lemah.
  const adaKripto = () => !!(window.crypto && window.crypto.subtle);

  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const acakBita = (n) => crypto.getRandomValues(new Uint8Array(n));

  const hashSandi = async (sandi, garamB64, ulangan = PBKDF2_ULANGAN) => {
    const garam = Uint8Array.from(atob(garamB64), (c) => c.charCodeAt(0));
    const kunci = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(sandi), 'PBKDF2', false, ['deriveBits']
    );
    const bit = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: garam, iterations: ulangan, hash: 'SHA-256' },
      kunci, 256
    );
    return b64(bit);
  };

  // Waktu dibuat tetap agar penyerang tidak bisa menebak dari kecepatan.
  const samakanWaktu = (a, b) => {
    if (a.length !== b.length) return false;
    let beda = 0;
    for (let i = 0; i < a.length; i++) beda |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return beda === 0;
  };

  /* ── Daftar akun ──────────────────────────────────────── */
  const daftar = () => {
    const d = S.load();
    if (!Array.isArray(d.akun)) d.akun = [];
    return d.akun;
  };

  const simpanDaftar = (isi) => {
    const d = S.load();
    d.akun = isi;
    S.simpanSegera();
    return isi;
  };

  const akunPeran = (peran) => daftar().find((a) => a.peran === peran) || null;
  const semuaAkun = () => daftar();
  const cariUsername = (peran, username) => {
    const v = String(username || '').trim().toLowerCase();
    return daftar().find((a) => a.peran === peran && a.username === v) || null;
  };

  /* ── Pembatasan percobaan masuk ────────────────────────── */
  const bacaGagal = (peran) => {
    try {
      const g = JSON.parse(localStorage.getItem(kunciGagal(peran)) || 'null') || {};
      if (g.sampai && Number(g.sampai) < Date.now()) return { jumlah: 0, sampai: 0 };
      return { jumlah: Math.max(0, Number(g.jumlah) || 0), sampai: Math.max(0, Number(g.sampai) || 0) };
    } catch { return { jumlah: 0, sampai: 0 }; }
  };
  const tulisGagal = (peran, g) => {
    try { localStorage.setItem(kunciGagal(peran), JSON.stringify(g)); } catch { /* abaikan */ }
  };
  const jedaGagal = (peran) => {
    const g = bacaGagal(peran);
    const sisa = Number(g.sampai) - Date.now();
    return sisa > 0 ? Math.ceil(sisa / 1000) : 0;
  };
  const catatGagal = (peran) => {
    const g = bacaGagal(peran);
    const jumlah = g.jumlah + 1;
    let sampai = 0;
    if (jumlah >= GAGAL_BESAR) sampai = Date.now() + GAGAL_JEDA_BESAR_MS;
    else if (jumlah >= GAGAL_BATAS) sampai = Date.now() + GAGAL_JEDA_MS;
    tulisGagal(peran, { jumlah, sampai });
  };
  const bersihkanGagal = (peran) => {
    try { localStorage.removeItem(kunciGagal(peran)); } catch { /* abaikan */ }
  };

  const uid = () =>
    'a-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const tulisAkun = (akun) => {
    const isi = daftar();
    const idx = isi.findIndex((a) => a.id === akun.id);
    if (idx >= 0) isi[idx] = akun;
    else isi.push(akun);
    simpanDaftar(isi);
    return akun;
  };

  const buangAkun = (id) => simpanDaftar(daftar().filter((a) => a.id !== id));

  /* ── Nama pengguna & kata sandi ───────────────────────── */
  // Nama pengguna dan kata sandi sengaja bebas: pemilik warung boleh memakai
  // nama yang mudah diingat. Yang tetap dijaga adalah hashing PBKDF2 dan
  // pencocokan case-insensitive, bukan aturan bentuk kredensial.
  const periksaNamaPengguna = (u) => {
    const v = String(u || '').trim().toLowerCase();
    if (!v) return { sah: false, pesan: 'Nama pengguna belum diisi.' };
    if (v.length > 40) return { sah: false, pesan: 'Nama pengguna maksimal 40 karakter.' };
    if (/[\u0000-\u001f\u007f]/.test(v)) {
      return { sah: false, pesan: 'Nama pengguna mengandung karakter yang tidak didukung.' };
    }
    return { sah: true, nilai: v };
  };

  const ukurKekuatan = (sandi) => {
    const s = String(sandi || '');
    let n = 0;
    if (s.length >= 8) n++;
    if (/[a-zA-Z]/.test(s) && /[0-9]/.test(s)) n++;
    if (s.length >= 12 || /[^a-zA-Z0-9]/.test(s)) n++;
    return Math.min(n, 3);
  };

  const periksaSandi = (sandi) => {
    const s = String(sandi || '');
    if (!s.trim()) return { sah: false, pesan: 'Kata sandi belum diisi.' };
    if (s.length > 128) return { sah: false, pesan: 'Kata sandi maksimal 128 karakter.' };
    return { sah: true };
  };

  // Simpan kata sandi baru ke sebuah akun (sidik + garam baru).
  const pasangSandi = async (akun, sandi) => {
    const garam = b64(acakBita(16));
    const sidik = await hashSandi(sandi, garam, PBKDF2_ULANGAN);
    akun.sandiGaram = garam;
    akun.sandiSidik = sidik;
    akun.sandiIterasi = PBKDF2_ULANGAN;
    akun.sandiDiubah = new Date().toISOString();
    akun.harusGanti = false;
    return tulisAkun(akun);
  };

  // Buat akun baru. Dipakai pengelola, dan dipakai pemilik saat mendaftar
  // sendiri di perangkatnya.
  const buatAkun = async ({ peran, username, sandi, nama = '', harusGanti = false }) => {
    if (!adaKripto()) {
      return { ok: false, pesan: 'Perangkat ini tidak mengizinkan pengamanan kata sandi.' };
    }
    const cekU = periksaNamaPengguna(username);
    if (!cekU.sah) return { ok: false, pesan: cekU.pesan };
    const cekS = periksaSandi(sandi);
    if (!cekS.sah) return { ok: false, pesan: cekS.pesan };
    if (cariUsername(peran, cekU.nilai)) {
      return { ok: false, pesan: 'Nama pengguna itu sudah dipakai. Pilih yang lain.' };
    }
    const akun = {
      id: uid(),
      peran,
      username: cekU.nilai,
      nama: String(nama || '').trim(),
      dibuat: new Date().toISOString(),
    };
    await pasangSandi(akun, sandi);
    if (harusGanti) { akun.harusGanti = true; tulisAkun(akun); }
    tandaiPernahAkun(peran);
    return { ok: true, akun };
  };

  // Kompatibilitas: menyetel (membuat atau memperbarui) akun sebuah peran.
  const setelNamaSandi = async (peran, username, sandi) => {
    const cekU = periksaNamaPengguna(username);
    if (!cekU.sah) return { ok: false, pesan: cekU.pesan };
    const cekS = periksaSandi(sandi);
    if (!cekS.sah) return { ok: false, pesan: cekS.pesan };
    let akun = cariUsername(peran, cekU.nilai) || akunPeran(peran);
    if (!akun) {
      return buatAkun({ peran, username: cekU.nilai, sandi });
    }
    akun.username = cekU.nilai;
    await pasangSandi(akun, sandi);
    return { ok: true, akun };
  };

  const masukNamaSandi = async (peran, username, sandi) => {
    const jeda = jedaGagal(peran);
    if (jeda) {
      return { ok: false, pesan: 'Terlalu banyak percobaan. Coba lagi dalam ' + jeda + ' detik.' };
    }
    const akun = cariUsername(peran, username);
    if (!akun) {
      catatGagal(peran);
      return { ok: false, pesan: 'Nama pengguna atau kata sandi tidak cocok.' };
    }
    const ulangan = Math.max(PBKDF2_LAMA, Number(akun.sandiIterasi) || PBKDF2_LAMA);
    const sidik = await hashSandi(String(sandi || ''), akun.sandiGaram, ulangan);
    if (!samakanWaktu(sidik, akun.sandiSidik)) {
      catatGagal(peran);
      return { ok: false, pesan: 'Nama pengguna atau kata sandi tidak cocok.' };
    }
    bersihkanGagal(peran);
    // Sidik lama dinaikkan ke jumlah putaran baru tanpa mengubah kata sandi.
    if (ulangan < PBKDF2_ULANGAN) await pasangSandi(akun, sandi);
    return { ok: true, akun };
  };

  // Ganti kata sandi milik sendiri: wajib membuktikan kata sandi lama.
  const gantiSandi = async (peran, username, sandiLama, sandiBaru) => {
    const akun = cariUsername(peran, username);
    if (!akun) return { ok: false, pesan: 'Akun tidak ditemukan.' };
    const cekS = periksaSandi(sandiBaru);
    if (!cekS.sah) return { ok: false, pesan: cekS.pesan };
    const sesiLama = sesiAktif(peran);

    // Akun yang dibuat lewat Google belum punya kata sandi. Pemilik sesi
    // Google yang sah boleh memasang kata sandi pertamanya tanpa "sandi lama".
    if (!akun.sandiGaram || !akun.sandiSidik) {
      if (!sesiLama || sesiLama.username !== akun.username) {
        return { ok: false, pesan: 'Masuk dulu untuk memasang kata sandi.' };
      }
      bersihkanGagal(peran);
      akun.sesiVersi = (Number(akun.sesiVersi) || 1) + 1;
      await pasangSandi(akun, sandiBaru);
      tulisAkun(akun);
      bukaSesi(peran, akun, sesiLama.ingat);
      return { ok: true, akun };
    }

    const ulangan = Math.max(PBKDF2_LAMA, Number(akun.sandiIterasi) || PBKDF2_LAMA);
    const sidik = await hashSandi(String(sandiLama || ''), akun.sandiGaram, ulangan);
    if (!samakanWaktu(sidik, akun.sandiSidik)) {
      catatGagal(peran);
      return { ok: false, pesan: 'Kata sandi lama tidak cocok.' };
    }
    bersihkanGagal(peran);
    akun.sesiVersi = (Number(akun.sesiVersi) || 1) + 1;
    await pasangSandi(akun, sandiBaru);
    tulisAkun(akun);
    if (sesiLama && sesiLama.username === akun.username) {
      bukaSesi(peran, akun, sesiLama.ingat);
    }
    return { ok: true, akun };
  };

  // Pengelola menghapus akun. Akun pengelola terakhir tidak boleh dihapus,
  // supaya tidak ada yang bisa mengunci dirinya sendiri dari panel.
  const hapusAkun = (id) => {
    const akun = daftar().find((a) => a.id === id);
    if (!akun) return { ok: false, pesan: 'Akun tidak ditemukan.' };
    if (akun.peran === 'pengelola') {
      const n = daftar().filter((a) => a.peran === 'pengelola').length;
      if (n <= 1) {
        return { ok: false, pesan: 'Akun pengelola terakhir tidak boleh dihapus.' };
      }
    }
    const sesi = sesiAktif(akun.peran);
    if (sesi && (sesi.akunId === akun.id || sesi.username === akun.username)) {
      try { localStorage.removeItem(kunciSesi(akun.peran)); } catch { /* abaikan */ }
    }
    buangAkun(id);
    return { ok: true };
  };

  const belumAdaAkun = (peran) => !daftar().some((a) => a.peran === peran);
  const pernahAdaAkun = (peran) => {
    try { return localStorage.getItem(kunciPernah(peran)) === '1'; } catch { return false; }
  };
  const tandaiPernahAkun = (peran) => {
    try { localStorage.setItem(kunciPernah(peran), '1'); } catch { /* abaikan */ }
  };
  // Akun yang sudah ada sebelum penanda ini ditambahkan juga harus dianggap
  // "pernah ada", supaya menghapus akun terakhir tidak memicu pembuatan ulang.
  try {
    for (const a of daftar()) if (a.peran) tandaiPernahAkun(a.peran);
  } catch { /* abaikan */ }

  /* ── Sesi ─────────────────────────────────────────────── */
  const terakhirMasuk = (peran) => {
    try { return String(localStorage.getItem(kunciTerakhir(peran)) || ''); } catch { return ''; }
  };

  const simpanTerakhirMasuk = (peran, username) => {
    try { localStorage.setItem(kunciTerakhir(peran), String(username || '')); } catch { /* abaikan */ }
  };

  const bukaSesi = (peran, akun, ingat = true) => {
    const jam = ingat ? LAMA_SESI_INGAT_HARI * 24 : LAMA_SESI_JAM;
    const sesi = {
      peran,
      akunId: akun.id,
      username: akun.username,
      versi: Number(akun.sesiVersi) || 1,
      ingat: !!ingat,
      sejak: new Date().toISOString(),
      kedaluwarsa: Date.now() + jam * 3600 * 1000,
    };
    localStorage.setItem(kunciSesi(peran), JSON.stringify(sesi));
    return sesi;
  };

  const sesiAktif = (peran) => {
    try {
      const s = JSON.parse(localStorage.getItem(kunciSesi(peran)) || 'null');
      if (!s || s.peran !== peran) return null;
      if (!s.kedaluwarsa || s.kedaluwarsa < Date.now()) {
        localStorage.removeItem(kunciSesi(peran));
        return null;
      }
      // Sesi hanya sah bila akunnya masih ada dan versinya belum dicabut.
      const akun = cariUsername(peran, s.username);
      if (!akun || (s.akunId && s.akunId !== akun.id) ||
          (s.versi && Number(s.versi) !== (Number(akun.sesiVersi) || 1))) {
        localStorage.removeItem(kunciSesi(peran));
        return null;
      }
      return s;
    } catch { return null; }
  };

  const keluar = (peran) => {
    if (peran) localStorage.removeItem(kunciSesi(peran));
    location.reload();
  };

  /* ── Akun Google (opsional) ───────────────────────────── */
  const adaClientId = () => !!String(window.WGD_GOOGLE_CLIENT_ID || '').trim();

  // Jangan pernah mempercayai isi JWT yang hanya di-decode di peramban:
  // siapa pun bisa memanggil callback dengan token buatan. Tokeninfo Google
  // memverifikasi tanda tangan, audiens, issuer, dan masa berlaku.
  const verifikasiGoogle = async (credential) => {
    const clientId = String(window.WGD_GOOGLE_CLIENT_ID || '').trim();
    if (!clientId) throw new Error('Google belum diatur untuk aplikasi ini.');
    if (!credential) throw new Error('Token Google tidak tersedia.');
    const r = await fetch(
      'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential),
      { cache: 'no-store' }
    );
    if (!r.ok) throw new Error('Token Google tidak sah atau sudah kedaluwarsa.');
    const p = await r.json();
    if (String(p.aud || '') !== clientId) throw new Error('Token Google bukan untuk aplikasi ini.');
    if (!['accounts.google.com', 'https://accounts.google.com'].includes(String(p.iss || ''))) {
      throw new Error('Penerbit token Google tidak dikenali.');
    }
    if (!p.exp || Number(p.exp) * 1000 <= Date.now()) {
      throw new Error('Sesi Google sudah kedaluwarsa.');
    }
    if (String(p.email_verified) !== 'true' || !p.email) {
      throw new Error('Email Google belum terverifikasi.');
    }
    return p;
  };

  const muatSkripGoogle = () =>
    new Promise((selesai, gagal) => {
      if (window.google && window.google.accounts) return selesai();
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => selesai();
      s.onerror = () => gagal(new Error('Gagal memuat skrip Google.'));
      document.head.appendChild(s);
    });

  /* ── Antarmuka gerbang ────────────────────────────────── */
  const PERAN = {
    pemilik: { nama: 'Pemilik Warung', sapaan: 'Catatan warung Anda' },
    pengelola: { nama: 'Pengelola', sapaan: 'Panel pengelola mitra' },
  };

  const bersih = (s) => Inti.esc(s);

  const kartuMerek = (peran) => `
    <div class="gerbang__merek">
      <div class="gerbang__lambang">${Inti.ikon('warung', '', 24)}</div>
      <div>
        <b>Warung Go Digital</b>
        <span>${bersih(PERAN[peran].nama)}</span>
      </div>
    </div>`;

  const notis = (jenis, ikon, isi) =>
    `<div class="gb-notis gb-notis--${jenis}"><span>${Inti.ikon(ikon, '', 16)}</span><span>${isi}</span></div>`;

  function tampilkanGerbang({ peran, setelahMasuk }) {
    const info = PERAN[peran];

    const gerbang = document.createElement('div');
    gerbang.className = 'gerbang';
    gerbang.setAttribute('role', 'dialog');
    gerbang.setAttribute('aria-modal', 'true');
    gerbang.setAttribute('aria-label', 'Masuk ' + info.nama);
    gerbang.innerHTML = '<div class="gerbang__kartu" id="gbKartu"></div>';
    document.body.appendChild(gerbang);
    document.body.style.overflow = 'hidden';

    const kartu = gerbang.querySelector('#gbKartu');

    const tutup = () => {
      document.body.style.overflow = '';
      gerbang.remove();
    };

    const beres = (akun, ingat = true) => {
      tutup();
      simpanTerakhirMasuk(peran, akun.username);
      bukaSesi(peran, akun, ingat);
      try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { /* abaikan */ }
      setelahMasuk(akun);
    };

    const tunjukGalat = (id, pesan) => {
      const el = kartu.querySelector(id);
      if (el) el.innerHTML = notis('salah', 'alert', bersih(pesan));
    };

    /* Layar: masuk dengan nama pengguna & kata sandi */
    const layarMasuk = () => {
      const belumAda = belumAdaAkun(peran);
      // Auto-buat hanya untuk akun pertama yang benar-benar baru. Setelah
      // akun terakhir dihapus, `pernahAdaAkun` mencegah login diam-diam
      // membuat ulang akun yang sengaja dihapus.
      const buatDariLogin = belumAda && !pernahAdaAkun(peran);

      kartu.innerHTML = `
        ${kartuMerek(peran)}
        <h2>Masuk ke aplikasi</h2>
        <p class="gerbang__ket">${bersih(info.sapaan)}. Masuk dulu agar catatan Anda tidak terbuka untuk siapa pun yang memegang HP ini.</p>
        <form id="gbForm" novalidate>
          <div class="gb-field">
            <label for="gbNamaPengguna">Nama pengguna</label>
            <input id="gbNamaPengguna" name="username" autocomplete="username"
                   autocapitalize="none" spellcheck="false"
                   value="${bersih(terakhirMasuk(peran))}"
                   placeholder="mis. bu-tini" />
          </div>
          <div class="gb-field">
            <label for="gbSandi">Kata sandi</label>
            <input id="gbSandi" name="password" type="password" autocomplete="current-password"
                   placeholder="Kata sandi Anda" />
          </div>
          <label class="gb-ingat">
            <input type="checkbox" id="gbIngat" checked />
            <span>Tetap masuk di perangkat ini (30 hari)</span>
          </label>
          <div id="gbGalat"></div>
          <button class="gb-btn gb-btn--utama" type="submit">${buatDariLogin ? 'Buat akun & masuk' : 'Masuk'}</button>
        </form>
        <p class="gb-field__bantu">${buatDariLogin
          ? 'Belum ada akun. Nama pengguna & kata sandi yang Anda isi akan menjadi akun pertama di perangkat ini.'
          : 'Akun tersimpan di perangkat ini saja — tidak otomatis sama dengan aplikasi web atau HP lain.'}</p>
        ${belumAda ? `
          <div class="gerbang__kaki">
            Ingin mengulang kata sandi? <button class="gerbang__tautan" id="gbKeBuat">Buat akun dengan konfirmasi</button>
          </div>` : `
          <div class="gerbang__kaki">
            <button class="gerbang__tautan" id="gbLupa">Lupa kata sandi?</button>
          </div>`}
        ${adaClientId() ? `
          <div class="gerbang__pisah">atau</div>
          <button class="btn-google" id="gbGoogle">
            <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2.5 24 .5 14.6.5 6.4 5.9 2.5 13.7l7.8 6.1C12.2 13.7 17.6 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/>
              <path fill="#FBBC05" d="M10.3 28.2c-.5-1.4-.8-2.9-.8-4.2s.3-2.8.8-4.2l-7.8-6.1C.9 16.7 0 20.2 0 24s.9 7.3 2.5 10.3l7.8-6.1z"/>
              <path fill="#34A853" d="M24 47.5c6.2 0 11.5-2 15.3-5.5l-7.6-5.9c-2.1 1.4-4.8 2.3-7.7 2.3-6.4 0-11.8-4.2-13.7-10.2l-7.8 6.1C6.4 42.1 14.6 47.5 24 47.5z"/>
            </svg>
            Lanjut dengan Google
          </button>` : ''}
        ${!adaKripto() ? notis('awas', 'alert',
          'Perangkat ini tidak mengizinkan pengamanan kata sandi. Buka lewat alamat https atau pasang aplikasinya di HP.') : ''}`;

      const form = kartu.querySelector('#gbForm');
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const b = form.querySelector('button[type=submit]');
        b.disabled = true; b.textContent = 'Memeriksa…';
        const nama = kartu.querySelector('#gbNamaPengguna').value;
        const sandi = kartu.querySelector('#gbSandi').value;
        // Akun pertama dibuat langsung dari layar masuk supaya tidak ada
        // langkah "buat akun" terpisah. Bila sudah ada akun, kredensial tetap
        // harus cocok — salah ketik tidak diam-diam membuat akun baru.
        let r;
        try {
          r = buatDariLogin
            ? await buatAkun({ peran, username: nama, sandi })
            : await masukNamaSandi(peran, nama, sandi);
        } catch {
          r = { ok: false, pesan: 'Kata sandi tidak bisa diperiksa di perangkat ini. Coba lagi.' };
        }
        if (r.ok) return beres(r.akun, kartu.querySelector('#gbIngat').checked);
        tunjukGalat('#gbGalat', r.pesan);
        b.disabled = false;
        b.textContent = buatDariLogin ? 'Buat akun & masuk' : 'Masuk';
        kartu.querySelector('#gbSandi').select();
      });

      const keBuat = kartu.querySelector('#gbKeBuat');
      if (keBuat) keBuat.addEventListener('click', layarBuat);
      const lupa = kartu.querySelector('#gbLupa');
      if (lupa) lupa.addEventListener('click', layarLupa);
      const g = kartu.querySelector('#gbGoogle');
      if (g) g.addEventListener('click', layarGoogle);

      if (!adaKripto()) {
        form.querySelector('button[type=submit]').disabled = true;
      }
    };

    /* Layar: buat akun pertama (dipakai bila peran ini belum punya akun) */
    const layarBuat = () => {
      kartu.innerHTML = `
        ${kartuMerek(peran)}
        <h2>Buat cara masuk Anda</h2>
        <p class="gerbang__ket">Pilih nama pengguna dan kata sandi bebas yang mudah Anda ingat. Kata sandi tidak pernah ditampilkan dan tidak dikirim ke mana pun.</p>
        <form id="gbBuat" novalidate>
          <div class="gb-field">
            <label for="gbBaruNama">Nama pengguna</label>
            <input id="gbBaruNama" autocomplete="username" autocapitalize="none"
                   spellcheck="false" placeholder="mis. bu-tini" />
            <div class="gb-field__bantu">1–40 karakter; huruf besar/kecil, angka, spasi, dan tanda baca diperbolehkan.</div>
          </div>
          <div class="gb-field">
            <label for="gbBaruSandi">Kata sandi</label>
            <input id="gbBaruSandi" type="password" autocomplete="new-password"
                   placeholder="Bebas, minimal 1 karakter" />
            <div class="akun__kekuatan" id="gbKuat"><i></i><i></i><i></i></div>
            <div class="gb-field__bantu">Kata sandi pendek tetap diterima, tetapi mudah ditebak.</div>
          </div>
          <div class="gb-field">
            <label for="gbUlangSandi">Ulangi kata sandi</label>
            <input id="gbUlangSandi" type="password" autocomplete="new-password"
                   placeholder="Ketik ulang" />
          </div>
          <div id="gbGalat2"></div>
          <button class="gb-btn gb-btn--utama" type="submit">Simpan &amp; masuk</button>
        </form>
        <div class="gerbang__kaki">
          <button class="gerbang__tautan" id="gbBalik">Sudah punya akun? Masuk</button>
        </div>`;

      const kuat = kartu.querySelector('#gbKuat');
      kartu.querySelector('#gbBaruSandi').addEventListener('input', (e) => {
        const n = ukurKekuatan(e.target.value);
        [...kuat.children].forEach((i, idx) => { i.className = idx < n ? 'on-' + n : ''; });
      });

      kartu.querySelector('#gbBuat').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const s = kartu.querySelector('#gbBaruSandi').value;
        const s2 = kartu.querySelector('#gbUlangSandi').value;
        if (s !== s2) return tunjukGalat('#gbGalat2', 'Kedua kata sandi belum sama.');
        const b = ev.target.querySelector('button[type=submit]');
        b.disabled = true; b.textContent = 'Menyimpan…';
        let r;
        try {
          r = await buatAkun({
            peran,
            username: kartu.querySelector('#gbBaruNama').value,
            sandi: s,
          });
        } catch {
          r = { ok: false, pesan: 'Akun tidak bisa dibuat di perangkat ini.' };
        }
        if (!r.ok) {
          tunjukGalat('#gbGalat2', r.pesan);
          b.disabled = false; b.textContent = 'Simpan & masuk';
          return;
        }
        beres(r.akun);
      });
      kartu.querySelector('#gbBalik').addEventListener('click', layarMasuk);
    };

    /* Layar: lupa kata sandi */
    const layarLupa = () => {
      kartu.innerHTML = `
        ${kartuMerek(peran)}
        <h2>Lupa kata sandi</h2>
        <p class="gerbang__ket">Kata sandi tidak bisa dikirim ulang, sebab kami tidak menyimpan surel pemulihan.</p>
        ${notis('info', 'shield',
          peran === 'pengelola'
            ? 'Mintalah pengelola lain membuat ulang akun Anda lewat panel Akun saya. Bila Anda satu-satunya pengelola dan kata sandinya hilang, hapus data aplikasi di HP ini lalu buat akun baru di layar awal — data usaha yang belum tersinkron akan ikut terhapus.'
            : 'Mintalah <b>Pengelola</b> membuat ulang akun Anda lewat panel Akun saya. Bila ini perangkat Anda sendiri dan belum ada akun pengelola, Anda bisa membuat akun baru di layar awal — tetapi data usaha yang belum tersinkron akan ikut terhapus.')}
        <div class="gerbang__tindak">
          <button class="gb-btn gb-btn--halus" id="gbBalik">Kembali</button>
        </div>`;
      kartu.querySelector('#gbBalik').addEventListener('click', layarMasuk);
    };

    /* Layar: masuk dengan Google (opsional) */
    const layarGoogle = async () => {
      kartu.innerHTML = `
        ${kartuMerek(peran)}
        <h2>Masuk dengan Google</h2>
        <p class="gerbang__ket">Kami hanya memakai nama dan alamat surel Anda untuk mengenali akun. Tidak ada yang dikirim ke mana pun.</p>
        <div id="gbGoogleArea"></div>
        <div class="gerbang__kaki">
          <button class="gerbang__tautan" id="gbKembali">Kembali</button>
        </div>`;
      kartu.querySelector('#gbKembali').addEventListener('click', layarMasuk);
      const area = kartu.querySelector('#gbGoogleArea');
      area.innerHTML = notis('info', 'clock', 'Memuat Google…');
      try {
        await muatSkripGoogle();
        window.google.accounts.id.initialize({
          client_id: String(window.WGD_GOOGLE_CLIENT_ID).trim(),
          callback: async (res) => {
            try {
              const p = await verifikasiGoogle(res.credential);
              const email = String(p.email || '').toLowerCase();
              // Hanya akun yang sudah ditautkan ke sub/email Google ini yang
              // boleh masuk. Jangan jatuh ke akun pertama seperan: itu membuat
              // akun Google mana pun bisa membuka akun pemilik yang sudah ada.
              let akun = daftar().find((a) => a.peran === peran && a.google &&
                (a.google.sub === p.sub || String(a.google.email || '').toLowerCase() === email));
              if (!akun) {
                const dasar = (email.split('@')[0] || 'pengguna').replace(/[^a-z0-9._-]+/g, '-').slice(0, 30) || 'pengguna';
                let username = dasar;
                let n = 2;
                while (cariUsername(peran, username)) username = dasar + n++;
                akun = {
                  id: uid(), peran, username,
                  nama: p.name || email, dibuat: new Date().toISOString(),
                };
                tulisAkun(akun);
                tandaiPernahAkun(peran);
              }
              akun.nama = p.name || akun.nama;
              akun.google = { sub: p.sub, email, nama: p.name || email, foto: p.picture || '' };
              tulisAkun(akun);
              beres(akun);
            } catch (e) {
              area.innerHTML = notis('salah', 'alert', bersih(e.message || 'Google gagal diverifikasi.'));
            }
          },
        });
        area.innerHTML = '<div id="gbTombol" style="display:flex;justify-content:center"></div>';
        window.google.accounts.id.renderButton(area.querySelector('#gbTombol'), {
          theme: 'filled_black', size: 'large', shape: 'pill',
          text: 'continue_with', locale: 'id', width: 300,
        });
      } catch (e) {
        area.innerHTML = notis('salah', 'alert',
          bersih(e.message) + ' Periksa sambungan internet Anda.');
      }
    };

    layarMasuk();
  }

  /* ── Panel kelola akun (dipakai dari dalam aplikasi) ──── */
  function panelAkun(peran, saatBerubah) {
    // Pengelola boleh membuat banyak akun Pemilik, jadi akun yang ditampilkan
    // harus akun yang sedang dipakai (dari sesi), bukan akun pertama seperan.
    const akunSesi = sesiAktif(peran);
    const username = (akunSesi && akunSesi.username) || '';
    const akun = cariUsername(peran, username) || akunPeran(peran) || {};
    const g = akun.google || {};
    const pengelola = peran === 'pengelola';

    const barisAkun = (a) => `
      <div class="akun__baris" data-akun="${bersih(a.id)}">
        <div>
          <b>${bersih(a.username)}</b>
          <span>${a.peran === 'pengelola' ? 'Pengelola' : 'Pemilik Warung'}${a.nama ? ' · ' + bersih(a.nama) : ''}</span>
        </div>
        <button class="btn btn--sm btn--dgr" data-hapus="${bersih(a.id)}" title="Hapus akun">
          ${Inti.ikon('trash', '', 15)}
        </button>
      </div>`;

    const bagianKelola = pengelola ? `
      <div class="akun__bagian">
        <div class="akun__judul">Kelola akun</div>
        ${semuaAkun().map(barisAkun).join('') || '<p class="teks-biasa">Belum ada akun.</p>'}
        <form id="akTambah" novalidate style="margin-top:12px">
          <div class="gb-field">
            <label for="akBaruPeran">Jenis akun</label>
            <select id="akBaruPeran">
              <option value="pemilik">Pemilik Warung</option>
              <option value="pengelola">Pengelola</option>
            </select>
          </div>
          <div class="gb-field">
            <label for="akBaruNama">Nama pengguna</label>
            <input id="akBaruNama" autocapitalize="none" spellcheck="false" placeholder="mis. bu-tini" />
          </div>
          <div class="gb-field">
            <label for="akBaruSandi">Kata sandi</label>
            <input id="akBaruSandi" type="password" autocomplete="new-password" placeholder="Bebas, minimal 1 karakter" />
          </div>
          <div id="akTambahGalat"></div>
          <button class="btn btn--pri" type="submit" style="width:100%">
            ${Inti.ikon('plus', '', 16)} Buat akun
          </button>
        </form>
      </div>` : '';

    const m = Inti.modal({
      judul: 'Akun saya',
      isi: `
        <div class="akun__bagian">
          <div class="gb-akun">
            ${g.foto
              ? `<img class="gb-akun__foto" src="${bersih(g.foto)}" alt="" referrerpolicy="no-referrer" />`
              : `<div class="gb-akun__foto">${bersih((username || '?').trim().charAt(0).toUpperCase())}</div>`}
            <div class="gb-akun__isi">
              <b>${bersih(akun.nama || username || 'Akun')}</b>
              <span>${bersih(username || '—')}${g.email ? ' · ' + bersih(g.email) : ''}</span>
            </div>
          </div>
          <div class="akun__baris">
            <div><b>Kata sandi</b><br /><span>${akun.sandiDiubah ? 'Diubah ' + Inti.tglPendek(akun.sandiDiubah) : 'Belum dibuat'}</span></div>
          </div>
          ${akun.harusGanti ? notis('awas', 'alert',
            'Anda masih memakai kata sandi bawaan. Ganti sekarang.') : ''}
        </div>

        <div class="akun__bagian">
          <div class="akun__judul">Ganti kata sandi</div>
          <form id="akGanti" novalidate>
            <div class="gb-field">
              <label for="akLama">Kata sandi sekarang</label>
              <input id="akLama" type="password" autocomplete="current-password" />
            </div>
            <div class="gb-field">
              <label for="akBaru">Kata sandi baru</label>
              <input id="akBaru" type="password" autocomplete="new-password"
                     placeholder="Bebas, minimal 1 karakter" />
              <div class="akun__kekuatan" id="akKuat"><i></i><i></i><i></i></div>
            </div>
            <div class="gb-field">
              <label for="akUlang">Ulangi kata sandi baru</label>
              <input id="akUlang" type="password" autocomplete="new-password" />
            </div>
            <div id="akGalat"></div>
            <button class="btn btn--pri" type="submit" style="width:100%">
              ${Inti.ikon('save', '', 16)} Simpan kata sandi baru
            </button>
          </form>
        </div>

        ${bagianKelola}

        <div class="akun__bagian">
          <div class="akun__judul">Keamanan</div>
          ${notis('awas', 'alert',
            'Penjaga ini berjalan di HP Anda sendiri. Siapa pun yang bisa membuka HP ini juga bisa membuka data yang tersimpan di dalamnya. Kuncinya bukan kata sandi ini, melainkan kunci layar HP Anda.')}
          <button class="btn btn--dgr" id="akKeluar" style="width:100%">
            ${Inti.ikon('logout', '', 16)} Keluar dari akun
          </button>
        </div>`,
      aksi: '<button class="btn" data-tutup>Tutup</button>',
    });

    Inti.qa('[data-tutup]', m).forEach((b) => b.addEventListener('click', Inti.tutupModal));

    const kuat = Inti.q('#akKuat', m);
    Inti.q('#akBaru', m).addEventListener('input', (e) => {
      const n = ukurKekuatan(e.target.value);
      [...kuat.children].forEach((i, idx) => { i.className = idx < n ? 'on-' + n : ''; });
    });

    const galat = (id, p) => {
      const el = Inti.q(id, m);
      if (el) el.innerHTML = `<div class="gb-notis gb-notis--salah" style="margin-bottom:10px"><span>${Inti.ikon('alert', '', 16)}</span><span>${bersih(p)}</span></div>`;
    };

    Inti.q('#akGanti', m).addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const lama = Inti.q('#akLama', m).value;
      const baru = Inti.q('#akBaru', m).value;
      const ulang = Inti.q('#akUlang', m).value;
      if (baru !== ulang) return galat('#akGalat', 'Kedua kata sandi belum sama.');
      const b = ev.target.querySelector('button[type=submit]');
      b.disabled = true;
      let r;
      try {
        r = await gantiSandi(peran, username, lama, baru);
      } catch {
        r = { ok: false, pesan: 'Kata sandi tidak bisa diubah di perangkat ini.' };
      }
      b.disabled = false;
      if (!r.ok) return galat('#akGalat', r.pesan);
      Inti.toast('Kata sandi berhasil diganti.');
      Inti.tutupModal();
      if (saatBerubah) saatBerubah(r.akun);
    });

    const formTambah = Inti.q('#akTambah', m);
    if (formTambah) {
      formTambah.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const b = ev.target.querySelector('button[type=submit]');
        b.disabled = true;
        let r;
        try {
          r = await buatAkun({
            peran: Inti.q('#akBaruPeran', m).value,
            username: Inti.q('#akBaruNama', m).value,
            sandi: Inti.q('#akBaruSandi', m).value,
          });
        } catch {
          r = { ok: false, pesan: 'Akun tidak bisa dibuat di perangkat ini.' };
        }
        b.disabled = false;
        if (!r.ok) return galat('#akTambahGalat', r.pesan);
        Inti.toast('Akun ' + r.akun.username + ' dibuat.');
        Inti.tutupModal();
        panelAkun(peran, saatBerubah);
      });

      Inti.qa('[data-hapus]', m).forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.hapus;
          const a = semuaAkun().find((x) => x.id === id);
          const ya = await Inti.konfirmasi({
            judul: 'Hapus akun?',
            pesan: `Akun "${a ? a.username : ''}" tidak akan bisa masuk lagi. Data usaha yang sudah tercatat tidak dihapus.`,
            labelYa: 'Hapus',
            bahaya: true,
          });
          if (!ya) return;
          const r = hapusAkun(id);
          if (!r.ok) return Inti.toast(r.pesan, 'err');
          Inti.toast('Akun dihapus.');
          Inti.tutupModal();
          panelAkun(peran, saatBerubah);
        });
      });
    }

    Inti.q('#akKeluar', m).addEventListener('click', async () => {
      const ya = await Inti.konfirmasi({
        judul: 'Keluar dari akun?',
        pesan: 'Anda perlu masuk lagi untuk membuka aplikasi. Data di HP ini tidak dihapus.',
        labelYa: 'Keluar',
        bahaya: true,
      });
      if (ya) keluar(peran);
    });
  }

  /* ── Pasang gerbang pada sebuah aplikasi ──────────────── */
  async function pasang({ peran, setelahMasuk }) {
    const sesi = sesiAktif(peran);
    if (sesi) {
      const akun = cariUsername(peran, sesi.username);
      // Akun yang sudah dihapus tidak boleh lanjut memakai sesinya.
      if (akun) { setelahMasuk(akun); return; }
      localStorage.removeItem(kunciSesi(peran));
    }
    tampilkanGerbang({ peran, setelahMasuk });
  }

  return {
    pasang, panelAkun, keluar, sesiAktif,
    akunPeran, semuaAkun, buatAkun, hapusAkun, gantiSandi,
    setelNamaSandi, masukNamaSandi, periksaSandi, ukurKekuatan,
    adaClientId, belumAdaAkun,
  };
})();

if (typeof window !== 'undefined') window.Masuk = Masuk;
