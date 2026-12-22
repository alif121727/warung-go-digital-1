#!/usr/bin/env python3
"""Ukur performa halaman inti (Chromium lokal).

Jalankan: python3 scripts/ukur-perf.py <keluaran.json>
Tiga muat dingin per halaman (konteks baru), lalu ambil median.
"""
import json
import os
import statistics
import sys
from playwright.sync_api import sync_playwright

B = "http://localhost:12000/warung-go-digital/"
HALAMAN = [
    ("landing", ""),
    ("pemilik", "pemilik/"),
    ("admin", "admin/"),
    ("panel", "app/"),
]
LCP = """
window.__lcp = 0;
new PerformanceObserver((l) => {
  for (const e of l.getEntries()) window.__lcp = e.startTime;
}).observe({ type: 'largest-contentful-paint', buffered: true });
"""


def ukur(pg):
    return pg.evaluate("""() => {
      const n = performance.getEntriesByType('navigation')[0] || {};
      const r = performance.getEntriesByType('resource') || [];
      let byte = 0;
      for (const x of r) byte += x.transferSize || 0;
      return {
        dcl: Math.round(n.domContentLoadedEventEnd || 0),
        load: Math.round(n.loadEventEnd || 0),
        lcp: Math.round(window.__lcp || 0),
        byte: byte,
        req: r.length,
      };
    }""")


def main():
    keluar = sys.argv[1] if len(sys.argv) > 1 else "reports/perf/ukur.json"
    os.makedirs(os.path.dirname(keluar) or ".", exist_ok=True)
    hasil = {}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        for nama, jalur in HALAMAN:
            baris = []
            for _ in range(3):
                c = b.new_context(viewport={"width": 390, "height": 844})
                pg = c.new_page()
                pg.add_init_script(LCP)
                pg.goto(B + jalur, wait_until="load")
                pg.wait_for_timeout(2200)
                baris.append(ukur(pg))
                c.close()
            hasil[nama] = {
                k: round(statistics.median(x[k] for x in baris), 1)
                for k in ("dcl", "load", "lcp", "byte", "req")
            }
            hasil[nama]["byteKB"] = round(hasil[nama]["byte"] / 1024)
            print(nama, hasil[nama])
        b.close()
    with open(keluar, "w", encoding="utf-8") as f:
        json.dump(hasil, f, indent=2)
    print("disimpan:", keluar)


if __name__ == "__main__":
    main()
