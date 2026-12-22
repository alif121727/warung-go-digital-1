(() => {
  'use strict';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const jam = (iso) => {
    try { return new Date(iso).toLocaleString('id-ID'); } catch (e) { return '-'; }
  };

  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const q = new URLSearchParams(location.search);
  const id = hash.get('id') || '';
  const token = hash.get('token') || '';
  const server = hash.get('server') || '';
  const tenant = hash.get('tenant') || '';
  const namaWarung = hash.get('wn') || '';
  const warungId = q.get('w') || '';

  const elKartu = document.getElementById('kartu');
  const elBalik = document.getElementById('menuBalik');
  if (warungId) {
    elBalik.href = 'menu.html?w=' + encodeURIComponent(warungId);
    elBalik.hidden = false;
  }

  const labelStatus = (s) => ({
    menunggu: 'Menunggu konfirmasi warung',
    'dibayar-klaim': 'Menunggu warung memastikan pembayaran',
    lunas: 'Lunas — pesanan diproses',
    batal: 'Dibatalkan warung',
  })[s] || 'Status tidak dikenali';

  const labelLayanan = (s) => ({
    makan: 'Makan di tempat',
    bungkus: 'Bawa pulang',
    antar: 'Diantar (konfirmasi warung)',
  })[s] || 'Makan di tempat';

  const galat = (judul, teks) => {
    elKartu.innerHTML = `
      <div class="kosong">
        <h2>${esc(judul)}</h2>
        <p>${esc(teks)}</p>
      </div>
      <div class="aksi"><button class="tombol tombol--amber" id="perbarui">Coba lagi</button></div>`;
    const b = document.getElementById('perbarui');
    if (b) b.addEventListener('click', () => muat(true));
  };

  const gambar = (p) => {
    const item = Array.isArray(p.item) ? p.item : [];
    const badge = p.status || 'menunggu';
    elKartu.innerHTML = `
      <div class="judul-kecil">Status pesanan</div>
      <h1>${esc(namaWarung || 'Pesanan Anda')}</h1>
      <div class="sub">Pesanan #${esc(String(p.id || id).slice(-6).toUpperCase())}</div>
      <div class="badge badge--${esc(badge)}" id="statusBadge">${esc(labelStatus(badge))}</div>

      <div class="ringkas">
        <div><span>Total</span><b id="statusTotal">${rupiah(p.total)}</b></div>
        <div><span>Cara ambil</span><b>${esc(labelLayanan(p.layanan))}</b></div>
        <div><span>Dibuat</span><b>${esc(jam(p.dibuat))}</b></div>
        <div><span>Batas bayar</span><b>${esc(jam(p.batas))}</b></div>
      </div>

      <div class="daftar">
        ${item.map((i) => `
          <div class="baris">
            <div>${esc(i.nama)}<small>${rupiah(i.harga)} × ${Math.max(1, Number(i.jumlah) || 1)}</small></div>
            <b>${rupiah((Number(i.harga) || 0) * Math.max(1, Number(i.jumlah) || 1))}</b>
          </div>`).join('') || '<div class="baris"><div>Rincian item tidak tersedia</div></div>'}
      </div>
      <div class="total"><span>Total</span><b>${rupiah(p.total)}</b></div>

      ${p.status === 'batal' ? '<div class="notis notis--merah">Pesanan ini dibatalkan oleh warung. Hubungi warung bila sudah membayar.</div>' : ''}
      ${p.status === 'menunggu' && p.batas && new Date(p.batas).getTime() < Date.now() ? '<div class="notis notis--kuning">Batas bayar sudah lewat. Hubungi warung untuk memastikan pesanan Anda.</div>' : ''}

      <div class="aksi">
        <button class="tombol tombol--amber" id="perbarui">Perbarui status</button>
        ${warungId ? `<a class="tombol" href="menu.html?w=${encodeURIComponent(warungId)}">Lihat menu</a>` : ''}
      </div>
      <p class="catatan" id="statusDiperbarui">Diperbarui ${esc(new Date().toLocaleTimeString('id-ID'))} · otomatis tiap 30 detik</p>`;
    const b = document.getElementById('perbarui');
    if (b) b.addEventListener('click', () => muat(true));
  };

  let sedang = false;
  const muat = async (tampilMemuat) => {
    if (sedang) return;
    sedang = true;
    if (tampilMemuat) {
      const b = document.getElementById('perbarui');
      if (b) { b.disabled = true; b.textContent = 'Memeriksa…'; }
    }
    try {
      const p = await Pesanan.statusDi({ server, tenant, id, token });
      if (!p) throw new Error('Pesanan tidak ditemukan.');
      gambar(p);
    } catch (e) {
      const pesan = String(e && e.message || '');
      if (/404|tidak ditemukan/i.test(pesan)) {
        galat('Pesanan tidak ditemukan', 'Tautan mungkin salah, kedaluwarsa, atau tokennya tidak cocok.');
      } else {
        galat('Belum bisa memuat status', 'Server sedang tidak bisa dihubungi. Periksa sambungan lalu coba lagi.');
      }
    } finally {
      sedang = false;
    }
  };

  if (!id || !token || !server) {
    galat('Tautan status tidak lengkap', 'Buka tautan status dari halaman pesanan di menu warung.');
  } else {
    muat(true);
    setInterval(() => { if (!document.hidden) muat(false); }, 30000);
  }
})();
