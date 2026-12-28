/* ══════════════════════════════════════════════════════════
   Warung Go Digital — interactions
   ══════════════════════════════════════════════════════════ */

const WA_NUMBER = "6281563324546";
const WA_TEXT = "Halo Warung Go Digital, saya tertarik dengan layanan etalase digital untuk warung saya.";
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ── Sticky header ─────────────────────────────────────── */
const topbar = document.getElementById("topbar");
const onScroll = () => topbar.classList.toggle("is-stuck", window.scrollY > 10);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

/* ── Mobile menu ───────────────────────────────────────── */
const burger = document.getElementById("burger");
const panel = document.getElementById("menuPanel");
burger.addEventListener("click", () => {
  const open = panel.classList.toggle("open");
  burger.setAttribute("aria-expanded", String(open));
});
panel.addEventListener("click", (e) => {
  if (e.target.tagName === "A") {
    panel.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  }
});

/* ── Floating WhatsApp button ──────────────────────────── */
const fab = document.getElementById("fab");
const fabObserver = new IntersectionObserver(
  ([entry]) => fab.classList.toggle("show", !entry.isIntersecting),
  { threshold: 0 }
);
fabObserver.observe(document.querySelector(".hero"));

/* ── Reveal on scroll ──────────────────────────────────── */
const revealables = document.querySelectorAll(".sec .head, .tile, .price, .subs, .tablebox, .inno__card, .flow li, .target, .market, .contact");
revealables.forEach((el) => el.classList.add("reveal"));

if (reduce) {
  revealables.forEach((el) => el.classList.add("in"));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry, i) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.style.transitionDelay = `${Math.min(i * 65, 260)}ms`;
        el.classList.add("in");
        io.unobserve(el);
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -50px 0px" }
  );
  revealables.forEach((el) => io.observe(el));
}

/* ── Animated counters ─────────────────────────────────── */
const counters = document.querySelectorAll("[data-count]");
const runCount = (el) => {
  const target = Number(el.dataset.count);
  const suffix = el.dataset.suffix || "";
  if (reduce) { el.textContent = target + suffix; return; }
  const duration = 1500;
  const start = performance.now();
  const tick = (now) => {
    const p = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(target * eased) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
const counterObserver = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (e.isIntersecting) { runCount(e.target); counterObserver.unobserve(e.target); }
  }),
  { threshold: 0.6 }
);
counters.forEach((el) => counterObserver.observe(el));

/* ── Decorative QR code ────────────────────────────────── */
/* QR-style illustration: real finder + alignment patterns,
   seeded pseudo-random data modules. Not a scannable payload. */
function drawQR(canvas, seed = 20260210) {
  const ctx = canvas.getContext("2d");
  const size = canvas.width;
  const modules = 25;
  const m = size / modules;

  let s = seed;
  const rng = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);

  const grid = Array.from({ length: modules }, () => Array(modules).fill(false));

  const finder = (ox, oy) => {
    for (let y = 0; y < 7; y++)
      for (let x = 0; x < 7; x++) {
        const edge = x === 0 || x === 6 || y === 0 || y === 6;
        const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[oy + y][ox + x] = edge || core;
      }
  };
  finder(0, 0);
  finder(modules - 7, 0);
  finder(0, modules - 7);

  const a = modules - 9;
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 5; x++) {
      const edge = x === 0 || x === 4 || y === 0 || y === 4;
      const core = x === 2 && y === 2;
      grid[a + y][a + x] = edge || core;
    }

  const reserved = (x, y) =>
    (x < 8 && y < 8) ||
    (x >= modules - 8 && y < 8) ||
    (x < 8 && y >= modules - 8) ||
    (x >= a && x < a + 5 && y >= a && y < a + 5);

  for (let i = 8; i < modules - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  for (let y = 0; y < modules; y++)
    for (let x = 0; x < modules; x++)
      if (!reserved(x, y) && !grid[y][x]) grid[y][x] = rng() > 0.52;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#0b1f1c";
  for (let y = 0; y < modules; y++)
    for (let x = 0; x < modules; x++)
      if (grid[y][x]) ctx.fillRect(Math.round(x * m), Math.round(y * m), Math.ceil(m), Math.ceil(m));
}

