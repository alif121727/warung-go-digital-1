// siapkan.mjs — menyiapkan berkas web untuk dibungkus jadi APK.
//
// Menyalin berkas yang dibutuhkan KEDUA aplikasi ke apk/www/:
//   www/pemilik/  -> aplikasi pemilik warung
//   www/admin/    -> panel pengelola
//   www/bersama/  -> kode & gaya yang dipakai keduanya
//   www/ikon/     -> ikon aplikasi
//   www/font/     -> huruf merek (disajikan sendiri, tanpa Google Fonts)
//
// Panel Mitra lama (app/) sengaja tidak disertakan karena ini bukan bagian
// dari permintaan APK, dan berkas menu.html-nya besar.

import { cp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sumber = path.join(akar, 'warung-go-digital');
const tujuan = path.join(akar, 'apk', 'www');

const BAGIAN = ['pemilik', 'admin', 'bersama', 'font', 'ikon'];

await rm(tujuan, { recursive: true, force: true });
await mkdir(tujuan, { recursive: true });

for (const nama of BAGIAN) {
  const dari = path.join(sumber, nama);
  if (!existsSync(dari)) {
    console.error(`LEWATI: ${dari} tidak ditemukan`);
    continue;
  }
  await cp(dari, path.join(tujuan, nama), { recursive: true });
  console.log(`disalin: ${nama}/`);
}

// Di dalam APK, berkas sudah tersimpan di perangkat sehingga tidak perlu
// service worker. Pendaftarannya dilepas agar tidak menghasilkan 404.
for (const app of ['pemilik', 'admin']) {
  const berkas = path.join(tujuan, app, 'index.html');
  if (!existsSync(berkas)) continue;
  const isi = await readFile(berkas, 'utf8');
  await writeFile(
    berkas,
    isi.replace(/<script src="\.\.\/bersama\/sw-daftar\.js"><\/script>\s*/g, ''),
    'utf8'
  );
  console.log(`service worker dilepas: ${app}/index.html`);
}

// Halaman pembuka: memilih aplikasi mana yang dibuka.
//
// Tautan harus menunjuk ke `index.html` secara eksplisit, bukan ke folder
// (`pemilik/`). Di dalam APK, WebView Capacitor tidak melayani folder: setiap
// URL tanpa titik di segmen terakhir dikembalikan sebagai index.html akar —
// yaitu halaman pembuka itu sendiri. Akibatnya tombolnya tampak mati.
await writeFile(
  path.join(tujuan, 'index.html'),
  `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Warung Go Digital</title>
<style>
  body { margin:0; min-height:100vh; display:grid; place-items:center; padding:28px;
         font-family:system-ui,-apple-system,"Segoe UI",sans-serif; background:radial-gradient(420px 320px at 0% 0%,rgba(247,135,27,.16),transparent 66%),radial-gradient(420px 320px at 100% 100%,rgba(14,155,114,.16),transparent 68%),#fdf8f0; color:#14251f; }
  .kartu { width:100%; max-width:380px; text-align:center; }
  .logo { width:64px; height:64px; border-radius:18px; background:linear-gradient(145deg,#ffb457,#f7871b); color:#221205; box-shadow:0 14px 30px -18px rgba(247,135,27,.8);
          display:grid; place-items:center; font-weight:800; font-size:32px; margin:0 auto 18px; }
  h1 { font-size:21px; margin:0 0 6px; }
  p { color:#4d6157; font-size:14px; margin:0 0 26px; }
  a { display:flex; align-items:center; justify-content:center; gap:9px; min-height:52px;
      margin-bottom:12px; border-radius:13px; text-decoration:none; font-weight:700; font-size:15px; }
  .p1 { background:linear-gradient(135deg,#ffa63f,#f7871b 55%,#e06d05); color:#221205; box-shadow:0 14px 30px -18px rgba(247,135,27,.65); }
  .p2 { background:#fff; color:#14251f; border:1px solid #e8dccb; }
  small { color:#8a948d; font-size:11.5px; display:block; margin-top:18px; }
</style>
</head>
<body>
  <div class="kartu">
    <div class="logo"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14l3.5 5.5h-21z"/><path d="M4 9.5v10h16v-10"/><path d="M8.5 19.5V15h7v4.5"/></svg></div>
    <h1>Warung Go Digital</h1>
    <p>Pilih aplikasi yang ingin dibuka.</p>
    <a class="p1" href="pemilik/index.html">Aplikasi Warung (Pemilik)</a>
    <a class="p2" href="admin/index.html">Panel Pengelola</a>
    <small>Kedua aplikasi tetap berfungsi tanpa internet.</small>
  </div>
</body>
</html>
`,
  'utf8'
);
console.log('disalin: index.html (pembuka)');

// Penjaga: tautan internal ke folder (mis. `pemilik/`) tidak akan pernah bekerja
// di dalam aplikasi. Capacitor menganggap URL tanpa titik sebagai rute SPA dan
// mengembalikan index.html akar — tombolnya tampak mati tanpa pesan galat.
const BERKAS_HTML = ['index.html', 'pemilik/index.html', 'admin/index.html'];
const TAUTAN_FOLDER = /(?:href|src)="(?!https?:|data:|mailto:|#|\/)([^"]*\/)"/g;

for (const nama of BERKAS_HTML) {
  const berkas = path.join(tujuan, nama);
  if (!existsSync(berkas)) continue;
  const isi = await readFile(berkas, 'utf8');
  const temuan = [...isi.matchAll(TAUTAN_FOLDER)].map((m) => m[1]);
  if (temuan.length) {
    console.error(
      `GALAT: ${nama} menautkan ke folder (${temuan.join(', ')}). ` +
        'Ganti dengan tautan ke berkas, mis. "pemilik/index.html".'
    );
    process.exit(1);
  }
}
console.log('penjaga: tidak ada tautan internal ke folder');

// Berkas ini dipakai Android WebView untuk memuat aplikasi.
await writeFile(
  path.join(tujuan, '..', '.gitignore'),
  'www/\nandroid/\nnode_modules/\n',
  'utf8'
);

console.log('\nSelesai. Isi apk/www/ siap dibungkus.');
