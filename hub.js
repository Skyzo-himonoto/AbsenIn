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
    { ic:"🎨", t:"Tampilan", s:"Palet, mode gelap, animasi", key:"tampilan" },
    { ic:"📣", t:"Kirim notifikasi", s:"Pengumuman & jadwal ke anggota", key:"kirim", roles:["PENGURUS","SEKRETARIS"] },
    { ic:"🔔", t:"Pengaturan notifikasi", s:"Notifikasi untuk akun saya", key:"notifikasi" },
    { ic:"🔒", t:"Keamanan", s:"Ganti password, riwayat tindakan", key:"keamanan" },
    { ic:"👤", t:"Profil", s:"Foto, nama, bio", key:"profil" },
    { ic:"👥", t:"Anggota", s:"Tambah dan kelola anggota", key:"anggota", roles:["PENGURUS","SEKRETARIS"] },
    { ic:"🧑‍💼", t:"Akun pengurus", s:"Jabatan, nonaktifkan akun", key:"akun", roles:["PENGURUS"] },
    { ic:"💾", t:"Data & cadangan", s:"Backup dan pulihkan", key:"data", roles:["PENGURUS"] },
    { ic:"❔", t:"Bantuan", s:"Tutorial dan info aplikasi", key:"bantuan" }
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
          <button class="hub-x" type="button" aria-label="Tutup">✕</button>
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
    wrap.querySelector(".hub-x").onclick = closeHub;
    wrap.querySelector("#hubFull").onclick = () => runNative(() => navSet && navSet.click());
    wrap.querySelector("#hubSearch").oninput = e => render(e.target.value);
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

  function openHub(){
    const wrap = document.getElementById("hubWrap") || buildHub();
    wrap.hidden = false;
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