const qr = document.getElementById("qrCanvas");
if (qr) drawQR(qr);

/* ── Signup form → WhatsApp ────────────────────────────── */
const form = document.getElementById("signup");
const note = document.getElementById("formNote");
const baseNote = note.textContent;

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const data = new FormData(form);
  const usaha = (data.get("usaha") || "").toString().trim();
  const wa = (data.get("wa") || "").toString().trim();

  if (!usaha) return flag("Mohon isi nama warung atau usaha Anda.");
  if (wa.replace(/\D/g, "").length < 9) return flag("Nomor WhatsApp sepertinya belum lengkap.");

  const pesan =
    `Halo Warung Go Digital!\n\n` +
    `Saya ingin mendaftar jadi mitra.\n` +
    `Nama usaha: ${usaha}\n` +
    `WhatsApp saya: ${wa}\n` +
    `Jenis usaha: ${data.get("jenis")}\n` +
    `Paket yang diminati: ${data.get("paket")}`;

  window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(pesan)}`, "_blank", "noopener");

  note.classList.add("ok");
  note.textContent = `Terima kasih, ${usaha}! WhatsApp terbuka untuk mengirim pendaftaran Anda.`;
  form.reset();
  setTimeout(() => { note.classList.remove("ok"); note.textContent = baseNote; }, 9000);
});

function flag(msg) {
  note.classList.remove("ok");
  note.textContent = msg;
  note.style.color = "#e06b3c";
  setTimeout(() => { note.style.color = ""; note.textContent = baseNote; }, 5000);
}

/* ── Year ──────────────────────────────────────────────── */
document.getElementById("year").textContent = new Date().getFullYear();


/* ── Navigasi aktif + kembali ke atas ──────────────────── */
const tautanNav = [...document.querySelectorAll('.menu a[href^="#"]')]
  .filter((a) => {
    const t = document.querySelector(a.getAttribute("href"));
    // Hanya bagian utama. Tautan seperti "Unduh APK" menunjuk blok di dalam
    // bagian lain, jadi ia tidak boleh mengambil alih penanda navigasi.
    return t && t.tagName === "SECTION";
  });
const bagianNav = tautanNav
  .map((a) => document.querySelector(a.getAttribute("href")))
  .filter(Boolean);

if (bagianNav.length && "IntersectionObserver" in window) {
  const pengamatNav = new IntersectionObserver((entries) => {
    // Hanya satu tautan boleh aktif. Sebelumnya setiap bagian yang menyentuh
    // pita pengamat menyalakan tautannya sendiri, jadi dua garis aktif bisa
    // muncul sekaligus.
    const terlihat = entries.filter((e) => e.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!terlihat) return;
    tautanNav.forEach((a) =>
      a.classList.toggle("is-active", a.getAttribute("href") === `#${terlihat.target.id}`)
    );
  }, { rootMargin: "-45% 0px -50% 0px" });
  bagianNav.forEach((s) => pengamatNav.observe(s));
}

const keAtas = document.getElementById("keAtas");
if (keAtas) {
  const perbarui = () => keAtas.classList.toggle("tampil", window.scrollY > 600);
  window.addEventListener("scroll", perbarui, { passive: true });
  perbarui();
  keAtas.addEventListener("click", () => {
    const kurangi = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: kurangi ? "auto" : "smooth" });
  });
}

/* ── Pencarian & sidebar situs (desktop) ───────────────── */
const cariSitus = document.getElementById("cariSitus");
const hasilSitus = document.getElementById("hasilSitus");
const navSitus = [...document.querySelectorAll(".situs-side__nav a")];

