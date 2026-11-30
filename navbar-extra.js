// Navigasi bawah melayang. Tombol menuju section di halaman (data-go="#id"), "top" ke atas, "settings" membuka Pengaturan.
// Sembunyi saat scroll ke bawah, muncul lagi saat scroll ke atas. Tombol yang tujuannya tidak ada di halaman disembunyikan.
const nav = document.getElementById("bnav");
if (nav) {
  document.body.classList.add("has-bnav");
  const items = [...nav.querySelectorAll(".bnav-btn")];
  items.forEach(b => {
    const go = b.dataset.go;
    if (go && go.startsWith("#") && !document.querySelector(go)) b.hidden = true;
  });
  const setOn = b => items.forEach(x => x.classList.toggle("on", x === b));

  items.forEach(b => {
    b.addEventListener("pointerdown", ev => {
      // riak (ripple) dari titik sentuh
      const rect = b.getBoundingClientRect(), size = Math.max(rect.width, rect.height);
      const r = document.createElement("span");
      r.className = "bnav-ripple";
      r.style.width = r.style.height = size + "px";
      r.style.left = (ev.clientX - rect.left - size / 2) + "px";
      r.style.top = (ev.clientY - rect.top - size / 2) + "px";
      b.appendChild(r);
      r.addEventListener("animationend", () => r.remove(), { once: true });
    });
    b.addEventListener("click", () => {
      b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
      const go = b.dataset.go;
      if (go === "settings") { window.openSettings?.("home"); return; }
      setOn(b);
      if (go === "top") { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      document.querySelector(go)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // Sembunyi saat scroll ke bawah, muncul saat scroll ke atas (ambang kecil agar tidak berkedip).
  let last = window.scrollY, ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY, dy = y - last;
      if (y < 80) nav.classList.remove("bnav-hide");
      else if (dy > 8) nav.classList.add("bnav-hide");
      else if (dy < -8) nav.classList.remove("bnav-hide");
      if (Math.abs(dy) > 8) last = y;
      ticking = false;
    });
  }, { passive: true });
}

// Reveal on scroll (sekali saja): hanya konten yang masih di bawah layar saat dibuka yang dinaikkan saat masuk.
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
  document.querySelectorAll("main section.card, main section.stats").forEach(el => {
    if (el.hidden || el.id === "akunBanner") return;
    if (el.getBoundingClientRect().top > innerHeight * 0.9) { el.classList.add("rv"); io.observe(el); }
  });
}

