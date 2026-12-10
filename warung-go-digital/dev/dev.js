(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);

  const baca = (kunci) => {
    try {
      const teks = localStorage.getItem(kunci);
      if (!teks) return { ada: false, bytes: 0, data: null };
      return { ada: true, bytes: new Blob([teks]).size, data: JSON.parse(teks) };
    } catch {
      return { ada: true, bytes: 0, data: null, rusak: true };
    }
  };

  const angka = (n) => Number(n || 0).toLocaleString('id-ID');

  const ringkas = () => {
    const p = baca('wgd-pemilik-v1');
    const a = baca('wgd-admin-v1');
    const w = p.data && p.data.warung ? p.data.warung : {};
    return {
      waktu: new Date().toISOString(),
      versiData: p.data && p.data.meta ? p.data.meta.versi : null,
      pemilik: {
        ada: p.ada, rusak: !!p.rusak, bytes: p.bytes,
        warung: w.nama || '', menu: (w.menu || []).length,
        catatan: (p.data && p.data.catatan || []).length,
        stokLog: (p.data && p.data.stokLog || []).length,
        pemasok: (p.data && p.data.pemasok || []).length,
        pembelian: (p.data && p.data.pembelian || []).length,
        pelanggan: (p.data && p.data.pelanggan || []).length,
        utang: (p.data && p.data.utang || []).length,
        audit: (p.data && p.data.audit || []).length,
      },
      pengelola: {
        ada: a.ada, rusak: !!a.rusak, bytes: a.bytes,
        mitra: Object.keys((a.data && a.data.mitra) || {}).length,
        audit: (a.data && a.data.audit || []).length,
      },
      auditTerakhir: (p.data && p.data.audit || []).slice(0, 5).map((x) => ({ aksi: x.aksi, waktu: x.waktu })),
      serviceWorker: 'serviceWorker' in navigator ? (navigator.serviceWorker.controller ? 'aktif' : 'belum aktif') : 'tidak didukung',
    };
  };

  const fitur = [
    ['Kasir cepat + struk', 'aktif'],
    ['Stok & restock', 'aktif'],
    ['Pemasok & pembelian', 'aktif'],
    ['Kategori pengeluaran', 'aktif'],
    ['Log audit lokal', 'aktif'],
    ['Pelanggan & poin', 'aktif'],
    ['Multi-tenant API', 'fondasi server (v1)'],
    ['Multi-outlet', 'belum'],
    ['Backend produksi', 'belum (butuh hosting)'],
  ];

  const gambar = () => {
    const r = ringkas();
    $('#ringkasan').innerHTML = `
      <div class="card"><div class="card__head"><h3>Data Pemilik</h3></div><div class="card__body">
        <div class="diag-grid">
          <div><span>Warung</span><b>${r.pemilik.warung || '—'}</b></div>
          <div><span>Versi data</span><b>${r.versiData ?? '—'}</b></div>
          <div><span>Menu</span><b>${angka(r.pemilik.menu)}</b></div>
          <div><span>Catatan</span><b>${angka(r.pemilik.catatan)}</b></div>
          <div><span>Pemasok</span><b>${angka(r.pemilik.pemasok)}</b></div>
          <div><span>Pembelian</span><b>${angka(r.pemilik.pembelian)}</b></div>
          <div><span>Pelanggan</span><b>${angka(r.pemilik.pelanggan)}</b></div>
          <div><span>Audit</span><b>${angka(r.pemilik.audit)}</b></div>
        </div>
        <p class="kode" style="margin:10px 0 0">localStorage ${angka(r.pemilik.bytes)} bita${r.pemilik.rusak ? ' · RUSAK' : ''}</p>
      </div></div>
      <div class="card"><div class="card__head"><h3>Data Pengelola</h3></div><div class="card__body">
        <div class="diag-grid">
          <div><span>Mitra</span><b>${angka(r.pengelola.mitra)}</b></div>
          <div><span>Audit</span><b>${angka(r.pengelola.audit)}</b></div>
          <div><span>Penyimpanan</span><b>${angka(r.pengelola.bytes)} B</b></div>
        </div>
      </div></div>
      <div class="card"><div class="card__head"><h3>Lingkungan</h3></div><div class="card__body">
        <div class="fitur-baris"><b>Service worker</b><span>${r.serviceWorker}</span></div>
        <div class="fitur-baris"><b>Waktu</b><span>${new Date(r.waktu).toLocaleString('id-ID')}</span></div>
        <div class="fitur-baris"><b>Audit terakhir</b><span>${r.auditTerakhir.map((x) => x.aksi).join(', ') || '—'}</span></div>
      </div></div>`;
    $('#fitur').innerHTML = fitur.map(([nama, status]) => `<div class="fitur-baris"><b>${nama}</b><span>${status}</span></div>`).join('');
  };

  $('#muat').addEventListener('click', () => { gambar(); $('#pesan').textContent = 'Data dimuat ulang.'; });
  $('#ekspor').addEventListener('click', () => {
    const r = ringkas();
    const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'diagnostik-warung-go.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('#pesan').textContent = 'Diagnostik diunduh (hanya ringkasan, tanpa data pelanggan).';
  });
  $('#salin').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(ringkas(), null, 2));
      $('#pesan').textContent = 'Ringkasan disalin.';
    } catch { $('#pesan').textContent = 'Gagal menyalin di peramban ini.'; }
  });

  gambar();
})();
