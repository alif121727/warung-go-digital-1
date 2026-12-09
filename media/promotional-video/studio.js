/* ══════════════════════════════════════════════════════════
   studio.js — mesin animasi video promosi Warung Go Digital.

   Seluruh tampilan adalah fungsi murni dari satu nilai `t` (detik).
   Tidak ada CSS transition atau requestAnimationFrame: build-video.py
   memanggil window.renderAt(t) lalu memotret bingkai. Dengan begitu
   hasilnya sama persis di setiap render, tanpa bingkai yang terlewat.

   `window.WGD_TIMINGS` disuntikkan build-video.py:
     { layout: 'wide'|'tall', scenes: [{id, dur}], angka: {...} }
   ══════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  var TIM = window.WGD_TIMINGS || {
    layout: "wide",
    scenes: [
      { id: "masalah", dur: 10.5 },
      { id: "solusi", dur: 8.5 },
      { id: "qr", dur: 11.5 },
      { id: "app", dur: 18.0 },
      { id: "admin", dur: 9.5 },
      { id: "paket", dur: 11.0 },
      { id: "manfaat", dur: 9.5 },
      { id: "penutup", dur: 12.0 },
    ],
    angka: { omzet: 195000, rating: 4.48, transaksi: 35, mitra: 6, omzetMitra: 12650000, hari: 21 },
  };

  document.documentElement.dataset.layout = TIM.layout === "tall" ? "tall" : "wide";

  var ANGKA = TIM.angka || {};
  var SCENES = TIM.scenes;
  var TOTAL = SCENES.reduce(function (s, x) { return s + x.dur; }, 0);

  /* ── Bantuan gerak ─────────────────────────────────────── */
  var clamp = function (v, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeBack = function (t) {
    var c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  };
  var seg = function (t, a, b) { return clamp((t - a) / (b - a)); };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function set(el, o) {
    if (!el) return;
    if (o.o != null) el.style.opacity = o.o;
    if (o.x != null || o.y != null) {
      el.style.translate = (o.x || 0).toFixed(2) + "px " + (o.y || 0).toFixed(2) + "px";
    }
    if (o.s != null) el.style.scale = o.s.toFixed(4);
    if (o.r != null) el.style.rotate = o.r.toFixed(2) + "deg";
    if (o.blur != null) el.style.filter = o.blur > 0.05 ? "blur(" + o.blur.toFixed(2) + "px)" : "none";
  }

  // Kemunculan: naik sedikit, pudar masuk.
  function reveal(el, t, mulai, dur, jarak) {
    dur = dur || 0.7; jarak = jarak == null ? 30 : jarak;
    var p = easeOut(seg(t, mulai, mulai + dur));
    set(el, { o: p, y: (1 - p) * jarak, blur: (1 - p) * 6 });
    return p;
  }

  function pop(el, t, mulai, dur) {
    dur = dur || 0.55;
    var p = seg(t, mulai, mulai + dur);
    var s = lerp(0.7, 1, easeBack(p));
    set(el, { o: clamp(p * 2), s: s });
  }

  var rupiah = function (n) { return "Rp " + Math.round(n).toLocaleString("id-ID"); };
  var angkaID = function (n, d) { return Number(n).toLocaleString("id-ID", { maximumFractionDigits: d || 0 }); };

  /* ── Kumpulan adegan ───────────────────────────────────── */
  var el = {};
  ["masalah", "solusi", "qr", "app", "admin", "paket", "manfaat", "penutup"].forEach(function (id) {
    el[id] = document.getElementById("s-" + id);
  });
  el.hudScene = $("#hudScene");
  el.particles = $("#particles");

  var LABEL = {
    masalah: "01 / MASALAH",
    solusi: "02 / SOLUSI",
    qr: "03 / QR MENU",
    app: "04 / APLIKASI",
    admin: "05 / PANEL PENGELOLA",
    paket: "06 / PAKET",
    manfaat: "07 / MANFAAT",
    penutup: "08 / WARUNG GO DIGITAL",
  };

  /* Partikel penutup (deterministik). */
  var partikel = [];
  (function () {
    var seed = 20261209;
    var rnd = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    for (var i = 0; i < 34; i++) {
      var p = document.createElement("i");
      var x = rnd() * 100, y = rnd() * 100, s = 2 + rnd() * 4;
      p.style.left = x + "%";
      p.style.top = y + "%";
      p.style.width = p.style.height = s.toFixed(1) + "px";
      p.style.background = rnd() > 0.65 ? "#6ee08c" : "#f5a524";
      el.particles.appendChild(p);
      partikel.push({ node: p, x: x, y: y, fase: rnd() * 6.28, amp: 8 + rnd() * 22, dasar: 0.15 + rnd() * 0.5 });
    }
  })();

  /* ═══ 1. MASALAH ═══ */
  function adeganMasalah(t, dur) {
    var lines = $$("#s-masalah .line");
    lines.forEach(function (ln, i) { reveal(ln, t, 0.45 + i * 0.62, 0.75, 34); });
    reveal($("#s-masalah .lead"), t, 2.95, 0.8);
    reveal($("#s-masalah .kicker"), t, 0.15, 0.6, 18);

    var masuk = easeOut(seg(t, 0.5, 1.6));
    var buku = $("#s-masalah .buku");
    set(buku, { o: masuk, x: (1 - masuk) * 110, y: Math.sin(t * 0.7) * 5, r: -4 + Math.sin(t * 0.45) * 1.2 });

    $$("#s-masalah .nota").forEach(function (n, i) {
      var mulai = 1.1 + i * 0.55;
      var p = easeOut(seg(t, mulai, mulai + 0.7));
      var dasar = [-7, 4, 6][i];
      set(n, { o: p, y: (1 - p) * 26 + Math.sin(t * 0.9 + i * 2) * 7, r: dasar + Math.sin(t * 0.6 + i) * 1.5 });
    });

    var m = $("#s-masalah .maskot");
    set(m, { o: 0.18 + 0.1 * (0.5 + 0.5 * Math.sin(t * 0.8)), y: Math.sin(t * 0.5) * 8 });
  }

  /* ═══ 2. SOLUSI ═══ */
  function adeganSolusi(t, dur) {
    var lr = $(".logo-reveal");
    var p = seg(t, 0.25, 1.15);
    set(lr, { o: clamp(p * 1.6), s: lerp(0.55, 1, easeBack(p)), r: lerp(-14, 0, easeOut(p)) });

    var ring = $(".logo-ring");
    set(ring, { r: t * 14, o: 0.35 + 0.35 * Math.sin(t * 1.6) });

    var word = $(".brand-word");
    var pw = easeOut(seg(t, 0.95, 1.7));
    set(word, { o: pw, y: (1 - pw) * 24, blur: (1 - pw) * 8 });

    reveal($(".brand-sub"), t, 1.5, 0.8);
    $$(".brand-chips span").forEach(function (c, i) { reveal(c, t, 1.85 + i * 0.18, 0.55, 14); });

    // Denyut cahaya lembut di latar.
    var a = $(".bg__aurora.a1");
    if (a) set(a, { o: 0.3 + 0.16 * Math.sin(t * 0.9), s: 1 + 0.04 * Math.sin(t * 0.5) });
  }

  /* ═══ 3. QR ═══ */
  function adeganQR(t, dur) {
    reveal($("#s-qr .kicker"), t, 0.1, 0.6, 18);
    reveal($("#s-qr .h2"), t, 0.3, 0.8, 32);
    reveal($("#s-qr .lead"), t, 0.95, 0.8);
    $$("#s-qr .step").forEach(function (s, i) { reveal(s, t, 1.5 + i * 0.5, 0.6, 22); });

    var masuk = easeOut(seg(t, 0.35, 1.35));
    var phone = $("#phoneQR");
    set(phone, {
      o: masuk,
      y: (1 - masuk) * 90 + Math.sin(t * 0.7) * 4,
      r: -1.5 + Math.sin(t * 0.4) * 1.2,
      s: lerp(0.94, 1, masuk),
    });

    pop($("#qrChip"), t, 1.35, 0.6);
    var scan = $("#qrChip .qr-chip__scan");
    var fase = (t - 1.6) % 2.2;
    if (t > 1.6) {
      var y = 10 + (fase / 2.2) * 148;
      set(scan, { y: y, o: 0.9 });
    } else set(scan, { o: 0 });

    $$("#s-qr .callout").forEach(function (c, i) { pop(c, t, 2.4 + i * 0.55, 0.5); });

    // Ganti layar: menu → keranjang/bayar pada detik 6,4.
    var a = $("#shotMenu"), b = $("#shotMenu2");
    if (a && b) {
      var g = seg(t, 6.2, 6.8);
      set(a, { o: 1 - g });
      set(b, { o: g });
    }
  }

  /* ═══ 4. APLIKASI ═══ */
  function adeganApp(t, dur) {
    reveal($("#s-app .kicker"), t, 0.05, 0.55, 16);
    reveal($("#s-app .h2"), t, 0.2, 0.75, 28);

    var masuk = easeOut(seg(t, 0.35, 1.3));
    var d = $("#desktopApp");
    set(d, { o: masuk, x: (1 - masuk) * 70, y: Math.sin(t * 0.5) * 4 });

    // Empat layar bergantian.
    var potongan = [0, 4.4, 8.2, 11.8];
    var akhir = 16.4;
    var idx = 0;
    for (var i = 0; i < potongan.length; i++) if (t >= potongan[i]) idx = i;
    var opacity = [0, 0, 0, 0];
    for (var j = 0; j < 4; j++) {
      var mulai = potongan[j];
      var selesai = j < 3 ? potongan[j + 1] : akhir;
      var o = 1;
      if (t < mulai) o = 0;
      else if (t < mulai + 0.55) o = seg(t, mulai, mulai + 0.55);
      else if (t > selesai - 0.45 && j < 3) o = 1 - seg(t, selesai - 0.45, selesai);
      opacity[j] = o;
    }
    ["#shotDash", "#shotTrx", "#shotKat", "#shotLap",
     "#shotMobDash", "#shotMobTrx", "#shotMobKat", "#shotMobLap"].forEach(function (s, i) {
      var img = $(s);
      var o = opacity[i % 4];
      if (img) set(img, { o: o, s: lerp(1.015, 1, o) });
    });

    $$(".app-nav__item").forEach(function (n, i) {
      var aktif = i === idx && t >= potongan[i];
      n.classList.toggle("on", aktif);
      set(n, { o: clamp(seg(t, 1.0 + i * 0.14, 1.5 + i * 0.14)), x: aktif ? 10 : 0 });
    });

    // Angka KPI (data contoh aplikasi, bukan klaim pelanggan).
    var c = easeOut(seg(t, 1.2, 2.6));
    $("#kpiOmzet").textContent = rupiah((ANGKA.omzet || 0) * c);
    $("#kpiLaba").textContent = angkaID((ANGKA.rating || 0) * c, 2) + " / 5";
    $("#kpiTrx").textContent = Math.round((ANGKA.transaksi || 0) * c);
    $$(".kpi").forEach(function (k, i) { pop(k, t, 1.05 + i * 0.22, 0.5); });
  }

  /* ═══ 5. ADMIN ═══ */
  function adeganAdmin(t, dur) {
    reveal($("#s-admin .kicker"), t, 0.05, 0.55, 16);
    reveal($("#s-admin .h2"), t, 0.2, 0.75, 28);
    var masuk = easeOut(seg(t, 0.35, 1.35));
    var d = $("#desktopAdmin");
    set(d, { o: masuk, y: (1 - masuk) * 60, s: lerp(0.97, 1, masuk) });

    $$(".stat").forEach(function (s, i) { pop(s, t, 1.2 + i * 0.3, 0.5); });
    var c = easeOut(seg(t, 1.3, 2.8));
    $("#stMitra").textContent = Math.round((ANGKA.mitra || 0) * c);
    $("#stOmzet").textContent = rupiah((ANGKA.omzetMitra || 0) * c);
    $("#stHari").textContent = Math.round((ANGKA.hari || 0) * c);
  }

  /* ═══ 6. PAKET ═══ */
  function adeganPaket(t, dur) {
    reveal($("#s-paket .kicker"), t, 0.05, 0.55, 16);
    reveal($("#s-paket .h2"), t, 0.2, 0.75, 28);
    $$("#s-paket .plan").forEach(function (p, i) {
      var pr = reveal(p, t, 0.75 + i * 0.32, 0.75, 44);
      var utama = p.classList.contains("plan--utama");
      set(p, { s: (utama ? 1.045 : 1) * lerp(0.96, 1, pr) });
    });
    reveal($("#s-paket .subs"), t, 2.1, 0.7);
  }

  /* ═══ 7. MANFAAT ═══ */
  function adeganManfaat(t, dur) {
    reveal($("#s-manfaat .kicker"), t, 0.05, 0.55, 16);
    reveal($("#s-manfaat .h2"), t, 0.2, 0.8, 30);
    $$("#s-manfaat .benefit").forEach(function (b, i) { reveal(b, t, 0.9 + i * 0.24, 0.7, 36); });
  }

  /* ═══ 8. PENUTUP ═══ */
  function adeganPenutup(t, dur) {
    var p = seg(t, 0.2, 1.0);
    set($(".akhir-logo"), { o: clamp(p * 1.6), s: lerp(0.6, 1, easeBack(p)), r: lerp(-10, 0, easeOut(p)) });
    reveal($(".akhir-nama"), t, 0.55, 0.8, 26);
    reveal($(".akhir-tag"), t, 1.0, 0.9, 22);
    reveal($(".akhir-url"), t, 1.65, 0.7, 18);
    reveal($(".akhir-cta"), t, 2.1, 0.7, 18);
    reveal($(".akhir-wa"), t, 2.45, 0.7, 14);

    partikel.forEach(function (p2) {
      var y = Math.sin(t * 0.5 + p2.fase) * p2.amp;
      var x = Math.cos(t * 0.35 + p2.fase) * p2.amp * 0.5;
      set(p2.node, { x: x, y: y, o: p2.dasar + 0.28 * (0.5 + 0.5 * Math.sin(t * 1.1 + p2.fase)) });
    });
  }

  var FUNGSI = {
    masalah: adeganMasalah,
    solusi: adeganSolusi,
    qr: adeganQR,
    app: adeganApp,
    admin: adeganAdmin,
    paket: adeganPaket,
    manfaat: adeganManfaat,
    penutup: adeganPenutup,
  };

  /* ── Render satu waktu ─────────────────────────────────── */
  var awal = 0;
  var rentang = SCENES.map(function (s) {
    var r = { id: s.id, mulai: awal, dur: s.dur, selesai: awal + s.dur };
    awal += s.dur;
    return r;
  });

  window.renderAt = function (t) {
    t = clamp(t, 0, TOTAL);
    rentang.forEach(function (r) {
      var node = el[r.id];
      if (!node) return;
      var lokal = t - r.mulai;
      // Adegan bersambung: yang lama masih memudar selama 0,55 detik pertama
      // adegan baru, sehingga tidak ada satu bingkai kosong di titik potong.
      var p = clamp(lokal / 0.55) * clamp((r.dur + 0.55 - lokal) / 0.55);
      // Gerak masuk/keluar halus: adegan baru datang dari kanan, yang lama pergi ke kiri.
      var x = 0;
      if (lokal < 0.55) x = (1 - easeOut(clamp(lokal / 0.55))) * 46;
      else if (lokal > r.dur - 0.55) x = -easeOut(clamp((lokal - (r.dur - 0.55)) / 0.55)) * 46;
      node.style.opacity = p;
      node.style.translate = x.toFixed(2) + "px 0px";
      node.style.visibility = p > 0.002 ? "visible" : "hidden";
      if (lokal >= -0.55 && lokal <= r.dur + 0.55) {
        FUNGSI[r.id](clamp(lokal, 0, r.dur), r.dur);
      }
    });

    // Label HUD mengikuti adegan yang paling dominan.
    var aktif = rentang[0];
    rentang.forEach(function (r) { if (t >= r.mulai) aktif = r; });
    if (el.hudScene) el.hudScene.textContent = LABEL[aktif.id] || "";

    // Aurora bergeser sangat lambat sepanjang video.
    var a2 = $(".bg__aurora.a2"), a3 = $(".bg__aurora.a3");
    if (a2) set(a2, { x: Math.sin(t * 0.08) * 80, y: Math.cos(t * 0.06) * 60 });
    if (a3) set(a3, { x: Math.cos(t * 0.07) * 90, y: Math.sin(t * 0.09) * 70 });
  };

  window.WGD_TOTAL = TOTAL;
  window.WGD_SCENES = rentang;
  window.renderAt(0);
})();
