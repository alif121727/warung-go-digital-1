#!/usr/bin/env python3
"""Uji data paket Hemat/Premium/Platinum di landing dan Panel Mitra."""
import json, sys
from playwright.sync_api import sync_playwright

B = "http://localhost:12000/warung-go-digital/"
lulus = gagal = 0


def cek(nama, syarat, bukti=""):
    global lulus, gagal
    if syarat:
        lulus += 1
        print(f"LULUS  {nama:<54} {bukti}")
    else:
        gagal += 1
        print(f"GAGAL  {nama:<54} {bukti}")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    c = b.new_context(viewport={"width": 1440, "height": 1000})
    pg = c.new_page()
    galat = []
    pg.on("pageerror", lambda e: galat.append(str(e)))
    pg.on("console", lambda m: galat.append(m.text) if m.type == "error" else None)
    pg.goto(B, wait_until="load")
    pg.wait_for_timeout(1000)

    kartu = pg.evaluate("""() => [...document.querySelectorAll('#layanan .price')].map(c => ({
        nama: c.querySelector('h3')?.textContent.trim(),
        harga: c.querySelector('.price__num b')?.textContent.trim(),
        masa: c.querySelector('.price__num span')?.textContent.trim(),
        fitur: [...c.querySelectorAll('.price__list li')].map(li => li.textContent.trim()),
    }))""")
    cek("landing: tiga kartu paket", len(kartu) == 3, len(kartu))
    cek("landing: nama paket", [k["nama"] for k in kartu] == ["Hemat", "Premium", "Platinum"],
        [k["nama"] for k in kartu])
    cek("landing: harga paket", [k["harga"] for k in kartu] == ["Rp 10.000", "Rp 45.000", "Rp 90.000"],
        [k["harga"] for k in kartu])
    cek("landing: masa 30 hari", all("30 hari" in (k["masa"] or "") for k in kartu),
        [k["masa"] for k in kartu])
    cek("landing: tanpa paket Gratis", "Gratis" not in pg.inner_text("#layanan"))
    cek("landing: tanpa paket Plus", "Plus" not in pg.inner_text("#layanan"))
    cek("landing: Hemat tanpa katalog", any("Katalog" in f and "Business" in f for f in kartu[0]["fitur"]))
    cek("landing: Premium punya katalog", any("Katalog WhatsApp" in f for f in kartu[1]["fitur"]))
    cek("landing: Platinum punya foto 5", any("Foto produk maksimal 5" in f for f in kartu[2]["fitur"]))

    kepala = pg.eval_on_selector_all("#fitur .ftable thead th", "els => els.map(e => e.textContent.trim())")
    cek("tabel: kolom baru", kepala == ["Fitur", "Hemat", "Premium", "Platinum"], kepala)
    baris = pg.eval_on_selector_all("#fitur .ftable tbody tr", "els => els.map(tr => [...tr.children].map(td => td.textContent.trim()))")
    cek("tabel: sepuluh baris fitur", len(baris) == 10, len(baris))
    cek("tabel: katalog hanya Premium+", [r[1:] for r in baris if r[0] == "Katalog WhatsApp Business"] == [["—", "✓", "✓"]])
    cek("tabel: materi promosi hanya Platinum", [r[1:] for r in baris if r[0] == "Materi promosi sederhana"] == [["—", "—", "✓"]])

    opsi = pg.eval_on_selector_all("#f-paket option", "els => els.map(e => e.textContent.trim())")
    cek("form: opsi paket baru", any("Hemat — Rp 10.000" in x for x in opsi)
        and any("Premium — Rp 45.000" in x for x in opsi)
        and any("Platinum — Rp 90.000" in x for x in opsi) and not any(x == "Gratis" for x in opsi), opsi)

    faq = pg.text_content("#tentang")
    cek("FAQ: pertanyaan biaya", "Berapa biaya layanan Warung Go Digital?" in faq)
    cek("FAQ: tanpa paket gratis", "Tidak ada paket gratis" in faq)

    ld = pg.eval_on_selector("script[type='application/ld+json']", "e => e.textContent")
    data = json.loads(ld)
    tanya = [x for g in data.get("@graph", []) if g.get("@type") == "FAQPage" for x in g.get("mainEntity", [])]
    biaya = [x for x in tanya if "biaya layanan" in x.get("name", "").lower()]
    cek("JSON-LD: FAQ biaya ada", len(biaya) == 1)
    cek("JSON-LD: teks sama dengan halaman",
        bool(biaya) and "Rp 10.000" in biaya[0]["acceptedAnswer"]["text"] and "Tidak ada paket gratis" in biaya[0]["acceptedAnswer"]["text"])

    # Panel Mitra
    pg2 = c.new_page()
    galat2 = []
    pg2.on("pageerror", lambda e: galat2.append(str(e)))
    pg2.goto(B + "app/", wait_until="load")
    pg2.wait_for_timeout(900)
    harga = pg2.evaluate("() => Store.HARGA")
    cek("app: harga Hemat", harga.get("Hemat", {}).get("bulanan") == 10000, harga)
    cek("app: harga Premium", harga.get("Premium", {}).get("bulanan") == 45000, harga)
    cek("app: harga Platinum", harga.get("Platinum", {}).get("bulanan") == 90000, harga)
    cek("app: tidak ada paket Gratis", "Gratis" not in harga)
    contoh = pg2.evaluate("""() => { Store.muatContoh(); return Store.all('warung').map(w => w.paket); }""")
    cek("app: contoh hanya paket baru", set(contoh) <= {"Hemat", "Premium", "Platinum"}, set(contoh))
    cek("landing: tanpa galat JS", not galat, galat[:3])
    cek("app: tanpa galat JS", not galat2, galat2[:3])
    b.close()

print("=" * 64)
print(f"HASIL PAKET: {lulus} lulus, {gagal} gagal, dari {lulus + gagal} uji")
print("=" * 64)
sys.exit(1 if gagal else 0)