// Pintasan di Pengaturan: tutup panel lalu geser ke bagian tujuan.
document.addEventListener("click", e => {
  const j = e.target.closest("[data-jump]");
  if (j) {
    document.getElementById("drwClose")?.click();
    setTimeout(() => document.querySelector(j.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" }), 280);
    return;
  }
  const f = e.target.closest("[data-fs]");
  if (f) {
    const v = f.dataset.fs || "";
    document.documentElement.classList.remove("fs-l", "fs-xl");
    if (v) document.documentElement.classList.add(v);
    try { localStorage.setItem("absenin_fs", v); } catch {}
  }
});
try { const v = localStorage.getItem("absenin_fs"); if (v) document.documentElement.classList.add(v); } catch {}

// Keterangan panjang di dashboard pengurus/sekretaris disembunyikan di balik tombol "ⓘ Keterangan".
// Teksnya tidak dihapus, hanya bisa dibuka/ditutup supaya layar tidak penuh.
if (document.querySelector("main")) {
  document.querySelectorAll("main section.card p.muted").forEach(p => {
    if (p.dataset.kt || p.textContent.trim().length < 110) return;
    p.dataset.kt = "1";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "kt-btn";
    b.textContent = "ⓘ Keterangan";
    b.setAttribute("aria-expanded", "false");
    p.classList.add("kt-body");
    p.before(b);
    b.addEventListener("click", () => {
      document.querySelectorAll(".kt-pop").forEach(x => x.remove());
      const pop = document.createElement("div");
      pop.className = "kt-pop";
      pop.setAttribute("role", "status");
      pop.textContent = p.textContent.trim();
      document.body.appendChild(pop);
      requestAnimationFrame(() => requestAnimationFrame(() => pop.classList.add("show")));
      const tutup = () => { pop.classList.remove("show"); setTimeout(() => pop.remove(), 300); };
      pop.addEventListener("click", tutup);
      setTimeout(tutup, 4000);
      const luar = ev => { if (!pop.contains(ev.target)) { tutup(); document.removeEventListener('pointerdown', luar, true); } };
      setTimeout(() => document.addEventListener('pointerdown', luar, true), 0);
    });
  });
}

// Animasi tombol: tombol mengecil sedikit saat ditekan, dan ada riak dari titik sentuh.
document.addEventListener("pointerdown", ev => {
  const b = ev.target.closest(".btn, .kt-btn");
  if (!b || b.disabled || b.getAttribute("aria-disabled") === "true") return;
  const rect = b.getBoundingClientRect(), size = Math.max(rect.width, rect.height);
  const r = document.createElement("span");
  r.className = "btn-ripple";
  r.style.width = r.style.height = size + "px";
  r.style.left = (ev.clientX - rect.left - size / 2) + "px";
  r.style.top = (ev.clientY - rect.top - size / 2) + "px";
  b.appendChild(r);
  r.addEventListener("animationend", () => r.remove(), { once: true });
}, { passive: true });

// Tampilan memuat & angka: teks "Memuat..." jadi kerangka berkilau, dan angka statistik naik dari 0 (sekali saja).
// Tidak mengubah teks apa pun, hanya tampilannya.
(function visualPolish(){
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let queued = false;
  const markSkeleton = () => {
    document.querySelectorAll("main *").forEach(el => {
      if (el.children.length) return;
      const t = el.textContent.trim();
      if (/^Memuat(\.\.\.|…)/.test(t)) el.classList.add("skel");
      else el.classList.remove("skel");
    });
  };
  const countUp = el => {
    const to = Number(el.textContent.trim());
    if (reduce || !Number.isFinite(to) || to <= 0) return;
    el.dataset.cu = "1";
    const start = performance.now(), dur = 700;
    const step = now => {
      const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(to * e));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const runCount = () => {
    document.querySelectorAll("main .stat .num").forEach(el => {
      if (el.dataset.cu) return;
      if (/^\d+$/.test(el.textContent.trim()) && Number(el.textContent.trim()) > 0) countUp(el);
    });
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; markSkeleton(); runCount(); });
  };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true });
  schedule();
})();

// Animasi sukses (tahap 1): centang dengan cincin dan konfeti kecil. Dipanggil saat absen berhasil atau izin disetujui.
// Tanpa teks baru; pesan toast yang sudah ada tetap tampil.
window.successBurst = function () {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const wrap = document.createElement("div");
  wrap.className = "sb-wrap";
  wrap.setAttribute("aria-hidden", "true");
  const dots = 14, colors = ["#f59b22", "#ffad32", "#16845b", "#ff6a16", "#ffd7a1"];
  let html = '<div class="sb-ring"></div><div class="sb-check"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>';
  for (let i = 0; i < dots; i++) {
    const a = (i / dots) * Math.PI * 2, d = 90 + (i % 3) * 18;
    html += `<i class="sb-dot" style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;background:${colors[i % colors.length]};animation-delay:${(i % 4) * 25}ms"></i>`;
  }
  wrap.innerHTML = html;
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 1300);
};

// Tahap 2: kartu yang memuat tabel (riwayat absen/kas, rekap, izin) bisa dibuka/ditutup dengan panah.
// Hanya membungkus isi di bawah judul; teks tidak diubah dan kondisi awal tetap terbuka.
(function expandableCards(){
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("main section.card").forEach(sec => {
    if (sec.dataset.xc || !sec.querySelector(":scope > .table-wrap, :scope > div > .table-wrap, :scope .table-wrap")) return;
    const kids = [...sec.children];
    if (kids.length < 2) return;
    sec.dataset.xc = "1";
    const head = kids[0];
    const body = document.createElement("div");
    body.className = "xc-body";
    const inner = document.createElement("div");
    inner.className = "xc-inner";
    kids.slice(1).forEach(k => inner.appendChild(k));
    body.appendChild(inner);
    sec.appendChild(body);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "xc-btn";
    btn.setAttribute("aria-expanded", "true");
    btn.setAttribute("aria-label", "Buka atau tutup bagian ini");
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    head.classList.add("xc-head");
    head.appendChild(btn);
    btn.addEventListener("click", () => {
      const closed = sec.classList.toggle("xc-closed");
      btn.setAttribute("aria-expanded", String(!closed));
    });
    if (reduce) body.style.transition = "none";
  });
})();