if (cariSitus && hasilSitus && navSitus.length) {
  const tutupHasil = () => { hasilSitus.hidden = true; hasilSitus.innerHTML = ""; };

  cariSitus.addEventListener("input", () => {
    const q = cariSitus.value.trim().toLowerCase();
    if (!q) return tutupHasil();
    const cocok = navSitus.filter((a) => a.textContent.toLowerCase().includes(q)).slice(0, 6);
    hasilSitus.innerHTML = cocok.length
      ? cocok.map((a) => {
          const label = a.querySelector("span:last-child")?.textContent || a.textContent;
          return `<a href="${a.getAttribute("href")}"><span>${label.slice(0, 1)}</span>${label}</a>`;
        }).join("")
      : `<div style="padding:9px;font-size:12px;color:#6b7d73">Bagian tidak ditemukan.</div>`;
    hasilSitus.hidden = false;
  });

  cariSitus.addEventListener("focus", () => {
    if (cariSitus.value.trim()) cariSitus.dispatchEvent(new Event("input"));
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".topbar__cari")) tutupHasil();
  });
  hasilSitus.addEventListener("click", (e) => {
    if (e.target.closest("a")) { cariSitus.value = ""; tutupHasil(); }
  });
  cariSitus.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { cariSitus.value = ""; tutupHasil(); cariSitus.blur(); }
  });

  const bagian = navSitus
    .map((a) => {
      const id = a.getAttribute("href").slice(1);
      const el = document.getElementById(id);
      return el ? { a, el } : null;
    })
    .filter(Boolean);
  let minta = false;
  const tandai = () => {
    minta = false;
    let aktif = bagian[0];
    for (const b of bagian) {
      const r = b.el.getBoundingClientRect();
      if (r.top <= 150 && r.bottom > 150) aktif = b;
    }
    navSitus.forEach((a) => a.classList.toggle("on", a === aktif.a));
  };
  window.addEventListener("scroll", () => {
    if (!minta) { minta = true; requestAnimationFrame(tandai); }
  }, { passive: true });
  tandai();
}

/* ── Kalkulator simulasi omzet di beranda ───────────────── */
(() => {
  const porsi = document.getElementById("kPorsi");
  if (!porsi) return;
  const harga = document.getElementById("kHarga");
  const naik = document.getElementById("kNaik");
  const out = {
    porsi: document.getElementById("kPorsiOut"),
    harga: document.getElementById("kHargaOut"),
    naik: document.getElementById("kNaikOut"),
  };
  const hasil = document.getElementById("kHasil");
  const awalEl = document.getElementById("kAwal");
  const harianEl = document.getElementById("kHarian");
  const rupiah = new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0,
  });
  const kurangi = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let angkaTerakhir = 0;

  const isiSlider = (el) => {
    const min = Number(el.min) || 0;
    const max = Number(el.max) || 100;
    el.style.setProperty("--isi", ((Number(el.value) - min) / (max - min)) * 100 + "%");
  };

  const tulisAngka = (dari, ke) => {
    const mulai = performance.now();
    const durasi = kurangi ? 0 : 420;
    const langkah = (t) => {
      const p = durasi ? Math.min(1, (t - mulai) / durasi) : 1;
      const nilai = Math.round(dari + (ke - dari) * (1 - Math.pow(1 - p, 3)));
      hasil.textContent = rupiah.format(nilai);
      if (p < 1) requestAnimationFrame(langkah);
    };
    if (durasi) requestAnimationFrame(langkah);
    else hasil.textContent = rupiah.format(ke);
  };

  const hitung = () => {
    const jmlPorsi = Number(porsi.value);
    const jmlHarga = Number(harga.value);
    const jmlNaik = Number(naik.value);
    const omzetAwal = jmlPorsi * jmlHarga * 30;
    const tambahan = Math.round((omzetAwal * jmlNaik) / 100);

    out.porsi.textContent = String(jmlPorsi);
    out.harga.textContent = rupiah.format(jmlHarga);
    out.naik.textContent = jmlNaik + "%";
    awalEl.textContent = rupiah.format(omzetAwal);
    harianEl.textContent = rupiah.format(Math.round(tambahan / 30));
    tulisAngka(angkaTerakhir, tambahan);
    angkaTerakhir = tambahan;
    [porsi, harga, naik].forEach(isiSlider);
  };

  [porsi, harga, naik].forEach((el) => el.addEventListener("input", hitung));
  hitung();
})();
