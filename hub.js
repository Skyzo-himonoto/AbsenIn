// ===== HUB PENGATURAN: tombol Pengaturan di navbar & avatar profil membuka menu kategori yang diperluas =====
(function(){
  const av = document.getElementById("heroAvatar");
  const navSet = document.querySelector('[data-go="settings"]');
  const ROLE = (document.body.dataset.role || "").toUpperCase();

  // Kategori. Tiap item membuka bagian lama lewat tombol yang sudah ada, atau pintasan.
  const ITEMS = [
    { ic:"👤", t:"Profil", s:"Foto, nama, bio", act:"profil", key:"profil" },
    { ic:"🎨", t:"Tampilan", s:"Palet, mode gelap, animasi", act:"pengaturan", key:"tampilan" },
    { ic:"🔔", t:"Notifikasi", s:"Atur jenis notifikasi", act:"pengaturan", key:"notifikasi" },
    { ic:"🔒", t:"Keamanan", s:"Ganti password, riwayat tindakan", act:"pengaturan", key:"keamanan" },
    { ic:"👥", t:"Anggota", s:"Tambah dan kelola anggota", act:"pengaturan", key:"anggota", roles:["PENGURUS","SEKRETARIS"] },
    { ic:"🧑‍💼", t:"Akun pengurus", s:"Jabatan, nonaktifkan akun", act:"pengaturan", key:"akun", roles:["PENGURUS"] },
    { ic:"💾", t:"Data & cadangan", s:"Backup dan pulihkan", act:"pengaturan", key:"data", roles:["PENGURUS"] },
    { ic:"❔", t:"Bantuan", s:"Tutorial dan info aplikasi", act:"pengaturan", key:"bantuan" }
  ];
  const visible = ITEMS.filter(it => !it.roles || it.roles.includes(ROLE || "SISWA"));

  let bypass = false;
  function guard(el){
    if (!el) return;
    el.addEventListener("click", function(e){
      if (bypass) return;
      e.preventDefault(); e.stopImmediatePropagation();
      openHub();
    }, true);
  }
  guard(av); guard(navSet);

  function buildHub(){
    const wrap = document.createElement("div");
    wrap.id = "hubWrap"; wrap.hidden = true;
    wrap.innerHTML = `<div class="hub-bg"></div>
      <div class="hub-sheet" role="dialog" aria-label="Pengaturan">
        <div class="hub-handle"></div>
        <div class="hub-head">
          <div><div class="hub-title">Pengaturan</div><div class="hub-sub">Semua fitur dalam satu tempat</div></div>
          <button class="hub-x" type="button" aria-label="Tutup">✕</button>
        </div>
        <input class="hub-search" id="hubSearch" type="search" placeholder="Cari fitur…" autocomplete="off">
        <div class="hub-grid" id="hubGrid"></div>
        <button class="hub-full" type="button" id="hubFull">Buka pengaturan lengkap ›</button>
      </div>`;
    document.body.appendChild(wrap);
    wrap.querySelector(".hub-bg").onclick = closeHub;
    wrap.querySelector(".hub-x").onclick = closeHub;
    wrap.querySelector("#hubFull").onclick = () => runNative(() => navSet && navSet.click());
    const search = wrap.querySelector("#hubSearch");
    search.oninput = () => renderGrid(search.value);
    renderGrid("");
    return wrap;
  }
  function renderGrid(q){
    const grid = document.getElementById("hubGrid");
    const s = (q || "").toLowerCase().trim();
    const list = visible.filter(it => !s || (it.t + " " + it.s).toLowerCase().includes(s));
    grid.innerHTML = list.length ? list.map((it,i)=>`<button class="hub-item" type="button" data-k="${it.key}">
        <span class="hub-ic">${it.ic}</span>
        <span class="hub-tx"><b>${it.t}</b><small>${it.s}</small></span>
        <span class="hub-ch">›</span></button>`).join("")
      : `<div class="hub-empty">Fitur "${q}" tidak ditemukan</div>`;
    grid.querySelectorAll(".hub-item").forEach(b => b.onclick = () => {
      const it = visible.find(x => x.key === b.dataset.k);
      runItem(it);
    });
  }
  function openHub(){
    let wrap = document.getElementById("hubWrap") || buildHub();
    wrap.hidden = false;
    document.getElementById("hubSearch").value = "";
    renderGrid("");
    requestAnimationFrame(()=>wrap.classList.add("open"));
  }
  function closeHub(){
    const wrap = document.getElementById("hubWrap");
    if (!wrap) return;
    wrap.classList.remove("open");
    setTimeout(()=>{ wrap.hidden = true; }, 280);
  }
  function runNative(fn){
    closeHub();
    setTimeout(()=>{ bypass = true; try { fn(); } finally { bypass = false; } }, 260);
  }
  function runItem(it){
    closeHub();
    setTimeout(()=>{
      bypass = true;
      try {
        if (it.act === "profil" && av) av.click();
        else if (navSet) navSet.click();
        // Bagian lama di halaman Pengaturan dibuka lewat pintasan setelah halaman terbuka
        if (it.act !== "profil") setTimeout(()=>focusSection(it.key), 350);
      } finally { bypass = false; }
    }, 260);
  }
  // Menggulir ke bagian yang sesuai di halaman Pengaturan (jika ada judulnya)
  function focusSection(key){
    const words = { tampilan:"tampilan", notifikasi:"notifikasi", keamanan:"keamanan", anggota:"anggota",
      akun:"akun pengurus", data:"data", bantuan:"bantuan" };
    const w = words[key]; if (!w) return;
    const cands = [...document.querySelectorAll(".settings-row, .row, button, a, h3, h2")];
    const hit = cands.find(el => (el.textContent || "").trim().toLowerCase().startsWith(w));
    if (hit) hit.scrollIntoView({ behavior:"smooth", block:"center" });
  }
})();