// Tahap 9: anti double-submit. Tombol aksi (bukan navigasi/ikon) tidak bisa dikirim ulang dalam 1,2 detik.
// Dipasang di fase capture supaya berjalan sebelum handler tombol.
document.addEventListener("click", e => {
  const b = e.target.closest("button.btn, a.btn, .btn[type='submit']");
  if (!b || b.closest(".bnav") || b.hasAttribute("data-go") || b.hasAttribute("data-jump") || b.hasAttribute("data-fs")) return;
  if (b.dataset.busy) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  b.dataset.busy = "1";
  setTimeout(() => { delete b.dataset.busy; }, 1200);
}, true);

// Tahap 5: pencarian global. Tombol kaca pembesar membuka kotak cari; hasilnya menu di navbar (langsung dibuka).
(function globalSearch(){
  const nav = document.getElementById("bnav");
  if (!nav) return;
  const items = [...nav.querySelectorAll(".bnav-btn")].map(b => ({ label: b.getAttribute("aria-label") || b.textContent.trim(), go: b.dataset.go, el: b }));
  // Pencarian menu tambahan (hanya bagian yang ada di halaman ini)
  [["Izin","#verifikasi"],["Absen manual","#manual"],["Reset password","#reset"],["Laporan periode","#laporan"],["Peringkat poin","#peringkat"],["Permintaan akun","fn:permintaanAkun"],["Riwayat perubahan","fn:riwayatPerubahan"],["Kalender","fn:kalender"],["Papan aktivitas","fn:papanAktivitas"],["Tugas","fn:tugas"],["Portofolio","fn:portofolio"],["Bantuan","fn:bantuan"]]
    .filter(([, sel]) => (sel === "fn:riwayatPerubahan" ? !!document.querySelector("#signupCard") : true) && (sel.startsWith("fn:") || document.querySelector(sel)))
    .forEach(([label, sel]) => items.push({ label, go: sel, el: { click: () => { if (sel.startsWith("fn:")) { window[sel.slice(3)]?.(); return; } document.querySelector(sel)?.scrollIntoView({ behavior: "smooth", block: "start" }); } } }));
  // tombol pemicu
  const trig = document.createElement("button");
  trig.type = "button";

  trig.setAttribute("aria-label", "Cari");
  trig.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>';
  const host = document.querySelector(".top-actions") || document.querySelector("main");
  const navEl = document.getElementById("bnav");
  trig.className = "srch-btn bnav-fab";
  // Tombol cari di navbar dihapus: pencarian dibuka lewat tombol "Cari" (GPT) yang sudah diberi warna palet.
  // kotak cari
  const pal = document.createElement("div");
  pal.className = "pal";
  pal.innerHTML = '<div class="pal-card" role="dialog" aria-modal="true"><input class="pal-in" type="search" placeholder="Cari menu" aria-label="Cari menu"><div class="pal-list"></div></div>';
  document.body.appendChild(pal);
  const inp = pal.querySelector(".pal-in"), list = pal.querySelector(".pal-list");
  const render = q => {
    const t = q.trim().toLowerCase();
    const menu = items.filter(i => !t || i.label.toLowerCase().includes(t)).map(i => ({ label: i.label, act: () => i.el.click() }));
    const extra = (window.absenInExtra ? window.absenInExtra(q) : []).map(x => ({ label: x.label, act: x.run }));
    list.innerHTML = "";
    [...menu, ...extra].forEach(i => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "pal-item"; b.textContent = i.label;
      b.addEventListener("click", () => { close(); i.act(); });
      list.appendChild(b);
    });
  };
  const open = () => { pal.classList.add("on"); render(""); inp.value = ""; inp.focus(); };
  window.absenInOpenSearch = open;
  const close = () => { pal.classList.remove("on"); inp.value = ""; };
  trig.addEventListener("click", () => open());
  inp.addEventListener("input", () => render(inp.value));
  inp.addEventListener("keydown", e => {
    if (e.key === "Enter") { const first = list.querySelector(".pal-item"); if (first) first.click(); }
    if (e.key === "Escape") close();
  });
  pal.addEventListener("click", e => { if (e.target === pal) close(); });
  document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); } });
})();

