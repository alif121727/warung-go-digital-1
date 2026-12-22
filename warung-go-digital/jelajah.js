/* ══════════════════════════════════════════════════════════
   jelajah.js — direktori warung publik.

   Sumber data: menu/index.json (manifest berkas menu terbit).
   Tidak ada data contoh bawaan: bila manifest kosong, tampilkan
   empty state yang jujur. Kartu hanya memuat bidang yang ada.
   ══════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const elDaftar = document.getElementById('daftar');
  const elKosong = document.getElementById('kosong');
  const elChips = document.getElementById('chips');
  const elCari = document.getElementById('cari');
  const elHitung = document.getElementById('hitung');
  const elJumlah = document.getElementById('jumlahWarung');

  const LAYANAN = { makan: 'Makan di tempat', bungkus: 'Bawa pulang', antar: 'Antar' };
  let semua = [];
  let kategori = 'Semua';
  let kata = '';

  const teks = (v, maks) => String(v ?? '').trim().slice(0, maks);
  const daftarLayanan = (w) => (Array.isArray(w.layanan) ? w.layanan : [])
    .filter((x) => LAYANAN[x]).slice(0, 3);

  // Status buka dihitung dari jam lokal perangkat. Tanpa jam, jangan mengarang.
  const statusBuka = (w) => {
    const jam = w.jam || {};
    const cocok = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(jam.buka || '')) &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(String(jam.tutup || ''));
    if (!cocok) return null;
    const kini = new Date();
    const menit = kini.getHours() * 60 + kini.getMinutes();
    const ke = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
    const buka = ke(jam.buka);
    const tutup = ke(jam.tutup);
    const terbuka = tutup >= buka ? menit >= buka && menit < tutup : menit >= buka || menit < tutup;
    return { terbuka, buka: jam.buka, tutup: jam.tutup };
  };

  const kartu = (w) => {
    const st = statusBuka(w);
    const layanan = daftarLayanan(w);
    const badge = st
      ? `<span class="pill ${st.terbuka ? 'pill--buka' : 'pill--tutup'}">${st.terbuka ? 'Buka' : 'Tutup'} · ${esc(st.buka)}–${esc(st.tutup)}</span>`
      : '<span class="pill">Jam belum diisi</span>';
    return `<a class="kartu" href="app/menu.html?w=${encodeURIComponent(w.id)}">
      <div class="kartu__atas">
        <div>
          <div class="kartu__kategori">${esc(w.kategori || 'Warung')}</div>
          <div class="kartu__nama">${esc(w.nama)}</div>
        </div>
      </div>
      ${w.alamat ? `<div class="kartu__alamat">${esc(w.alamat)}</div>` : ''}
      <div class="kartu__bawah">
        ${badge}
        ${layanan.map((x) => `<span class="pill">${esc(LAYANAN[x])}</span>`).join('')}
        ${w.demo === true ? '<span class="pill">Contoh</span>' : ''}
        <span class="kartu__menu">Lihat menu →</span>
      </div>
    </a>`;
  };

  const kosong = (cari) => {
    if (!semua.length) {
      elKosong.innerHTML = `<div class="kosong">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11a1 1 0 001 1h14a1 1 0 001-1V9"/><path d="M9 22V12h6v10"/></svg>
        <h3>Belum ada warung yang menerbitkan menu</h3>
        <p>Direktori ini hanya menampilkan warung yang sudah menekan <b>Terbitkan menu</b> di aplikasi Pemilik. Belum ada data contoh yang dipasang sebagai warung nyata.</p>
        <div class="kosong__aksi">
          <a class="btn btn--amber btn--sm" href="index.html#kontak">Daftarkan warung</a>
          <a class="btn btn--ghost btn--sm" href="index.html#cara">Lihat cara kerjanya</a>
        </div>
      </div>`;
      return;
    }
    elKosong.innerHTML = `<div class="kosong">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <h3>Tidak ada warung yang cocok</h3>
      <p>Coba kata lain${cari ? ` dari “${esc(cari)}”` : ''}, atau pilih kategori Semua.</p>
      <div class="kosong__aksi"><button class="btn btn--ghost btn--sm" id="bersihkan">Bersihkan saringan</button></div>
    </div>`;
    const b = document.getElementById('bersihkan');
    if (b) b.addEventListener('click', () => {
      kata = ''; kategori = 'Semua'; elCari.value = '';
      gambarChips(); gambar();
    });
  };

  const gambar = () => {
    const q = kata.toLowerCase();
    const hasil = semua.filter((w) => {
      if (kategori !== 'Semua' && (w.kategori || 'Lainnya') !== kategori) return false;
      if (!q) return true;
      return [w.nama, w.kategori, w.alamat].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
    elDaftar.innerHTML = hasil.map(kartu).join('');
    elKosong.innerHTML = '';
    if (!hasil.length) kosong(kata);
    elHitung.textContent = hasil.length + ' warung';
    elJumlah.textContent = semua.length;
  };

  const gambarChips = () => {
    const kategoriSemua = [...new Set(semua.map((w) => w.kategori || 'Lainnya'))].sort();
    const daftar = ['Semua', ...kategoriSemua];
    elChips.innerHTML = daftar.map((k) =>
      `<button class="chip ${k === kategori ? 'on' : ''}" data-kategori="${esc(k)}" aria-pressed="${k === kategori}">${esc(k)}</button>`
    ).join('');
    elChips.querySelectorAll('[data-kategori]').forEach((b) =>
      b.addEventListener('click', () => {
        kategori = b.dataset.kategori;
        gambarChips();
        gambar();
      }));
  };

  const bersihkan = (w) => ({
    id: teks(w && w.id, 40),
    nama: teks(w && w.nama, 60),
    kategori: teks(w && w.kategori, 40),
    alamat: teks(w && w.alamat, 120),
    layanan: Array.isArray(w && w.layanan) ? w.layanan : [],
    jam: w && w.jam && typeof w.jam === 'object' ? { buka: teks(w.jam.buka, 5), tutup: teks(w.jam.tutup, 5) } : null,
    demo: Boolean(w && w.demo),
  });

  elCari.addEventListener('input', () => { kata = elCari.value.trim(); gambar(); });
  document.getElementById('keCari').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('direktori').scrollIntoView({ behavior: 'smooth', block: 'start' });
    elCari.focus({ preventScroll: true });
  });

  (async () => {
    try {
      const r = await fetch('menu/index.json', { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        semua = (Array.isArray(j.warung) ? j.warung : [])
          .map(bersihkan).filter((w) => w.id && w.nama);
      }
    } catch (e) { /* offline atau manifest belum ada: empty state */ }
    gambarChips();
    gambar();
  })();
})();
