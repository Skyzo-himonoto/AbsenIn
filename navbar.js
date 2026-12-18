// AbsenIn: bottom navigation as six independent in-page screens.
// Existing sections remain mounted in the DOM so Firebase/app modules keep their references.
const nav = document.getElementById("bnav");
const main = document.querySelector("main.shell");
if (nav && main) {
  document.body.classList.add("has-bnav", "has-page-nav");
  const role = document.body.dataset.page || "admin";
  const buttons = [...nav.querySelectorAll(".bnav-btn")];
  const titleMap = {home:"Beranda", absen:"Absen", anggota:"Anggota", kas:"Kas", laporan:"Laporan", izin:"Izin", aktivitas:"Aktivitas", info:"Informasi"};
  const heading = document.createElement("div");
  heading.className = "page-view-heading";
  heading.hidden = true;
  main.insertBefore(heading, main.querySelector("section"));

  const textOf = el => (el.innerText || el.textContent || "").toLowerCase();
  const sectionId = el => el.id || "";
  const assign = (el, view) => { el.dataset.pageView = view; };
  const sections = [...main.querySelectorAll(":scope > section")];

  // Home overview: live mirrors of the existing app counters (no duplicate backend writes).
  const home = document.createElement("section");
  home.id = "homeLive"; home.className = "home-live card"; home.dataset.pageView = "home";
  home.innerHTML = `<div class="home-live-head"><div><div class="eyebrow">PUSAT AKTIVITAS</div><h2>Ringkasan hari ini</h2><p class="muted">Informasi utama AbsenIn dalam satu tampilan.</p></div><span class="live-chip"><i></i> LIVE</span></div>
    <div class="home-metrics"><article class="home-metric"><span>Anggota</span><b data-mirror="memberCount">—</b><small>Terdaftar</small></article><article class="home-metric"><span>Hadir hari ini</span><b data-mirror="presentCount">—</b><small>Absensi tercatat</small></article><article class="home-metric"><span>Perlu tindak lanjut</span><b data-mirror="pendingCount">—</b><small>Izin menunggu</small></article></div>
    <div class="home-lower"><div class="home-chart"><div class="section-head"><div><div class="eyebrow">PROGRES</div><h3>Aktivitas kehadiran</h3></div><span class="pill">Hari ini</span></div><div class="home-progress"><i data-home-progress></i></div><div class="home-chart-foot"><span>Persentase anggota tercatat hari ini</span><b data-home-rate>Memuat data…</b></div></div>
    <div class="home-activity"><div class="eyebrow">AKTIVITAS TERBARU</div><div id="homeActivity"><p class="muted">Aktivitas akan tampil saat data tersedia.</p></div></div></div>
    <div class="home-shortcuts"><button type="button" data-home-go="absen"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg> <span>Buka Absen</span></button><button type="button" data-home-go="anggota"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg> <span>Kelola Anggota</span></button><button type="button" data-home-go="kas">▣ <span>Kelola Kas</span></button><button type="button" data-home-go="laporan">⌁ <span>Lihat Laporan</span></button></div>`;
  const statsAnchor = main.querySelector(":scope > section.stats");
  (statsAnchor || heading).after(home);
  sections.push(home);

  // Universal search stays outside the six primary destinations.
  const searchDock = document.createElement("button"); searchDock.className = "global-search-fab"; searchDock.type = "button";
  searchDock.setAttribute("aria-label", "Pencarian global"); searchDock.innerHTML = `<span>⌕</span><small>Cari</small>`;
  document.body.append(searchDock);
  const searchLayer = document.createElement("div"); searchLayer.className = "global-search-layer"; searchLayer.hidden = true;
  searchLayer.innerHTML = `<div class="global-search-panel" role="dialog" aria-modal="true" aria-label="Pencarian global"><div class="global-search-top"><div><div class="eyebrow">PENCARIAN GLOBAL</div><h2>Temukan apa saja</h2></div><button type="button" class="icon-btn" data-search-close><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><input class="input" type="search" id="globalSearchInput" placeholder="Cari anggota, absensi, kas, laporan…" autocomplete="off"><div id="globalSearchResults" class="global-search-results"><p class="muted">Ketik kata kunci untuk mencari konten yang sudah tersedia di halaman.</p></div></div>`;
  document.body.append(searchLayer);
  searchDock.addEventListener("click",()=>{searchLayer.hidden=false;setTimeout(()=>searchLayer.querySelector("input")?.focus(),50);});
  searchLayer.querySelector("[data-search-close]").addEventListener("click",()=>searchLayer.hidden=true);
  searchLayer.addEventListener("click",e=>{if(e.target===searchLayer)searchLayer.hidden=true;});
  searchLayer.querySelector("input").addEventListener("input",e=>{
    const q=e.target.value.trim().toLowerCase(), out=searchLayer.querySelector("#globalSearchResults");
    if(!q){out.innerHTML='<p class="muted">Ketik kata kunci untuk mencari.</p>';return;}
    const hits=[];
    main.querySelectorAll(":scope > section").forEach(sec=>{const txt=(sec.innerText||"").toLowerCase();if(txt.includes(q)){const h=sec.querySelector("h1,h2,h3")?.textContent||sec.id||"Konten";hits.push({title:h,view:sec.dataset.pageView||"home",id:sec.id});}});
    out.innerHTML=hits.length?hits.slice(0,12).map((h,i)=>`<button type="button" class="global-search-hit" data-hit-view="${h.view}" data-hit-id="${h.id}"><b>${h.title.replace(/[<>]/g,"")}</b><small>Buka halaman ${titleMap[h.view]||"Beranda"}</small></button>`).join(""):'<p class="muted">Tidak ada hasil pada konten yang sedang dimuat.</p>';
  });
  searchLayer.addEventListener("click",e=>{const hit=e.target.closest("[data-hit-view]");if(!hit)return;show(hit.dataset.hitView);searchLayer.hidden=true;setTimeout(()=>{const target=document.getElementById(hit.dataset.hitId);target?.scrollIntoView({behavior:"smooth",block:"start"});},120);});
  home.querySelectorAll("[data-home-go]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.homeGo)));
  const mirror = () => {
    ["memberCount","presentCount","pendingCount"].forEach(id=>{const src=document.getElementById(id),dst=home.querySelector(`[data-mirror="${id}"]`);if(src&&dst){const value=src.textContent.trim()||"0";if(dst.textContent!==value){dst.textContent=value;dst.classList.remove("count-pop");void dst.offsetWidth;dst.classList.add("count-pop");}}});
    const present=Number(document.getElementById("presentCount")?.textContent||0), total=Number(document.getElementById("memberCount")?.textContent||0);
    const pct=total?Math.min(100,Math.round(present/total*100)):0;home.querySelector("[data-home-rate]").textContent=total?`${pct}% tercatat`:"Menunggu data";home.querySelector("[data-home-progress]").style.width=pct+"%";
    const rows=[...document.querySelectorAll("#logRows tr, #recapRows tr")].filter(r=>r.innerText.trim()).slice(0,3);
    if(rows.length)home.querySelector("#homeActivity").innerHTML=rows.map(r=>`<div class="home-activity-row">${(r.innerText||"").replace(/\s+/g," · ").slice(0,105)}</div>`).join("");
  };
  const mirrorObserver=new MutationObserver(mirror);["memberCount","presentCount","pendingCount","logRows","recapRows"].forEach(id=>{const el=document.getElementById(id);if(el)mirrorObserver.observe(el,{childList:true,subtree:true,characterData:true});});mirror();

  sections.forEach((el, index) => {
    const id = sectionId(el), t = textOf(el);
    let view = id === "homeLive" ? "home" : "home";
    if (role === "student") {
      if (id === "izin") view = "izin";
      else if (id === "kas") view = "kas";
      else if (id === "riwayat" || /kalender|grafik|pencapaian|pengumuman dan jadwal|tim dan proyekku|ringkasanku|lencana/.test(t)) view = "aktivitas";
      else if (id === "scannerBox" || /status sesi absen|scan qr absensi|pindai qr sesi/.test(t)) view = "absen";
      else if (/pengingat absensi|notifikasi di hp/.test(t)) view = "aktivitas";
    } else if (role === "secretary") {
      if (id === "sesi" || id === "manual" || /rekap kehadiran/.test(t)) view = "absen";
      else if (id === "anggota" || id === "signupCard" || /tambah anggota|permintaan akun baru/.test(t)) view = "anggota";
      else if (id === "rpCard" || /laporan periode/.test(t)) view = "laporan";
      else if (/pengumuman dan jadwal/.test(t)) view = "info";
    } else {
      if (id === "sesi" || id === "manual" || id === "verifikasi" || /rekap kehadiran/.test(t)) view = "absen";
      else if (id === "anggota" || id === "signupCard" || id === "staffCard" || id === "pwCard" || id === "reset" || /tambah anggota|permintaan akun baru|pengurus dan sekretaris|reset password anggota/.test(t)) view = "anggota";
      else if (/ringkasan kas anggota|arus kas|kelola kas/.test(t)) view = "kas";
      else if (id === "kas" || /tambah anggota/.test(t)) view = "anggota";
      else if (id === "rpCard" || id === "rpStats" || id === "peringkat" || id === "auditCard" || /grafik|rekap bulanan|log absensi|riwayat tindakan|cadangan data|pengumuman dan jadwal/.test(t)) view = "laporan";
    }
    // Dashboard hero and top statistics remain only on the home screen.
    if (el.classList.contains("hero") || (el.classList.contains("stats") && index < 3) || id === "akunBanner") view = "home";
    assign(el, view);
  });

  // Add useful section headings for destinations and keep quick links on the home screen only.
  const subtitles = {
    home: "Ringkasan kegiatan dan informasi terbaru.",
    absen: role === "student" ? "Pindai QR dan lihat status kehadiranmu." : "Kelola sesi QR, verifikasi izin, dan koreksi kehadiran.",
    anggota: "Kelola data anggota dan akun tim.", kas: "Pantau pembayaran dan riwayat kas.",
    laporan: "Rekap, statistik, dan riwayat kegiatan.", izin: "Ajukan izin dan pantau status pengajuan.",
    aktivitas: "Riwayat kehadiran, kalender, dan perkembanganmu.", info: "Pengumuman dan jadwal kegiatan tim."
  };
  function show(view, updateHash=true) {
    if (view === "settings") { window.openSettings?.("home"); return; }
    if (!titleMap[view]) view = "home";
    sections.forEach(el => { el.hidden = el.dataset.pageView !== view; });
    heading.hidden = view === "home";
    heading.innerHTML = `<div class="eyebrow">HALAMAN ${titleMap[view].toUpperCase()}</div><h1>${titleMap[view]}</h1><p>${subtitles[view] || ""}</p>`;
    main.querySelectorAll(":scope > .quick-links").forEach(el => { el.hidden = view !== "home"; });
    buttons.forEach(b => b.classList.toggle("on", b.dataset.go === `view:${view}`));
    document.body.dataset.activeView = view;
    if (updateHash && location.hash !== `#${view}`) history.pushState({abseninView:view}, "", `${location.pathname}${location.search}#${view}`);
    window.scrollTo({top:0,behavior:"smooth"});
    nav.classList.remove("bnav-hide");
  }
  buttons.forEach(b => {
    b.addEventListener("pointerdown", ev => {
      const rect=b.getBoundingClientRect(), size=Math.max(rect.width,rect.height), ripple=document.createElement("span");
      ripple.className="bnav-ripple"; ripple.style.width=ripple.style.height=size+"px";
      ripple.style.left=(ev.clientX-rect.left-size/2)+"px"; ripple.style.top=(ev.clientY-rect.top-size/2)+"px";
      b.appendChild(ripple); ripple.addEventListener("animationend",()=>ripple.remove(),{once:true});
    });
    b.addEventListener("click",()=>{ b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); const go=b.dataset.go||""; show(go.startsWith("view:")?go.slice(5):go); });
  });
  const initial = location.hash.slice(1);
  show(titleMap[initial] ? initial : "home", false);
  window.addEventListener("popstate",()=>{const v=location.hash.slice(1);show(titleMap[v]?v:"home",false);});

  let last=window.scrollY, ticking=false;
  window.addEventListener("scroll",()=>{
    if(ticking)return; ticking=true;
    requestAnimationFrame(()=>{const y=window.scrollY,dy=y-last;if(y<80)nav.classList.remove("bnav-hide");else if(dy>8)nav.classList.add("bnav-hide");else if(dy< -8)nav.classList.remove("bnav-hide");if(Math.abs(dy)>8)last=y;ticking=false;});
  },{passive:true});
}

// Reveal-on-scroll and existing utility interactions remain enabled.
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(entries => entries.forEach(e => { if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);} }),{threshold:.08,rootMargin:"0px 0px -6% 0px"});
  document.querySelectorAll("main section.card, main section.stats").forEach(el=>{if(!el.hidden&&el.getBoundingClientRect().top>innerHeight*.9){el.classList.add("rv");io.observe(el);}});
}
document.addEventListener("click",e=>{
  const j=e.target.closest("[data-jump]"); if(j){document.getElementById("drwClose")?.click();setTimeout(()=>document.querySelector(j.dataset.jump)?.scrollIntoView({behavior:"smooth",block:"start"}),280);return;}
  const f=e.target.closest("[data-fs]");if(f){const v=f.dataset.fs||"";document.documentElement.classList.remove("fs-l","fs-xl");if(v)document.documentElement.classList.add(v);try{localStorage.setItem("absenin_fs",v);}catch{}}
});
try{const v=localStorage.getItem("absenin_fs");if(v)document.documentElement.classList.add(v);}catch{}

document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelector(".global-search-layer")?.setAttribute("hidden","");});
