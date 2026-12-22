/* ══════════════════════════════════════════════════════════
   menu.js — halaman menu publik (dibuka pelanggan lewat QR).

   Satu pindai membuka tiga hal:
     1. Menu      — semua makanan & minuman, paling laris di atas.
     2. Nilai     — beri bintang per hidangan + peta warung.
     3. Bayar     — keranjang, total, tujuan bayar, lalu kirim pesanan.

   Sumber data, berurutan: berkas terbit menu/<id>.json, server sinkron,
   lalu data lokal (untuk pengembangan di satu HP).
   ══════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const q = new URLSearchParams(location.search);
  const id = q.get('w');

  // QR dari Panel Mitra membawa server/tenant. Simpan lebih dulu supaya
  // pesanan tetap terkirim meski berkas menu statis tidak memuatnya.
  try {
    const alamat = q.get('server');
    if (alamat) {
      const u = new URL(alamat);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        localStorage.setItem('wgd-menu-server', alamat.replace(/\/+$/, ''));
      }
    }
    const tenant = q.get('tenant');
    if (tenant) localStorage.setItem('wgd-menu-tenant', tenant.trim());
  } catch (e) { /* localStorage/URL tidak tersedia */ }

  const elNama = document.getElementById('nama');
  const elMeta = document.getElementById('meta');
  const elBadges = document.getElementById('badges');
  const elIsi = document.getElementById('isiMenu');
  const elNilai = document.getElementById('tabNilai');
  const elBayar = document.getElementById('tabBayar');
  const btnPesan = document.getElementById('waPesan');
  const btnMaps = document.getElementById('waMaps');
  const btnFloat = document.getElementById('waFloat');
  const elTabMenu = document.getElementById('tabMenu');
  const elTabbar = document.getElementById('tabbar');
  const elKeranjangbar = document.getElementById('keranjangbar');
  const elKbJumlah = document.getElementById('kbJumlah');
  const elKbTotal = document.getElementById('kbTotal');
  const elNKeranjang = document.getElementById('nKeranjang');
  const elCari = document.getElementById('cariMenu');
  const elSaring = document.getElementById('saringKategori');

  const KUNCI_NILAI = 'wgd-nilai-v1';
  const KUNCI_BAYAR = 'wgd-bayar-v1';
  const KUNCI_KERANJANG = 'wgd-keranjang-v1';

  let data = null;
  let keranjang = {}; // { namaMenu: jumlah }
  let tabAktif = 'menu';
  let cariMenu = '';
  let kategoriMenu = 'Semua';

  const bacaJSON = (k, cadangan) => {
    try { return JSON.parse(localStorage.getItem(k) || 'null') || cadangan; }
    catch (e) { return cadangan; }
  };
  const tulisJSON = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* abaikan */ }
  };

  const sembunyikanTombol = () => {
    btnPesan.style.display = 'none';
    btnMaps.style.display = 'none';
    btnFloat.style.display = 'none';
  };

  const pesanKosong = (judul, teks) => {
    elNama.textContent = judul;
    elMeta.textContent = teks;
    elIsi.innerHTML = `
      <div class="kosong">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11a1 1 0 001 1h14a1 1 0 001-1V9"/></svg>
        <h3>Menu tidak tersedia</h3>
        <p>${esc(teks)}</p>
      </div>`;
    sembunyikanTombol();
    elTabbar.hidden = true;
    elKeranjangbar.hidden = true;
  };

  /* ── Sumber data menu ─────────────────────────────────── */
  const muatBerkasTerbit = async () => {
    const url = new URL('../menu/' + encodeURIComponent(id) + '.json', location.href);
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  };

  const muatServerSinkron = async () => {
    const meta = document.querySelector('meta[name="wgd-menu-server"]');
    const alamat = ((meta && meta.content.trim()) ||
      localStorage.getItem('wgd-menu-server') || '').replace(/\/+$/, '');
    if (!alamat) throw new Error('server belum diatur');
    const tenant = String(localStorage.getItem('wgd-menu-tenant') || '').trim();
    const jalur = tenant
      ? '/api/v1/tenant/' + encodeURIComponent(tenant) + '/menu?id=' + encodeURIComponent(id)
      : '/api/menu?id=' + encodeURIComponent(id);
    const r = await fetch(alamat + jalur, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  };

  // Data etalase bisa datang dari berkas/Server yang diunggah pemilik. Jangan
  // pernah memercayainya sebagai HTML atau URL: `javascript:` pada tautan
  // pembayaran akan berjalan di halaman pelanggan bila tidak disaring.
  const tautanAman = (u) => {
    const s = String(u || '').trim();
    return /^https?:\/\//i.test(s) ? s : '';
  };
  const nomorAman = (n) => String(n || '').replace(/[^0-9]/g, '').slice(0, 18);

  const muatLokal = () => {
    if (typeof Store === 'undefined') throw new Error('tidak ada data lokal');
    Store.load();
    const w = Store.find('warung', id);
    if (!w) throw new Error('warung tidak ada di perangkat ini');
    return {
      wgd: 2, jenis: 'menu-publik',
      warung: {
        id: w.id, nama: w.nama, pemilik: w.pemilik, wa: w.wa, alamat: w.alamat,
        kategori: w.kategori, placeId: w.placeId, rating: w.ratingMaps, ulasan: w.jumlahUlasan,
      },
      menu: w.menu.map((m) => ({ nama: m.nama, harga: m.harga, kategori: m.kategori, ket: m.ket || '', foto: m.foto || null })),
    };
  };

  /* ── Nilai (penilaian) ────────────────────────────────── */
  // Penilaian pelanggan disimpan di HP ini. Bila berkas terbit memuat
  // ringkasan penilaian, ringkasan itu ditampilkan sebagai nilai umum.
  const nilaiSaya = () => bacaJSON(KUNCI_NILAI, {})[id] || {};
  const simpanNilai = (namaMenu, bintang) => {
    const semua = bacaJSON(KUNCI_NILAI, {});
    semua[id] = semua[id] || {};
    semua[id][namaMenu] = { bintang, waktu: new Date().toISOString() };
    tulisJSON(KUNCI_NILAI, semua);
  };
  const nilaiUmum = (namaMenu) => {
    const daftar = (data && data.nilai && data.nilai[namaMenu]) || null;
    return daftar && daftar.rata ? daftar : null;
  };

  /* ── Tab ──────────────────────────────────────────────── */
  const pindahTab = (t) => {
    tabAktif = t;
    // Tab yang isinya bergantung keadaan (keranjang, nilai) harus digambar
    // ulang saat dibuka — kalau tidak, ia menampilkan versi lama.
    if (t === 'bayar') gambarBayar();
    else if (t === 'nilai') gambarNilai();
    elTabMenu.hidden = t !== 'menu';
    elNilai.hidden = t !== 'nilai';
    elBayar.hidden = t !== 'bayar';
    Array.from(elTabbar.querySelectorAll('[data-tab]')).forEach((b) =>
      b.classList.toggle('on', b.dataset.tab === t)
    );
    btnFloat.style.display = t === 'menu' ? '' : 'none';
    segarkanKeranjang();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* ── Keranjang ────────────────────────────────────────── */
  const jumlahKeranjang = () => Object.values(keranjang).reduce((s, n) => s + n, 0);
  const totalKeranjang = () => {
    const harga = new Map((data.menu || []).map((m) => [m.nama, Number(m.harga) || 0]));
    return Object.entries(keranjang).reduce((s, [nama, n]) => s + (harga.get(nama) || 0) * n, 0);
  };

  const segarkanKeranjang = () => {
    const n = jumlahKeranjang();
    // Di tab Bayar keranjang sudah tampil sebagai daftar pesanan; bilah
    // mengambang akan menutupi formulir nama/layanan.
    elKeranjangbar.hidden = n === 0 || tabAktif === 'bayar';
    elNKeranjang.hidden = n === 0;
    elNKeranjang.textContent = n;
    elKbJumlah.textContent = n + ' item';
    elKbTotal.textContent = rupiah(totalKeranjang());
  };

  // Keranjang disimpan per warung di HP pelanggan, supaya tidak hilang saat
  // halaman dimuat ulang. Nama menu yang sudah tidak ada dibuang saat dibaca.
  const muatKeranjang = () => {
    const semua = bacaJSON(KUNCI_KERANJANG, {});
    const isi = (semua && semua[id]) || {};
    const namaSah = new Set((data.menu || []).map((m) => m.nama));
    keranjang = {};
    for (const [nama, n] of Object.entries(isi)) {
      const j = Math.max(0, Math.min(99, Number(n) || 0));
      if (namaSah.has(nama) && j > 0) keranjang[nama] = j;
    }
  };

  const simpanKeranjang = () => {
    const semua = bacaJSON(KUNCI_KERANJANG, {});
    semua[id] = keranjang;
    tulisJSON(KUNCI_KERANJANG, semua);
  };

  const ubahJumlah = (nama, delta) => {
    const n = (keranjang[nama] || 0) + delta;
    if (n <= 0) delete keranjang[nama]; else keranjang[nama] = n;
    simpanKeranjang();
    segarkanKeranjang();
    gambarMenu();
    if (tabAktif === 'bayar') gambarBayar();
  };

  /* ── Gambar: daftar menu ──────────────────────────────── */
  const ikonGambar = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="9" r="1.8"/><path d="M21 16l-5-5-8 8"/></svg>`;

  const larisDari = (m) => Number(m.laris) || 0;

  const tombolTambah = (m) => {
    const n = keranjang[m.nama] || 0;
    if (!n) return `<button class="tambah" data-tambah="${esc(m.nama)}" aria-label="Tambah ${esc(m.nama)}">+</button>`;
    return `<div class="atur">
        <button data-kurang="${esc(m.nama)}" aria-label="Kurangi">−</button>
        <span>${n}</span>
        <button data-tambah="${esc(m.nama)}" aria-label="Tambah">+</button>
      </div>`;
  };

  const gambarSaring = () => {
    const kategori = [...new Set((data.menu || []).map((m) => m.kategori || 'Menu'))].sort();
    const daftar = ['Semua', ...kategori];
    elSaring.innerHTML = daftar.map((k) =>
      `<button data-kategori="${esc(k)}" class="${k === kategoriMenu ? 'on' : ''}" aria-pressed="${k === kategoriMenu}">${esc(k)}</button>`
    ).join('');
    elSaring.querySelectorAll('[data-kategori]').forEach((b) =>
      b.addEventListener('click', () => {
        kategoriMenu = b.dataset.kategori;
        gambarMenu();
      }));
  };

  const gambarMenu = () => {
    const w = data.warung || {};
    const semuaItem = data.menu || [];
    const waBase = nomorAman(w.wa) ? 'https://wa.me/' + nomorAman(w.wa) : '';

    const q = cariMenu.toLowerCase();
    const daftar = semuaItem.filter((m) => {
      if (kategoriMenu !== 'Semua' && (m.kategori || 'Menu') !== kategoriMenu) return false;
      if (!q) return true;
      return [m.nama, m.ket, m.kategori].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
    const menyaring = Boolean(q) || kategoriMenu !== 'Semua';

    // Semua item diurutkan: paling laris di atas.
    const urut = [...daftar].sort((a, b) => larisDari(b) - larisDari(a));
    const terlaris = menyaring ? [] : urut.filter((m) => larisDari(m) > 0).slice(0, 5);

    const kartuLaris = (m, i) => `
      <div class="laris__kartu ${i === 0 ? 'laris__kartu--juara' : ''}">
        ${i === 0 ? '<span class="laris__pita">PALING LARIS</span>' : ''}
        <div class="laris__gambar">${m.foto ? `<img src="${esc(m.foto)}" alt="${esc(m.nama)}" loading="lazy">` : ikonGambar}</div>
        <div class="laris__nama">${esc(m.nama)}</div>
        <div class="laris__kaki">
          <span class="laris__harga">${rupiah(m.harga)}</span>
          ${larisDari(m) ? `<span class="laris__jual">${larisDari(m)}× terjual</span>` : ''}
        </div>
        ${tombolTambah(m)}
      </div>`;

    const kelompok = {};
    for (const m of urut) (kelompok[m.kategori || 'Menu'] = kelompok[m.kategori || 'Menu'] || []).push(m);

    let n = 0;
    elIsi.innerHTML = `
      ${terlaris.length ? `
        <div class="judul"><h2>Paling Laris</h2><span>${terlaris.length} favorit</span></div>
        <div class="laris">${terlaris.map(kartuLaris).join('')}</div>` : ''}
      ${!urut.length ? `
        <div class="saring__kosong">
          Tidak ada menu yang cocok${q ? ` dengan “${esc(cariMenu)}”` : ''}.
          <button class="btn btn--ink" style="margin-top:10px" id="bersihSaring">Bersihkan saringan</button>
        </div>` : ''}
      ${Object.entries(kelompok).map(([kategori, items]) => `
        <div class="judul"><h2>${esc(kategori)}</h2><span>${items.length} item</span></div>
        ${items.map((m) => {
          const pesan = waBase
            ? encodeURIComponent(`Halo ${w.pemilik || w.nama}, saya mau pesan *${m.nama}* (${rupiah(m.harga)}) dari ${w.nama}.`)
            : '';
          const geser = (n++ * 40);
          const nb = nilaiSaya()[m.nama];
          return `
            <div class="item" style="animation-delay:${geser}ms">
              <div class="item__gambar">${m.foto ? `<img src="${esc(m.foto)}" alt="${esc(m.nama)}" loading="lazy">` : ikonGambar}</div>
              <div class="item__isi">
                <div class="item__nama">${esc(m.nama)} ${larisDari(m) ? `<span class="laris__jual">· ${larisDari(m)}× terjual</span>` : ''}</div>
                <div class="item__ket">${esc(m.ket || 'Dibuat segar saat dipesan')}</div>
                ${nb ? `<div class="laris__jual">Nilai Anda: ${'★'.repeat(nb.bintang)}</div>` : ''}
              </div>
              <div class="item__kanan">
                <div class="item__harga">${rupiah(m.harga)}</div>
                <div style="display:flex;align-items:center;gap:7px;margin-top:7px">
                  ${tombolTambah(m)}
                  ${waBase ? `<a class="item__pesan" href="${waBase}?text=${pesan}" target="_blank" rel="noopener">WA</a>` : ''}
                </div>
              </div>
            </div>`;
        }).join('')}
      `).join('')}`;

    elIsi.querySelectorAll('[data-tambah]').forEach((b) =>
      b.addEventListener('click', () => ubahJumlah(b.dataset.tambah, 1)));
    elIsi.querySelectorAll('[data-kurang]').forEach((b) =>
      b.addEventListener('click', () => ubahJumlah(b.dataset.kurang, -1)));
    const bersih = document.getElementById('bersihSaring');
    if (bersih) bersih.addEventListener('click', () => {
      cariMenu = ''; kategoriMenu = 'Semua'; elCari.value = '';
      gambarMenu();
    });
    gambarSaring();
    segarkanKeranjang();
  };

  /* ── Gambar: tab Nilai ────────────────────────────────── */
  const gambarNilai = () => {
    const w = data.warung || {};
    const daftar = data.menu || [];
    const saya = nilaiSaya();

    const petaAlamat = w.placeId
      ? 'https://www.google.com/maps/place/?q=place_id:' + encodeURIComponent(w.placeId)
      : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([w.nama, w.alamat].filter(Boolean).join(' '));

    const bintangKartu = (m) => {
      const nb = saya[m.nama] ? saya[m.nama].bintang : 0;
      const umum = nilaiUmum(m.nama);
      return `
        <div class="nilai__kartu">
          <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
            <div>
              <div class="item__nama">${esc(m.nama)}</div>
              <div class="item__ket">${umum ? `Nilai umum ${umum.rata.toFixed(1)} dari ${umum.jumlah} penilaian` : 'Belum ada penilaian umum'}</div>
            </div>
            <div class="bintang" data-bintang="${esc(m.nama)}">
              ${[1, 2, 3, 4, 5].map((i) => `<button data-n="${i}" class="${i <= nb ? 'on' : ''}" aria-label="Beri ${i} bintang">★</button>`).join('')}
            </div>
          </div>
        </div>`;
    };

    elNilai.innerHTML = `
      <div class="kartu" style="margin-top:22px">
        <div style="display:flex;gap:16px;align-items:center">
          <div>
            <div class="rata">${Number(w.rating || 0).toFixed(1)}</div>
            <div class="laris__jual">${w.ulasan || 0} ulasan Google</div>
          </div>
          <div style="flex:1">
            <div class="item__nama">${esc(w.nama || 'Warung')}</div>
            <div class="item__ket">${esc(w.alamat || '')}</div>
            <a class="btn btn--ink" style="margin-top:10px;min-width:0" href="${petaAlamat}" target="_blank" rel="noopener">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-5.5 7-11a7 7 0 10-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>
              Buka di Google Maps
            </a>
          </div>
        </div>
      </div>
      <div class="judul"><h2>Nilai makanan &amp; minuman</h2><span>${daftar.length} item</span></div>
      <div class="notis notis--biru">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>
        <span>Beri bintang untuk hidangan yang Anda coba. Penilaian Anda tersimpan di HP ini.</span>
      </div>
      ${daftar.map(bintangKartu).join('')}`;

    elNilai.querySelectorAll('[data-bintang]').forEach((wadah) => {
      const namaMenu = wadah.dataset.bintang;
      wadah.querySelectorAll('button').forEach((b) =>
        b.addEventListener('click', () => {
          simpanNilai(namaMenu, Number(b.dataset.n));
          gambarNilai();
          gambarMenu();
        }));
    });
  };

  /* ── Gambar: tab Bayar ────────────────────────────────── */
  const tujuanBayar = () => {
    const b = (data.warung && data.warung.bayar) || null;
    if (!b) return null;
    const bersih = {
      bank: b.bank || '',
      nomor: b.nomor || '',
      atasNama: b.atasNama || '',
      tautan: tautanAman(b.tautan),
      qris: typeof b.qris === 'string' && b.qris.startsWith('data:image/') ? b.qris : '',
    };
    return bersih.nomor || bersih.qris || bersih.tautan ? bersih : null;
  };

  const labelStatusPesanan = (s, terkirim) => {
    if (terkirim === false) return 'Belum terkirim — sambungkan server';
    return ({
      menunggu: 'Menunggu konfirmasi warung',
      'dibayar-klaim': 'Menunggu warung memastikan pembayaran',
      lunas: 'Lunas — pesanan diproses',
      batal: 'Dibatalkan warung',
    })[s] || 'Status tidak dikenali';
  };

  const kartuStatusPesanan = () => {
    const daftar = Pesanan.daftarSaya(id);
    if (!daftar.length) return '';
    const namaWarung = (data.warung && data.warung.nama) || '';
    return `
      <div class="kartu" style="margin-top:22px" id="kartuStatus">
        <div class="judul" style="margin-top:0"><h2>Pesanan saya</h2><span>${daftar.length} terakhir</span></div>
        ${daftar.map((p) => {
          const tautan = Pesanan.tautanStatus(p, { warungNama: namaWarung });
          return `
          <div class="statusbaris" data-statusid="${esc(p.id)}">
            <div class="statusbaris__isi">
              <div class="statusbaris__atas"><b>#${esc(String(p.id).slice(-6).toUpperCase())}</b><span>${rupiah(Number(p.total) || 0)}</span></div>
              <div class="statusbaris__sub">${new Date(p.dibuat || Date.now()).toLocaleString('id-ID')}</div>
              <div class="statuslabel statuslabel--${esc(p.status || 'menunggu')}">${esc(labelStatusPesanan(p.status, p.terkirim))}</div>
            </div>
            <div class="statusbaris__aksi">
              <button class="statusbaris__cek" data-cekstatus="${esc(p.id)}" aria-label="Perbarui status pesanan">Perbarui</button>
              ${tautan ? `<a class="statusbaris__cek" href="${esc(tautan)}" target="_blank" rel="noopener">Buka</a>
              <button class="statusbaris__cek" data-tautan="${esc(tautan)}" aria-label="Salin tautan status">Salin</button>` : ''}
            </div>
          </div>`;
        }).join('')}
      </div>`;
  };

  const salinTeks = async (teks) => {
    try { await navigator.clipboard.writeText(teks); return true; }
    catch (e) {
      try {
        const ta = document.createElement('textarea');
        ta.value = teks; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy'); ta.remove();
        return ok;
      } catch (e2) { return false; }
    }
  };

  const pasangStatus = () => {
    elBayar.querySelectorAll('[data-tautan]').forEach((b) =>
      b.addEventListener('click', async () => {
        const ok = await salinTeks(b.dataset.tautan);
        elBayar.insertAdjacentHTML('afterbegin', ok
          ? '<div class="notis notis--hijau" style="margin-top:22px">Tautan status disalin. Siapa pun yang memegang tautan bisa melihat status pesanan ini.</div>'
          : '<div class="notis notis--kuning" style="margin-top:22px">Tautan tidak bisa disalin otomatis. Tekan Buka lalu salin alamat dari peramban.</div>');
      }));
    elBayar.querySelectorAll('[data-cekstatus]').forEach((b) =>
      b.addEventListener('click', async () => {
        const idPesanan = b.dataset.cekstatus;
        const entri = Pesanan.daftarSaya(id).find((x) => x.id === idPesanan);
        if (!entri || !entri.token) return;
        b.disabled = true;
        b.textContent = 'Memeriksa…';
        try {
          const hasil = await Pesanan.status(entri.id, entri.token);
          if (hasil) {
            Pesanan.perbaruiSaya(id, entri.id, { status: hasil.status, terkirim: true });
            gambarBayar();
            elBayar.insertAdjacentHTML('afterbegin', '<div class="notis notis--hijau" style="margin-top:22px">Status pesanan diperbarui.</div>');
          } else {
            b.disabled = false;
            b.textContent = 'Perbarui';
          }
        } catch (e) {
          b.disabled = false;
          b.textContent = 'Perbarui';
          elBayar.insertAdjacentHTML('afterbegin', '<div class="notis notis--kuning" style="margin-top:22px">Status belum bisa diperbarui. Coba lagi saat tersambung.</div>');
        }
      }));
  };

  const gambarBayar = () => {
    const w = data.warung || {};
    const isiKeranjang = Object.entries(keranjang);

    if (!isiKeranjang.length) {
      elBayar.innerHTML = `
        <div class="kartu" style="margin-top:22px">
          <div class="kosong" style="padding:34px 10px">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.4a1.6 1.6 0 001.6 1.3h8.6a1.6 1.6 0 001.6-1.3L21 7H6"/></svg>
            <h3>Keranjang masih kosong</h3>
            <p>Pilih makanan atau minuman di tab Menu, lalu tekan tombol +.</p>
          </div>
          <button class="btn btn--ink" style="width:100%" id="keMenu">Lihat menu</button>
        </div>
        ${kartuStatusPesanan()}`;
      const km = document.getElementById('keMenu');
      if (km) km.addEventListener('click', () => pindahTab('menu'));
      pasangStatus();
      return;
    }

    const harga = new Map((data.menu || []).map((m) => [m.nama, Number(m.harga) || 0]));
    const total = totalKeranjang();
    const t = tujuanBayar();
    const tersimpan = bacaJSON(KUNCI_BAYAR, {})[id] || null;
    const layananWarung = Array.isArray(w.layanan) && w.layanan.length
      ? w.layanan.filter((x) => ['makan', 'bungkus', 'antar'].includes(x))
      : ['makan', 'bungkus'];
    const labelLayanan = { makan: 'Makan di tempat', bungkus: 'Bawa pulang', antar: 'Diantar (konfirmasi warung)' };

    elBayar.innerHTML = `
      <div class="kartu" style="margin-top:22px">
        <div class="judul" style="margin-top:0"><h2>Pesanan Anda</h2><span>${jumlahKeranjang()} item</span></div>
        ${isiKeranjang.map(([nama, n]) => `
          <div class="kbaris">
            <div class="kbaris__isi">
              <div class="kbaris__nama">${esc(nama)}</div>
              <div class="kbaris__sub">${rupiah(harga.get(nama) || 0)} × ${n}</div>
            </div>
            <div class="atur">
              <button data-kurang="${esc(nama)}" aria-label="Kurangi">−</button>
              <span>${n}</span>
              <button data-tambah="${esc(nama)}" aria-label="Tambah">+</button>
            </div>
            <div class="mono" style="font-weight:700;min-width:74px;text-align:right">${rupiah((harga.get(nama) || 0) * n)}</div>
          </div>`).join('')}
        <div class="total">
          <span class="total__label">Total</span>
          <span class="total__nilai">${rupiah(total)}</span>
        </div>

        <div class="bidang" style="margin-top:16px">
          <label for="namaPelanggan">Nama Anda (untuk pesanan)</label>
          <input id="namaPelanggan" placeholder="mis. Rina" maxlength="40" autocomplete="name">
        </div>
        <div class="bidang">
          <label for="mejaPelanggan">Nomor meja / keterangan</label>
          <input id="mejaPelanggan" placeholder="mis. Meja 3" maxlength="20">
        </div>
        <div class="bidang">
          <label for="layananPelanggan">Cara ambil pesanan</label>
          <select id="layananPelanggan">
            ${layananWarung.map((x) => `<option value="${esc(x)}">${esc(labelLayanan[x] || x)}</option>`).join('')}
          </select>
        </div>
        <div class="bidang">
          <label for="catatanPelanggan">Catatan (opsional)</label>
          <input id="catatanPelanggan" placeholder="mis. tidak pakai pedas" maxlength="200">
        </div>

        ${t ? `
          <div class="bayar__tujuan">
            <div style="font-weight:700;font-size:13px;margin-bottom:8px">Bayar ke</div>
            ${t.bank ? `<div class="baris"><span>${esc(t.bank)}</span><b>${esc(t.nomor || '')}</b></div>` : ''}
            ${!t.bank && t.nomor ? `<div class="baris"><span>Nomor</span><b>${esc(t.nomor)}</b></div>` : ''}
            ${t.atasNama ? `<div class="baris"><span>Atas nama</span><b>${esc(t.atasNama)}</b></div>` : ''}
            ${t.qris ? `<div style="margin-top:10px;text-align:center"><img src="${esc(t.qris)}" alt="QRIS" style="max-width:210px;width:100%;border-radius:12px"></div>` : ''}
            ${tautanAman(t.tautan) ? `<div style="margin-top:10px"><a class="btn btn--ink" style="width:100%" href="${esc(tautanAman(t.tautan))}" target="_blank" rel="noopener">Buka tautan pembayaran</a></div>` : ''}
          </div>` : `
          <div class="notis notis--kuning">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/></svg>
            <span>Warung belum mencantumkan nomor pembayaran. Bayar langsung di kasir, lalu tekan tombol di bawah supaya pemilik tahu pesanan Anda sudah dibayar.</span>
          </div>`}

        <button class="btn btn--wa" style="width:100%;margin-top:4px" id="btnPesan">Kirim pesanan &amp; saya sudah bayar</button>
        ${tersimpan ? `<div class="notis notis--hijau" style="margin-top:14px">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>
          <span>Pesanan terakhir Anda dikirim ${new Date(tersimpan.waktu).toLocaleString('id-ID')} — total ${rupiah(tersimpan.total)}. Batas bayar 30 menit.</span>
        </div>` : ''}
      </div>
      ${kartuStatusPesanan()}`;

    elBayar.querySelectorAll('[data-tambah]').forEach((b) =>
      b.addEventListener('click', () => ubahJumlah(b.dataset.tambah, 1)));
    elBayar.querySelectorAll('[data-kurang]').forEach((b) =>
      b.addEventListener('click', () => ubahJumlah(b.dataset.kurang, -1)));
    document.getElementById('btnPesan').addEventListener('click', kirimPesanan);
    pasangStatus();
  };

  const kirimPesanan = async () => {
    const nama = (document.getElementById('namaPelanggan').value || '').trim();
    if (!nama) { document.getElementById('namaPelanggan').focus(); return; }
    const item = Object.entries(keranjang).map(([nm, n]) => {
      const m = (data.menu || []).find((x) => x.nama === nm) || {};
      return { nama: nm, harga: Number(m.harga) || 0, jumlah: n };
    });
    const p = Pesanan.buat({
      warungId: id, item, nama,
      meja: document.getElementById('mejaPelanggan').value,
      layanan: document.getElementById('layananPelanggan').value,
      catatan: document.getElementById('catatanPelanggan').value,
      // Tombol ini sekaligus menyatakan pelanggan sudah membayar, sehingga
      // pemilik mendengar notifikasi pembayaran (bukan pesanan biasa).
      klaimBayar: true,
    });

    const tombol = document.getElementById('btnPesan');
    tombol.disabled = true;
    tombol.textContent = 'Mengirim…';
    const hasil = await Pesanan.kirim(p);

    const totalSah = Number(hasil.total) > 0 ? Number(hasil.total) : p.total;
    const simpan = bacaJSON(KUNCI_BAYAR, {});
    simpan[id] = { waktu: new Date().toISOString(), total: totalSah, terkirim: hasil.terkirim };
    tulisJSON(KUNCI_BAYAR, simpan);

    keranjang = {};
    simpanKeranjang();
    segarkanKeranjang();
    pindahTab('bayar');
    gambarBayar();

    elBayar.insertAdjacentHTML('afterbegin', hasil.terkirim ? `
      <div class="notis notis--hijau" style="margin-top:22px">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>
        <span>Pesanan terkirim ke ${esc(data.warung.nama)}. Pemilik sudah menerima notifikasi.${totalSah !== p.total ? ` Total dikonfirmasi server: ${rupiah(totalSah)}.` : ''}</span>
      </div>` : `
      <div class="notis notis--kuning" style="margin-top:22px">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/></svg>
        <span>Pesanan tersimpan di HP ini, tetapi belum sampai ke pemilik (server belum tersambung). Tunjukkan pesanan ini ke kasir, atau hubungi warung lewat WhatsApp.</span>
      </div>`);
  };

  /* ── Susun seluruh halaman ────────────────────────────── */
  const gambar = (d) => {
    data = d;
    const w = d.warung || {};
    const daftarMenu = Array.isArray(d.menu) ? d.menu : [];

    // Bila berkas menu memuat alamat server, simpan di perangkat ini supaya
    // pesanan bisa langsung dikirim ke pemilik tanpa pelanggan mengisi apa pun.
    if (d.server) {
      try { localStorage.setItem('wgd-menu-server', String(d.server).replace(/\/+$/, '')); } catch (e) { /* abaikan */ }
    }
    if (d.tenant) {
      try { localStorage.setItem('wgd-menu-tenant', String(d.tenant).trim()); } catch (e) { /* abaikan */ }
    }

    document.title = 'Menu ' + w.nama + ' — Warung Go Digital';
    elNama.textContent = w.nama || 'Warung';
    elMeta.textContent = [w.kategori, w.alamat].filter(Boolean).join(' · ');

    const rating = Number(w.rating || 0);
    const bintang = rating ? '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating)) : '';
    elBadges.innerHTML = [
      rating ? `<span class="pill pill--amber">${bintang} ${rating.toFixed(1)}</span>` : '',
      w.ulasan ? `<span class="pill">${w.ulasan} ulasan Google</span>` : '',
      `<span class="pill">${daftarMenu.length} menu tersedia</span>`,
    ].filter(Boolean).join('');

    if (!daftarMenu.length) {
      pesanKosong('Menu belum diisi', 'Pemilik warung belum menambahkan daftar menu.');
      elNama.textContent = w.nama || 'Warung';
      return;
    }

    const waBase = nomorAman(w.wa) ? 'https://wa.me/' + nomorAman(w.wa) : '';
    const pesanUmum = encodeURIComponent('Halo ' + (w.pemilik || w.nama) + ', saya mau pesan dari menu ' + w.nama + '.');
    if (waBase) {
      btnPesan.href = waBase + '?text=' + pesanUmum;
      btnFloat.href = waBase + '?text=' + pesanUmum;
    } else {
      btnPesan.style.display = 'none';
      btnFloat.style.display = 'none';
    }
    btnMaps.href = w.placeId
      ? 'https://www.google.com/maps/place/?q=place_id:' + encodeURIComponent(w.placeId)
      : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([w.nama, w.alamat].filter(Boolean).join(' '));

    elTabbar.hidden = false;
    muatKeranjang();
    gambarMenu();
    gambarNilai();
    gambarBayar();
    pindahTab('menu');
  };

  elTabbar.querySelectorAll('[data-tab]').forEach((b) =>
    b.addEventListener('click', () => pindahTab(b.dataset.tab)));
  document.getElementById('kbBayar').addEventListener('click', () => pindahTab('bayar'));
  elCari.addEventListener('input', () => { cariMenu = elCari.value.trim(); gambarMenu(); });

  (async () => {
    if (!id) return pesanKosong('Menu tidak ditemukan', 'Kode warung tidak ada pada tautan ini.');
    Pesanan.kirimAntrean().catch(() => {});
    try { return gambar(await muatBerkasTerbit()); } catch (e1) {
      try { return gambar(await muatServerSinkron()); } catch (e2) {
        try { return gambar(muatLokal()); } catch (e3) {
          return pesanKosong('Warung tidak ditemukan', 'Kode warung pada tautan tidak dikenali.');
        }
      }
    }
  })();
})();
