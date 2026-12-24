/* ══════════════════════════════════════════════════════════
   tutorial.js — panduan singkat saat pertama kali masuk.

   Tampil otomatis di aplikasi (APK/PWA) setelah login pertama,
   lalu bisa dibuka lagi dari tombol Bantuan. Di peramban biasa
   tidak muncul sendiri supaya tidak mengganggu pengunjung web;
   halaman panduan lengkap ada di panduan.html.
   ══════════════════════════════════════════════════════════ */
const Tutorial = (() => {
  'use strict';

  const VERSI = 1;

  const LANGKAH = {
    pemilik: [
      {
        ikon: 'store', label: 'Langkah 1 dari 5', judul: 'Lengkapi data warung',
        teks: 'Isi nama warung, alamat, dan nomor WhatsApp. Data ini dipakai di halaman menu QR yang dibuka pelanggan.',
        tab: 'warung', aksi: 'Buka tab Warung',
      },
      {
        ikon: 'plus', label: 'Langkah 2 dari 5', judul: 'Tambahkan menu',
        teks: 'Masukkan nama, harga, dan stok. Menu inilah yang tampil saat pelanggan memindai QR di meja atau etalase.',
        tab: 'menu', aksi: 'Buka tab Menu',
      },
      {
        ikon: 'cart', label: 'Langkah 3 dari 5', judul: 'Catat penjualan',
        teks: 'Pakai Kasir cepat: ketuk menu, atur jumlah, pilih metode bayar, lalu simpan. Stok berkurang otomatis.',
        tab: 'catat', aksi: 'Buka tab Catat',
      },
      {
        ikon: 'wallet', label: 'Langkah 4 dari 5', judul: 'Pantau pesanan & pembayaran',
        teks: 'Pesanan dari QR masuk ke tab Pesanan. Bila server sinkron aktif, aplikasi berbunyi saat ada pesanan atau pembayaran baru.',
        tab: 'pesanan', aksi: 'Buka tab Pesanan',
      },
      {
        ikon: 'send', label: 'Langkah 5 dari 5', judul: 'Kirim laporan',
        teks: 'Di tab Kirim, pilih periode lalu kirim lewat WhatsApp atau unduh berkas. Pengelola menerima rekap usaha Anda.',
        tab: 'kirim', aksi: 'Buka tab Kirim',
      },
    ],
    pengelola: [
      {
        ikon: 'upload', label: 'Langkah 1 dari 4', judul: 'Impor laporan pemilik',
        teks: 'Buka tab Impor, lalu masukkan berkas laporan dari pemilik. Tanggal yang sama tidak akan menggandakan catatan.',
        tab: 'impor', aksi: 'Buka tab Impor',
      },
      {
        ikon: 'users', label: 'Langkah 2 dari 4', judul: 'Pantau mitra',
        teks: 'Tab Mitra menampilkan daftar warung, status laporan, dan ringkasan omzet. Tab Lokasi membantu melihat sebaran warung.',
        tab: 'mitra', aksi: 'Buka tab Mitra',
      },
      {
        ikon: 'refresh', label: 'Langkah 3 dari 4', judul: 'Atur sinkron otomatis',
        teks: 'Bila memakai server, isi alamat dan kunci baca di tab Sinkron. Laporan pemilik akan masuk sendiri tanpa impor manual.',
        tab: 'sinkron', aksi: 'Buka tab Sinkron',
      },
      {
        ikon: 'shield', label: 'Langkah 4 dari 4', judul: 'Kelola tenant & akun',
        teks: 'Tab Tenant dipakai untuk membuat penyewa server. Akun pengelola dan pemilik diatur dari panel Akun saya.',
        tab: 'tenant', aksi: 'Buka tab Tenant',
      },
    ],
  };

  const kunci = (peran) => `wgd-tutorial-${peran}-v${VERSI}`;

  const sudah = (peran = 'pemilik') => {
    try {
      const isi = JSON.parse(localStorage.getItem(kunci(peran)) || 'null');
      return !!(isi && isi.selesai);
    } catch (e) { return false; }
  };

  const tandai = (peran) => {
    try {
      localStorage.setItem(kunci(peran), JSON.stringify({
        selesai: true, versi: VERSI, tanggal: new Date().toISOString(),
      }));
    } catch (e) { /* mode privat */ }
  };

  const mulai = ({ peran = 'pemilik', paksa = false } = {}) => {
    const langkah = LANGKAH[peran] || LANGKAH.pemilik;
    if (!paksa && sudah(peran)) return false;
    if (typeof Inti === 'undefined' || !Inti.modal) return false;

    let i = 0;
    let m = null;

    const isi = () => {
      const l = langkah[i];
      const titik = langkah.map((_, n) =>
        `<span class="${n === i ? 'on' : n < i ? 'lewat' : ''}"></span>`).join('');
      return `
        <div class="tutor">
          <div class="tutor__atas">
            <span class="tutor__ikon">${Inti.ikon(l.ikon, '', 24)}</span>
            <div>
              <div class="tutor__label">${Inti.esc(l.label)}</div>
              <h3>${Inti.esc(l.judul)}</h3>
            </div>
          </div>
          <p class="tutor__teks">${Inti.esc(l.teks)}</p>
          ${l.tab ? `<button class="btn btn--sm btn--pri tutor__buka" data-tutor-buka>${Inti.esc(l.aksi)}</button>` : ''}
          <div class="tutor__progres" aria-label="Kemajuan panduan">${titik}</div>
        </div>`;
    };

    const kaki = () => {
      return `
        <button class="btn btn--sm" data-tutup>Lewati</button>
        ${i > 0 ? '<button class="btn btn--sm" data-tutor-mundur>Kembali</button>' : ''}
        ${i < langkah.length - 1
          ? '<button class="btn btn--sm btn--pri" data-tutor-lanjut>Lanjut</button>'
          : '<button class="btn btn--sm btn--pri" data-tutor-selesai>Mulai pakai</button>'}`;
    };

    const gambar = () => {
      const kotak = m.querySelector('.modal__box');
      kotak.querySelector('h2').textContent = peran === 'pengelola' ? 'Panduan pengelola' : 'Panduan cepat';
      kotak.querySelector('.modal__body').innerHTML = isi();
      kotak.querySelector('.modal__foot').innerHTML = kaki();

      const lewati = kotak.querySelector('[data-tutup]');
      if (lewati) lewati.addEventListener('click', () => { tandai(peran); Inti.tutupModal(); });
      const mundur = kotak.querySelector('[data-tutor-mundur]');
      if (mundur) mundur.addEventListener('click', () => { i -= 1; gambar(); });
      const lanjut = kotak.querySelector('[data-tutor-lanjut]');
      if (lanjut) lanjut.addEventListener('click', () => { i += 1; gambar(); });
      const selesai = kotak.querySelector('[data-tutor-selesai]');
      if (selesai) selesai.addEventListener('click', () => {
        tandai(peran); Inti.tutupModal();
      });
      const buka = kotak.querySelector('[data-tutor-buka]');
      if (buka) buka.addEventListener('click', () => {
        tandai(peran);
        Inti.tutupModal();
        document.dispatchEvent(new CustomEvent('wgd-tutorial-pindah', {
          detail: { peran, tab: langkah[i].tab },
        }));
      });
    };

    m = Inti.modal({ judul: 'Panduan cepat', isi: isi(), aksi: kaki() });
    gambar();

    // Tombol X, klik latar, dan tombol kembali perangkat menutup panduan;
    // semuanya dianggap sudah dilihat supaya tidak muncul terus.
    m.querySelectorAll('[data-tutup]').forEach((b) =>
      b.addEventListener('click', () => tandai(peran)));
    m.addEventListener('click', (e) => { if (e.target === m) tandai(peran); });
    const pengamat = new MutationObserver(() => {
      if (!m.classList.contains('open')) {
        tandai(peran);
        pengamat.disconnect();
      }
    });
    pengamat.observe(m, { attributes: true, attributeFilter: ['class'] });
    return true;
  };

  const buka = (peran = 'pemilik') => mulai({ peran, paksa: true });

  const modeAplikasi = () => {
    if (document.documentElement.classList.contains('native')) return true;
    return !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  };

  const bantuan = (peran = 'pemilik') => {
    const m = Inti.modal({
      judul: 'Bantuan & panduan',
      isi: `
        <p class="teks-biasa">Panduan singkat ada di dalam aplikasi. Panduan lengkap
          bergambar — cara memasang, mencatat penjualan, menerima pesanan, dan
          mengirim laporan — ada di situs.</p>
        <div class="notis notis--biru" style="margin-top:12px">${Inti.ikon('info', '', 18)}<span>Data warung tersimpan di HP ini. Pengelola hanya menerima laporan yang Anda kirim. Cadangkan data secara berkala lewat tab Warung.</span></div>
        <div class="baris-tombol" style="margin-top:14px">
          <a class="btn btn--sm" href="https://alif121727.github.io/warung-go-digital-1/panduan.html" target="_blank" rel="noopener">Panduan lengkap di web</a>
        </div>`,
      aksi: '<button class="btn" data-tutup>Tutup</button><button class="btn btn--pri" id="tutorBuka">Buka tutorial</button>',
    });
    Inti.q('#tutorBuka', m).addEventListener('click', () => {
      Inti.tutupModal();
      buka(peran);
    });
  };

  const reset = (peran = 'pemilik') => {
    try { localStorage.removeItem(kunci(peran)); } catch (e) { /* abaikan */ }
  };

  return { mulai, buka, bantuan, sudah, reset, modeAplikasi, VERSI, LANGKAH };
})();
