function ikonSvg(p){return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';}
// ===== MENU PENGATURAN TERPADU: satu tombol di navbar; isinya semua item navbar + kategori pengaturan =====
(function(){
  const navSet = document.querySelector('#bnav [data-go="settings"]');
  const ROLE = (document.body.dataset.role || "SISWA").toUpperCase();
  let bypass = false;

  // Pasang guard hanya di tombol Pengaturan navbar (avatar profil tidak lagi dicegat)
  if (navSet){
    navSet.addEventListener("click", function(e){
      if (bypass) return;
      e.preventDefault(); e.stopImmediatePropagation();
      openHub();
    }, true);
  }

  const KATEGORI = [
    { ic:ikonSvg('<path d="M12 22a10 10 0 1 1 10-10c0 2.5-2 3-3.5 3H16a2 2 0 0 0-1 3.7 2 2 0 0 1-1 3.8z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16.5" cy="10.5" r="1"/>'), t:"Tampilan", s:"Palet, mode gelap, animasi", key:"tampilan" },
    { ic:ikonSvg('<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 8a5 5 0 0 1 0 8"/>'), t:"Kirim notifikasi", s:"Pengumuman & jadwal ke anggota", key:"kirim", roles:["PENGURUS","SEKRETARIS"] },
    { ic:ikonSvg('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>'), t:"Pengaturan notifikasi", s:"Notifikasi untuk akun saya", key:"notifikasi" },
    { ic:ikonSvg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'), t:"Keamanan", s:"Ganti password, riwayat tindakan", key:"keamanan" },
    { ic:ikonSvg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'), t:"Profil", s:"Foto, nama, bio", key:"profil" },
    { ic:ikonSvg('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.3 3-6 7-6s7 2.7 7 6M16 3.1a4 4 0 0 1 0 7.8M22 21c0-2.7-1.7-5-4-5.7"/>'), t:"Anggota", s:"Tambah dan kelola anggota", key:"anggota", roles:["PENGURUS","SEKRETARIS"] },
    { ic:ikonSvg('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'), t:"Akun pengurus", s:"Jabatan, nonaktifkan akun", key:"akun", roles:["PENGURUS"] },
    { ic:ikonSvg('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'), t:"Data & cadangan", s:"Backup dan pulihkan", key:"data", roles:["PENGURUS"] },
    { ic:ikonSvg('<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>'), t:"Bantuan", s:"Tutorial dan info aplikasi", key:"bantuan" }
  ];
  const cocokRole = it => !it.roles || it.roles.includes(ROLE);

  // Item navbar diambil langsung dari navbar yang ada, supaya isinya sama persis per role
  function itemNavbar(){
    return [...document.querySelectorAll('#bnav .bnav-btn')]
      .filter(b => b.dataset.go !== "settings")
      .map(b => ({
        ic: (b.querySelector('svg') ? b.querySelector('svg').outerHTML : "•"),
        t: b.getAttribute('aria-label') || b.textContent.trim(),
        s: "Buka halaman",
        el: b
      }));
  }

  function buildHub(){
    const wrap = document.createElement("div");
    wrap.id = "hubWrap"; wrap.hidden = true;
    wrap.innerHTML = `<div class="hub-bg"></div>
      <div class="hub-sheet" role="dialog" aria-label="Menu">
        <div class="hub-handle"></div>
        <div class="hub-head">
          <div><div class="hub-title">Menu</div><div class="hub-sub">Semua halaman dan pengaturan</div></div>
        </div>
        <input class="hub-search" id="hubSearch" type="search" placeholder="Cari halaman atau fitur…" autocomplete="off">
        <div class="hub-sec">Halaman</div>
        <div class="hub-grid" id="hubNav"></div>
        <div class="hub-sec">Pengaturan</div>
        <div class="hub-grid" id="hubGrid"></div>
        <button class="hub-full" type="button" id="hubFull">Buka pengaturan lengkap ›</button>
      </div>`;
    document.body.appendChild(wrap);
    wrap.querySelector(".hub-bg").onclick = closeHub;
    wrap.querySelector("#hubFull").onclick = () => runNative(() => navSet && navSet.click());
    wrap.querySelector("#hubSearch").oninput = e => render(e.target.value);
    attachGeserHub(wrap.querySelector(".hub-sheet"));
    return wrap;
  }

  function cardHTML(it, idx, kind){
    return `<button class="hub-item" type="button" data-kind="${kind}" data-i="${idx}">
      <span class="hub-ic">${it.ic}</span>
      <span class="hub-tx"><b>${it.t}</b><small>${it.s}</small></span>
      <span class="hub-ch">›</span></button>`;
  }

  let NAV = [], KAT = [];
  function render(q){
    const s = (q || "").toLowerCase().trim();
    NAV = itemNavbar();
    KAT = KATEGORI.filter(cocokRole);
    const nav = NAV.filter(it => !s || (it.t + " " + it.s).toLowerCase().includes(s));
    const kat = KAT.filter(it => !s || (it.t + " " + it.s).toLowerCase().includes(s));
    const elNav = document.getElementById("hubNav");
    const elKat = document.getElementById("hubGrid");
    elNav.innerHTML = nav.map((it) => cardHTML(it, NAV.indexOf(it), "nav")).join("");
    elKat.innerHTML = kat.map((it) => cardHTML(it, KAT.indexOf(it), "kat")).join("");
    if (!nav.length && !kat.length) elKat.innerHTML = `<div class="hub-empty">Tidak ada yang cocok dengan "${q}"</div>`;
    document.querySelectorAll("#hubWrap .hub-item").forEach(b => b.onclick = () => {
      if (b.dataset.kind === "nav") runNav(NAV[+b.dataset.i]);
      else runKat(KAT[+b.dataset.i]);
    });
    document.querySelectorAll(".hub-sec").forEach((h,i) => { h.hidden = (i===0 && !nav.length) || (i===1 && !kat.length); });
  }

  // ===== Geser menu: tarik ke bawah, menu mengecil mengikuti jari =====
  // Lepas dengan tepi atas di bawah tengah layar: menu tutup. Di atas tengah: kembali dengan spring.
  let hg = null;
  function letakHub(sh, dy, p) {
    sh.style.setProperty("transform", "translateY(" + dy + "px) scale(" + (1 - 0.08 * p) + ")", "important");
    sh.style.borderRadius = (24 + 8 * p) + "px";
  }
  function resetHubSheet() {
    const sh = document.querySelector("#hubWrap .hub-sheet");
    if (!sh) return;
    sh.style.removeProperty("transform");
    sh.style.borderRadius = "";
    sh.style.transition = "";
  }
  function pegasHub(sh, dyAwal, target, selesai) {
    let x = dyAwal, v = 0, last = performance.now();
    const k = 320, c = 28;
    const langkah = now => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const a = -k * (x - target) - c * v;
      v += a * dt;
      x += v * dt;
      letakHub(sh, x, Math.min(1, Math.max(0, x / (sh.offsetHeight * 0.6))));
      if (Math.abs(x - target) < 0.5 && Math.abs(v) < 0.5) {
        letakHub(sh, target, target > 0 ? 1 : 0);
        if (selesai) selesai();
        return;
      }
      requestAnimationFrame(langkah);
    };
    requestAnimationFrame(langkah);
  }
  function attachGeserHub(sh) {
    if (!sh || sh.dataset.geser === "1") return;
    sh.dataset.geser = "1";
    // Gesture hanya dipasang di kepala menu (handle & judul). Isi menu tidak disentuh: scroll dan tap normal.
    sh.querySelectorAll(".hub-handle, .hub-head").forEach(el => {
      el.style.touchAction = "none";
      el.addEventListener("pointerdown", e => {
        // Sentuh di kepala: langsung tangkap pointer dan matikan transisi, supaya jari dan sheet selalu sinkron.
        hg = { x0: e.clientX, y0: e.clientY, dy: 0, aktif: false, id: e.pointerId };
        sh.style.transition = "none";
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
      });
      el.addEventListener("pointermove", e => {
        if (!hg || hg.id !== e.pointerId) return;
        const mentah = e.clientY - hg.y0;
        if (!hg.aktif) {
          if (mentah < 4) return;
          hg.aktif = true;
          sh.style.userSelect = "none";
        }
        hg.dy = Math.max(0, mentah);
        letakHub(sh, hg.dy, Math.min(1, hg.dy / (sh.offsetHeight * 0.6)));
      });
      const lepas = e => {
        if (!hg || hg.id !== e.pointerId) return;
        const g = hg;
        hg = null;
        sh.style.userSelect = "";
        if (!g.aktif) return;
        if (sh.getBoundingClientRect().top > innerHeight * 0.5) {
          pegasHub(sh, g.dy, sh.offsetHeight + 80, () => closeHub());
        } else {
          pegasHub(sh, g.dy, 0, () => { sh.style.transition = ""; });
        }
      };
      el.addEventListener("pointerup", lepas);
      el.addEventListener("pointercancel", lepas);
    });
  }

  function openHub(){
    const wrap = document.getElementById("hubWrap") || buildHub();
    wrap.hidden = false;
    resetHubSheet();
    document.getElementById("hubSearch").value = "";
    render("");
    requestAnimationFrame(() => wrap.classList.add("open"));
  }
  function closeHub(){
    const wrap = document.getElementById("hubWrap");
    if (!wrap) return;
    wrap.classList.remove("open");
    setTimeout(() => { wrap.hidden = true; }, 280);
  }
  function runNav(it){
    closeHub();
    setTimeout(() => { if (it && it.el) it.el.click(); }, 260);
  }
  function runKat(it){
    closeHub();
    if (it.key === "kirim"){
      setTimeout(() => {
        const beranda = NAV.find(n => /beranda/i.test(n.t));
        if (beranda && beranda.el) beranda.el.click();
        setTimeout(() => {
          const f = document.getElementById("annForm");
          if (f) { f.scrollIntoView({ behavior:"smooth", block:"center" }); const t = document.getElementById("annText") || f.querySelector("textarea,input"); if (t) t.focus({ preventScroll:true }); }
        }, 700);
      }, 260);
      return;
    }
    // Buka panel Pengaturan langsung ke bagiannya (window.openSettings dari settings.js)
    const PANE = { profil:"profil", tampilan:"tampilan", notifikasi:"notif", keamanan:"aman", akun:"staff", data:"data" };
    if (PANE[it.key] && typeof window.openSettings === "function" && it.key !== "profil"){
      setTimeout(() => { bypass = true; try { window.openSettings(PANE[it.key]); } finally { bypass = false; } }, 260);
      return;
    }
    setTimeout(() => {
      if (it.key === "profil"){
        const av = document.getElementById("heroAvatar"); if (av) av.click(); return;
      }
      bypass = true;
      try { if (navSet) navSet.click(); } finally { bypass = false; }
      setTimeout(() => focusSection(it.key), 350);
    }, 260);
  }
  function runNative(fn){
    closeHub();
    setTimeout(() => { bypass = true; try { fn(); } finally { bypass = false; } }, 260);
  }
  function focusSection(key){
    const words = { tampilan:"tampilan", notifikasi:"notifikasi", keamanan:"keamanan", anggota:"anggota",
      akun:"akun pengurus", data:"data", bantuan:"bantuan" };
    const w = words[key]; if (!w) return;
    const hit = [...document.querySelectorAll(".settings-row, .row, button, a, h3, h2")]
      .find(el => (el.textContent || "").trim().toLowerCase().startsWith(w));
    if (hit) hit.scrollIntoView({ behavior:"smooth", block:"center" });
  }
})();