// Tombol Scan QR besar di kartu status: meneruskan klik ke tombol pemindai yang sudah ada (fungsi tidak berubah).
document.getElementById("scanCta")?.addEventListener("click", () => document.getElementById("scanBtn")?.click());

// Foto profil: baris tombol Ganti foto / Selfie / Hapus foto disembunyikan. Semua aksinya dibuka dengan menekan foto bulat.
(function fotoMenu(){
  document.addEventListener("click", e => {
    const p = e.target.closest("#pfPhoto");
    if (!p) return;
    const grp = [...document.querySelectorAll(".pf-group")].find(g => /Foto profil/i.test(g.textContent));
    if (!grp) return;
    grp.style.display = "none";
    const pilihan = [...grp.querySelectorAll("button, label")].filter(x => x.textContent.trim());
    if (!pilihan.length) return;
    document.querySelectorAll(".fm").forEach(x => x.remove());
    const m = document.createElement("div");
    m.className = "fm on";
    const card = document.createElement("div");
    card.className = "fm-card";
    const judul = document.createElement("div");
    judul.className = "fm-judul";
    judul.textContent = "Foto profil";
    card.appendChild(judul);
    pilihan.forEach(src => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "fm-btn";
      b.textContent = src.textContent.trim();
      b.addEventListener("click", () => { m.remove(); src.click(); });
      card.appendChild(b);
    });
    const batal = document.createElement("button");
    batal.type = "button";
    batal.className = "fm-btn fm-batal";
    batal.textContent = "Tutup";
    batal.addEventListener("click", () => m.remove());
    card.appendChild(batal);
    m.appendChild(card);
    m.addEventListener("click", ev => { if (ev.target === m) m.remove(); });
    document.body.appendChild(m);
  }, true);
})();

// Empty state: ikon kotak kosong kecil di depan teks "Belum ada ..." (teks tidak diubah).
(function emptyIcon(){
  const SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13l3-8h12l3 8"/><path d="M3 13v6h18v-6h-5l-2 3h-4l-2-3z"/></svg>';
  const pasang = () => {
    document.querySelectorAll("main .muted, main td, main .dtl-row, #pane-home .muted, #pane-home .muted").forEach(el => {
      if (el.dataset.esi || el.children.length) return;
      if (!/^Belum ada/.test(el.textContent.trim())) return;
      el.dataset.esi = "1";
      const s = document.createElement("span");
      s.className = "es-ico";
      s.innerHTML = SVG;
      el.prepend(s);
    });
  };
  pasang();
  new MutationObserver(() => pasang()).observe(document.body, { childList: true, subtree: true });
})();

// Baris Ganti foto / Selfie / Hapus foto disembunyikan sejak awal (aksinya ada di menu foto bulat).
(function sembunyikanBarisFoto(){
  const cari = () => {
    document.querySelectorAll(".pf-group").forEach(g => {
      if (/Foto profil/i.test(g.textContent) && g.style.display !== "none") g.style.display = "none";
    });
  };
  cari();
  new MutationObserver(cari).observe(document.body, { childList: true, subtree: true });
})();

// Status absen (dashboard siswa): satu jalur ke pemindai. Tekan kartu status langsung buka kamera.
(function statusKeKamera(){
  const kartu = document.getElementById("sessDist")?.closest("section");
  const stats = document.querySelector("main section.stats");
  if (kartu && stats && stats.nextElementSibling !== kartu) stats.after(kartu);
  if (!kartu) return;
  kartu.style.cursor = "pointer";
  const kotakKamera = document.getElementById("scannerBox");
  if (kotakKamera) kartu.after(kotakKamera);
  kartu.addEventListener("click", e => {
    if (e.target.closest("button,a,input,select,textarea")) return;
    document.getElementById("scanBtn")?.click();
    setTimeout(() => document.getElementById("scannerBox")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
  });
})();

// Pencarian "Permintaan akun": cari bagian yang berjudul "Permintaan akun baru" lalu tampilkan.
window.permintaanAkun = function () {
  const sec = [...document.querySelectorAll("main section")].find(s => /Permintaan akun baru/.test(s.textContent));
  if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
};

// Tombol "Cari" (GPT) dipakai untuk pencarian kita, supaya hanya ada satu pencarian.
document.addEventListener("click", e => {
  const f = e.target.closest(".global-search-fab");
  if (!f) return;
  e.preventDefault(); e.stopImmediatePropagation();
  window.absenInOpenSearch?.();
}, true);
