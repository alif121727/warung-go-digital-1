# Laporan Implementasi

Tanggal: 2026-12-09
Lingkup: audit, perbaikan keamanan/aksesibilitas/performa, uji rumus uang,
dan produksi video promosi.

## Berkas yang diubah

| Berkas | Perubahan | Alasan |
|---|---|---|
| `warung-go-digital/app/menu.js` | `tautanAman()` + `rel="noopener noreferrer"` | Menutup XSS tersimpan |
| `sinkron/server.mjs` | `kunciCocok()` waktu-tetap, pembatas laju, validasi `tautan`, kunci `/api/status` | Menutup SEC-02/03/04 |
| `warung-go-digital/bersama/pembuka.js` | Pilih versi + pasang `src` setelah `load`; batalkan bila dilewati | Menghapus unduhan video saat parse |
| `warung-go-digital/app/menu.html` | Tombol aksi `nowrap`; tab tanpa margin negatif | Tombol tidak lagi tertutup |
| `warung-go-digital/app/index.html` | `aria-label` tombol tong sampah + input impor | Aksesibilitas |
| `warung-go-digital/admin/index.html` | `aria-label` input impor | Aksesibilitas |
| `warung-go-digital/bersama/cerita.css` | Area tekan pseudo-elemen | Target sentuh |
| `warung-go-digital/index.html` | `src` video pembuka dihapus dari HTML | Performa |
| `uji/uji-hitung.py` | **Baru** — 51 uji rumus uang | Tidak ada uji satuan sebelumnya |
| `scripts/quality-check/audit-web.py` | Tahan navigasi tak terduga; lewati pembuka | Audit tidak gagal di tengah |
| `scripts/video/*` | **Baru** — pipeline video | Deliverable video |
| `media/promotional-video/*` | **Baru** — studio, tangkapan, audio, video, dokumen | Deliverable video |

## Berkas baru (dokumentasi)

```
docs/audit/          9 berkas
docs/design/         6 berkas
docs/testing/        4 berkas
docs/development/    1 berkas
docs/release/        1 berkas
reports/             audit-web.json, laporan ini, FINAL_REPORT.md
```

## Keputusan teknis

1. **Tidak mengganti identitas visual.** Situs sudah punya sistem krem/gelap
   yang konsisten. Mengganti total akan memutus tautan, video cerita, dan
   ekspektasi pengguna. Yang dilakukan: menutup celah kontras, target sentuh,
   dan tata letak.
2. **Tidak memakai pustaka animasi baru.** Lapisan `ax-`/`fx-` sudah ada dan
   diuji; menambah Framer Motion/GSAP akan menambah bobot tanpa manfaat.
3. **Video dirender dari HTML asli.** Tangkapan aplikasi diambil Playwright,
   lalu dianimasikan di studio. Tidak ada mockup yang mengarang fitur.
4. **Uji rumus memakai angka eksplisit.** Bukan snapshot, bukan mock. Setiap
   kasus menyebut masukan dan hasil yang diharapkan.
5. **Temuan yang tidak dikerjakan dicatat, bukan disembunyikan.** Stok,
   kategori pengeluaran, peran pengelola, dan CSP ada di roadmap.

## Cara memverifikasi

```bash
cd /workspace/project/warung-go-digital-1
python3 uji/uji-hitung.py
python3 uji/uji-masuk.py
python3 uji/uji-menu-publik.py
python3 uji/uji-pesanan.py
python3 uji/uji-pembuka.py
python3 uji/uji-tema-gelap.py
python3 scripts/quality-check/audit-web.py
```

Hasil lengkap: `docs/testing/TEST_RESULTS.md`.
