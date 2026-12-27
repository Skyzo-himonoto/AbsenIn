// Panel Pengaturan (slide dari kanan) untuk dashboard siswa, pengurus, dan sekretaris.
// Mengelompokkan fitur ke kategori: Profil, Tampilan, Notifikasi, Keamanan, Permintaan akun, Data, Bantuan.
// Kartu yang sudah ada dipindahkan ke kategori yang sesuai (tombol dan logikanya tetap sama).
import { auth, db } from "./firebase.js";
import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = (s, r = document) => r.querySelector(s);
const ses = (() => { try { return JSON.parse(localStorage.getItem("ear_session")) || {}; } catch { return {}; } })();
const role = String(ses.role || "siswa").toLowerCase();
const staff = role === "pengurus" || role === "sekretaris";
const VERSION = "v35";

/* ---------- tema & background halaman ---------- */
const PAGE_ID = document.body.dataset.page || location.pathname.split("/").pop().replace(/\.html?$/i, "") || "default";
const pageKey = name => `absenin_${name}_${PAGE_ID}`;
const THEME_KEY = pageKey("theme"), BG_KEY = pageKey("page_bg");
const PALETTE_KEY = pageKey("palette");
const PALETTES = ["warm", "ocean", "mint", "galaxy", "coral", "cyber"];
const DEFAULT_PALETTES = { student: "mint", admin: "warm", secretary: "ocean", robotik: "galaxy", login: "warm", tv: "ocean", "tambah-anggota": "coral", default: "warm" };
const getPalette = () => { try { const p = localStorage.getItem(PALETTE_KEY); return PALETTES.includes(p) ? p : (DEFAULT_PALETTES[PAGE_ID] || "warm"); } catch { return DEFAULT_PALETTES[PAGE_ID] || "warm"; } };
function applyPalette() {
  const p = getPalette();
  document.body.dataset.palette = p;
  const hero = document.querySelector(".hero");
  if (hero && !hero.querySelector(".theme-mascot")) {
    const img = document.createElement("img");
    img.className = "theme-mascot";
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    hero.appendChild(img);
  }
  const mascot = hero?.querySelector(".theme-mascot");
  if (mascot) mascot.src = `mascot-${p}.webp`;
  document.querySelectorAll("#settings [data-palette]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.palette === p)));
}
function setPalette(p) {
  if (!PALETTES.includes(p)) return;
  try { localStorage.setItem(PALETTE_KEY, p); } catch {}
  applyPalette();
}
const getTheme = () => { try { return localStorage.getItem(THEME_KEY) || "light"; } catch { return "light"; } };
const setTheme = m => { document.body.classList.toggle("dark", m === "dark"); try { localStorage.setItem(THEME_KEY, m); } catch {} paintTheme(); };
function applyBg() {
  try { const b = localStorage.getItem(BG_KEY); document.body.style.setProperty("--page-custom-bg", b ? `url("${b}")` : "none"); document.body.classList.toggle("has-bg", !!b); } catch {}
}
async function shrinkBg(file) {
  const MAX = 900;
  let src, close = () => {};
  if (window.createImageBitmap) {
    try {
      const p = await createImageBitmap(file); const k = Math.min(1, MAX / Math.max(p.width, p.height)); const w = Math.round(p.width * k), h = Math.round(p.height * k); p.close();
      src = await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: "medium" }); close = () => src.close();
    } catch { src = null; }
  }
  if (!src) {
    const url = URL.createObjectURL(file);
    src = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("Gambar tidak bisa dibaca. Pilih foto JPG atau PNG dari galeri (bukan HEIC, PDF, atau file dari aplikasi lain).")); i.src = url; });
    close = () => URL.revokeObjectURL(url);
  }
  const k = Math.min(1, MAX / Math.max(src.width, src.height)), c = document.createElement("canvas");
  c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); close();
  return c.toDataURL("image/jpeg", 0.6);
}
const LITE_KEY = "absenin_lite";
const applyLite = () => { try { document.documentElement.classList.toggle("lite", localStorage.getItem(LITE_KEY) === "1"); } catch {} };
applyLite();
document.body.classList.add("has-settings");
applyBg();

/* ---------- kategori ---------- */
const CATS = [
  { id: "profil", t: "Profil", d: "Foto, background profil, bingkai, nama tampilan, bio" },
  { id: "tampilan", t: "Tampilan", d: "Tema, background halaman, mode hemat animasi" },
  { id: "notif", t: "Notifikasi", d: "Aktifkan dan pilih jenis notifikasi" },
  { id: "aman", t: "Keamanan", d: staff ? "Password, kewajiban ganti password, riwayat tindakan" : "Ganti password" },
  { id: "akun", t: "Permintaan akun", d: "Calon anggota yang mendaftar", need: () => $("#signupCard") },
  { id: "staff", t: "Akun pengurus", d: "Daftar pengurus, jabatan, nonaktifkan akun", need: () => $("#staffCard") },
  { id: "data", t: "Data dan cadangan", d: "Unduh dan pulihkan cadangan", need: () => $("#backupBtn") },
  { id: "saya", t: "Ringkasan saya", d: "Pintasan cepat dan ukuran teks", need: () => role === "siswa" },
  { id: "bantuan", t: "Bantuan", d: "Ulangi tutorial dan info aplikasi" }
];
const PANES = {
  profil: `<p class="muted" style="font-size:13px;margin:0">Foto dan background profil diganti dari kartu di bagian atas Pengaturan. Perubahan foto dan background tersimpan otomatis.</p>
    <h3 class="drw-h">Bingkai foto</h3><button type="button" class="color-btn" id="pfColorBtn" aria-expanded="false"><span class="color-dot" id="pfDot"></span>Warna bingkai</button><div class="palette hidden" id="pfPalette"></div>
    <h3 class="drw-h">Nama tampilan</h3><input class="input" id="pfDisplay" maxlength="40" placeholder="Nama yang tampil di sapaan" aria-label="Nama tampilan">
    <h3 class="drw-h">Bio singkat</h3><input class="input" id="pfBio" maxlength="80" placeholder="Contoh: Suka merakit robot line follower" aria-label="Bio singkat">
    <div class="info-rows" style="margin-top:14px"><div><span>ID</span><b id="pfId2">—</b></div><div><span>Peran</span><b id="pfRole2">—</b></div><div><span>Status</span><b style="color:var(--green)">Aktif</b></div></div>
    <div class="sheet-row" style="margin-top:16px"><button type="button" class="btn" id="pfSave" style="flex:1">Simpan profil</button><a id="toPengurus" class="btn ghost hidden" href="dashboard-pengurus.html" style="flex-basis:100%">← Dashboard pengurus</a></div><p class="muted" id="pfMsg" data-pfmsg style="font-size:13px;margin:10px 0 0" aria-live="polite"></p>`,
  tampilan: `<h3 class="drw-h" style="margin-top:0">Mode tampilan</h3><div class="seg" role="group" aria-label="Tema"><button type="button" data-mode="light">Terang</button><button type="button" data-mode="dark">Gelap</button></div>
    <h3 class="drw-h">Palet ilustrasi</h3><p class="muted" style="font-size:13px;margin:0 0 10px">Pilih warna, corak, dan karakter robot khusus untuk halaman ini. Halaman lain memiliki identitas visual masing-masing.</p>
    <div class="theme-palette-grid" role="group" aria-label="Palet ilustrasi">
      <button type="button" class="theme-palette warm" data-palette="warm"><span></span><b>Warm Robotics</b><small>Cream · Orange</small></button>
      <button type="button" class="theme-palette ocean" data-palette="ocean"><span></span><b>Ocean Tech</b><small>Biru · Putih</small></button>
      <button type="button" class="theme-palette mint" data-palette="mint"><span></span><b>Mint Innovation</b><small>Mint · Sage</small></button>
      <button type="button" class="theme-palette galaxy" data-palette="galaxy"><span></span><b>Galaxy Robotics</b><small>Lavender · Ungu</small></button>
      <button type="button" class="theme-palette coral" data-palette="coral"><span></span><b>Coral Creative</b><small>Peach · Coral</small></button>
      <button type="button" class="theme-palette cyber" data-palette="cyber"><span></span><b>Cyber Night</b><small>Navy · Cyan</small></button>
    </div>
    <h3 class="drw-h">Background halaman</h3><p class="muted" style="font-size:13px;margin:0 0 8px">Pilih gambar dari galeri HP. Background hanya berlaku untuk halaman ini dan tersimpan di perangkat ini.</p><div class="sheet-row"><label class="btn ghost small" style="margin:0">Pilih dari galeri<input id="bgFile" type="file" accept="image/*" hidden></label><button type="button" class="btn ghost small" id="bgReset">Hapus background</button></div><p class="muted" id="bgMsg" style="font-size:13px;margin:10px 0 0" aria-live="polite"></p>
    <h3 class="drw-h">Performa</h3><label class="sw"><span><b>Mode hemat animasi</b><small>Matikan animasi dan bayangan supaya HP lebih ringan</small></span><input type="checkbox" id="liteToggle"></label>`,
  notif: `<p class="muted" style="font-size:13px;margin:0 0 12px">Aktifkan agar notifikasi masuk ke HP ini, bahkan saat AbsenIn ditutup. Lalu pilih jenis yang mau kamu terima.</p>
    <div class="sw-list" id="nfPrefs">
      <label class="sw"><span><b>Pengumuman</b><small>Info dan jadwal dari pengurus</small></span><input type="checkbox" data-k="pengumuman" checked></label>
      <label class="sw"><span><b>Pengingat kegiatan</b><small>Satu hari sebelum kegiatan</small></span><input type="checkbox" data-k="pengingat" checked></label>
      <label class="sw"><span><b>Kabar izin</b><small>Izin disetujui atau ditolak</small></span><input type="checkbox" data-k="izin" checked></label>
      <label class="sw"><span><b>Pengingat kas</b><small>Kalau ada kas yang menunggak</small></span><input type="checkbox" data-k="kas" checked></label>
    </div><p class="muted" id="nfMsg" style="font-size:13px;margin:0 0 12px" aria-live="polite"></p>`,
  aman: `<h3 class="drw-h" style="margin-top:0">Ganti password</h3><label for="pfOldPw">Password lama</label><input class="input" id="pfOldPw" type="password" autocomplete="current-password"><label for="pfNewPw">Password baru (min. 8 karakter, huruf dan angka)</label><input class="input" id="pfNewPw" type="password" autocomplete="new-password"><button type="button" class="btn small" id="pfPwBtn" style="margin-top:10px">Ganti password</button><p class="muted" id="pfPwMsg" style="font-size:13px;margin:8px 0 14px" aria-live="polite"></p>${staff ? '<h3 class="drw-h">Riwayat tindakan</h3><p class="muted" style="font-size:13px;margin:0 0 10px">60 tindakan terakhir: siapa, apa, dan sasarannya.</p><button type="button" class="btn ghost small" onclick="window.riwayatPerubahan && window.riwayatPerubahan()">Lihat riwayat</button>' : ''}`,
  akun: ``, staff: ``, data: ``,
  saya: `<p class="muted" style="font-size:13px;margin:0">Pintasan ke bagian yang sering kamu pakai.</p>
    <h3 class="drw-h">Pintasan</h3><div class="sheet-row"><button type="button" class="btn ghost small" data-jump="#izin">Izin saya</button><button type="button" class="btn ghost small" data-jump="#riwayat">Riwayat absen</button><button type="button" class="btn ghost small" data-jump="#kas">Kas saya</button></div>
    <h3 class="drw-h">Ukuran teks</h3><p class="muted" style="font-size:13px;margin:0 0 8px">Berlaku di perangkat ini.</p><div class="sheet-row"><button type="button" class="btn ghost small" data-fs="">Normal</button><button type="button" class="btn ghost small" data-fs="fs-l">Besar</button><button type="button" class="btn ghost small" data-fs="fs-xl">Sangat besar</button></div>`,
  bantuan: `${role === "siswa" ? '<button type="button" class="btn" id="helpTour" style="width:100%">Ulangi tutorial dashboard</button>' : ""}
    <button type="button" class="btn ghost" id="helpTourSet" style="width:100%;margin-top:8px">Ulangi tutorial Pengaturan</button>
    <div class="info-rows" style="margin-top:14px"><div><span>Aplikasi</span><b>AbsenIn ${VERSION}</b></div><div><span>Peran</span><b>${role === "pengurus" ? "Pengurus" : role === "sekretaris" ? "Sekretaris" : "Siswa"}</b></div></div>
    <p class="muted" style="font-size:13px">Ada kendala atau pertanyaan? Hubungi pengurus eskul Robotik.</p>`
};

/* ---------- bangun panel ---------- */
$("#pfSheet")?.remove(); // lembar profil lama diganti panel ini
if (staff) document.querySelectorAll(".top-actions #heroAvatar").forEach(e => e.remove());
const slot = '<div class="drw-slot"></div>';
const live = CATS; // saring kategori kosong setelah kartu dipindahkan
const el = document.createElement("div");
el.id = "settings"; el.className = "drw"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Pengaturan");
el.innerHTML = `<div class="drw-panel"><div class="drw-top"><button type="button" class="btn ghost small" id="drwBack" aria-label="Kembali ke daftar" hidden>Kembali</button><h2 id="drwTitle">Pengaturan</h2><button type="button" class="btn ghost small" id="drwClose" aria-label="Tutup pengaturan">Tutup</button></div>
 <div class="drw-body"><div class="drw-page on" id="pane-home"><div class="pf-card"><div class="pf-cover" id="pfCoverBox"></div><div class="pf-row"><div id="pfPhoto" class="pfp"><div class="pfp-in">…</div></div><div style="min-width:0"><h2 id="pfName">—</h2><div class="muted" style="font-size:13px" id="pfSub">—</div><div class="muted" style="font-size:13px" id="pfBioView"></div></div></div></div>
 <div class="pf-quick">
  <div class="pf-group"><span class="pf-cap">Foto profil</span><p class="muted" style="font-size:12px;margin:4px 0 0">Ketuk bingkai foto untuk mengganti atau menghapus foto.</p><div class="pf-photo-actions" id="pfPhotoActions" hidden><button type="button" class="btn ghost small" id="pfChooseGallery">Pilih dari galeri</button><button type="button" class="btn ghost small" id="pfChooseSelfie">Ambil selfie</button><button type="button" class="btn ghost small danger" id="pfRemoveAction">Hapus foto</button></div><input id="pfGallery" type="file" accept="image/*" hidden><input id="pfSelfie" type="file" accept="image/*" capture="user" hidden><button type="button" id="pfRemove" hidden>Hapus foto</button></div>
  <div class="pf-group"><span class="pf-cap">Background profil</span><div class="sheet-row"><label class="btn ghost small" style="margin:0">Ganti background<input id="pfCoverGallery" type="file" accept="image/*" hidden></label><button type="button" class="btn ghost small" id="pfCoverRemove">Hapus background</button></div></div>
  <p class="muted" id="pfMsgHome" data-pfmsg style="font-size:13px;margin:0" aria-live="polite"></p>
 </div>
 <div id="drwList" class="drw-list"></div><button type="button" class="drw-row danger" id="pfLogout"><span class="drw-tx"><b>Keluar</b><small>Akhiri sesi di perangkat ini</small></span></button></div>
 ${Object.keys(PANES).map(k => `<div class="drw-page" id="pane-${k}">${PANES[k]}${slot}</div>`).join("")}</div></div>`;
document.body.appendChild(el);

/* pindahkan kartu yang sudah ada ke kategorinya */
const move = (node, pane) => { if (node) $(`#pane-${pane} .drw-slot`).appendChild(node); };
if (role === "siswa") move($("#enableNotifications")?.closest("section"), "notif");
if (!$("#enableNotifications")) {
  const s = document.createElement("div");
  s.innerHTML = '<button class="btn" id="enableNotifications" type="button">Aktifkan notifikasi</button><p class="muted" id="notificationState" style="font-size:13px;margin:8px 0 0" aria-live="polite"></p>';
  $("#pane-notif .drw-slot").appendChild(s);
}
move($("#pwCard"), "aman"); move($("#auditCard"), "aman");
move($("#backupBtn")?.closest("section"), "data");
move($("#signupCard"), "akun");
move($("#staffCard"), "staff");
document.querySelectorAll("#settings .drw-slot .card").forEach(c => { c.style.boxShadow = "none"; c.style.marginBottom = "14px"; });

$("#drwList").innerHTML = live.filter(c => !c.need || c.need()).map(c =>
  `<button type="button" class="drw-row" data-go="${c.id}"><span class="drw-tx"><b>${c.t}</b><small>${c.d}</small></span></button>`).join("");

/* tombol bulat di bilah atas */
const bar = $(".top-actions");
if (bar && !$("#setBtn")) {
  const b = document.createElement("button");
  b.type = "button"; b.id = "setBtn"; b.className = "pfp sm"; b.setAttribute("aria-label", "Buka pengaturan"); b.setAttribute("aria-haspopup", "dialog");
  b.style.cssText = "width:44px;height:44px"; b.innerHTML = '<div class="pfp-in">…</div>';
  bar.prepend(b);
}
// Pengurus/sekretaris: nama dan jabatan masing-masing terlihat di samping foto bulat
if (staff && bar && !$("#who")) {
  const w = document.createElement("span");
  w.id = "who"; w.className = "who"; w.innerHTML = '<b id="whoName"></b><small id="whoRole"></small>';
  bar.prepend(w);
}
// Akun staf yang membuka dashboard siswa: pintasan kembali ke dashboard staf
if (staff) {
  const ql = $(".quick-links");
  if (ql && !ql.querySelector("[data-staff]") && /dashboard-siswa/.test(location.pathname)) {
    const a = document.createElement("a");
    a.className = "btn small ghost"; a.setAttribute("data-staff", ""); a.href = role === "pengurus" ? "dashboard-pengurus.html" : "dashboard-sekretaris.html";
    a.textContent = role === "pengurus" ? "Dashboard pengurus" : "Dashboard sekretaris"; ql.appendChild(a);
  }
}

/* ---------- buka / tutup / pindah halaman ---------- */
let opener = null;
const TITLES = Object.fromEntries(CATS.map(c => [c.id, c.t]));
function show(id) {
  document.querySelectorAll("#settings .drw-page").forEach(p => p.classList.toggle("on", p.id === "pane-" + id));
  $("#drwTitle").textContent = id === "home" ? "Pengaturan" : TITLES[id];
  $("#drwBack").hidden = id === "home";
  $(`#pane-${id}`)?.scrollTo(0, 0);
}
function open(pane) {
  opener = document.activeElement;
  resetPanel();
  el.classList.add("on"); document.querySelector("main")?.setAttribute("inert", ""); document.body.style.overflow = "hidden";
  show(pane && $(`#pane-${pane}`) ? pane : "home");
  $("#drwClose").focus({ preventScroll: true });
  if (!pane || pane === "home") setTimeout(() => { if (el.classList.contains("on")) window.maybeSettingsTour?.(); }, 450);
}
function close() {
  el.classList.remove("on"); document.querySelector("main")?.removeAttribute("inert"); document.body.style.overflow = "";
  $("#pfPalette")?.classList.add("hidden");
  opener?.focus?.({ preventScroll: true });
}
window.openSettings = open;
$("#setBtn")?.addEventListener("click", () => open("home"));
$("#heroAvatar")?.addEventListener("click", () => open("profil"));
$("#drwBack").addEventListener("click", () => show("home"));
$("#drwClose").addEventListener("click", close);
el.addEventListener("click", e => { if (e.target === el) close(); const g = e.target.closest("[data-go]"); if (g) show(g.dataset.go); });

// Geser tutup: tarik panel ke kanan, panel ikut jari. Lepas di kanan separuh lebar: tutup. Di kiri: kembali dengan spring.
const panelSet = el.querySelector(".drw-panel");
panelSet.style.touchAction = "pan-y";
let gSet = null;
function letakPanel(dx) {
  const w = panelSet.offsetWidth;
  const p = Math.min(1, Math.max(0, dx / w));
  panelSet.style.transform = "translate3d(" + dx + "px,0,0)";
  el.style.background = "rgba(42,29,10," + (0.4 * (1 - p)) + ")";
}
function resetPanel() {
  panelSet.style.transform = "";
  panelSet.style.transition = "";
  el.style.background = "";
}
function pegasPanel(dxAwal, target, selesai) {
  let x = dxAwal, v = 0, last = performance.now();
  const k = 320, c = 28;
  const langkah = now => {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    const a = -k * (x - target) - c * v;
    v += a * dt;
    x += v * dt;
    letakPanel(x);
    if (Math.abs(x - target) < 0.5 && Math.abs(v) < 0.5) {
      letakPanel(target);
      if (selesai) selesai();
      return;
    }
    requestAnimationFrame(langkah);
  };
  requestAnimationFrame(langkah);
}
panelSet.addEventListener("pointerdown", e => {
  if (e.target.closest("input, textarea, select")) return;
  gSet = { x0: e.clientX, y0: e.clientY, dx: 0, aktif: false, id: e.pointerId };
});
panelSet.addEventListener("pointermove", e => {
  if (!gSet) return;
  const mx = e.clientX - gSet.x0;
  const my = e.clientY - gSet.y0;
  if (!gSet.aktif) {
    if (mx < -8 || (Math.abs(my) > 8 && Math.abs(my) > mx)) { gSet = null; return; }
    if (mx < 8) return;
    gSet.aktif = true;
    panelSet.setPointerCapture(e.pointerId);
    panelSet.style.transition = "none";
  }
  gSet.dx = Math.max(0, mx);
  letakPanel(gSet.dx);
});
function lepasPanel() {
  if (!gSet) return;
  const g = gSet;
  gSet = null;
  if (!g.aktif) return;
  const w = panelSet.offsetWidth;
  if (g.dx > w * 0.5) {
    pegasPanel(g.dx, w + 40, () => { close(); resetPanel(); });
  } else {
    pegasPanel(g.dx, 0, () => { resetPanel(); });
  }
}
panelSet.addEventListener("pointerup", lepasPanel);
panelSet.addEventListener("pointercancel", lepasPanel);
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !el.classList.contains("on") || document.querySelector(".ob-tip")) return;
  if ($("#drwBack").hidden) close(); else show("home");
});

/* ---------- Tampilan ---------- */
function paintTheme() { const m = getTheme(); document.querySelectorAll("#settings [data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === m))); }
document.querySelectorAll("#settings [data-mode]").forEach(b => b.addEventListener("click", () => setTheme(b.dataset.mode)));
paintTheme();
applyPalette();
document.querySelectorAll("#settings [data-palette]").forEach(b => b.addEventListener("click", () => setPalette(b.dataset.palette)));
$("#bgFile").addEventListener("change", async e => {
  const f = e.target.files?.[0]; if (!f) return;
  const msg = $("#bgMsg"); msg.textContent = "Memproses gambar…";
  try { const url = await shrinkBg(f); localStorage.setItem(BG_KEY, url); applyBg(); msg.textContent = "Background diganti."; }
  catch (err) { msg.textContent = "Gagal: " + (err.name === "QuotaExceededError" ? "ruang penyimpanan penuh." : err.message || err); }
  e.target.value = "";
});
$("#bgReset").addEventListener("click", () => { try { localStorage.removeItem(BG_KEY); } catch {} applyBg(); $("#bgMsg").textContent = "Background dihapus."; });

/* ---------- Bantuan ---------- */
$("#helpTour")?.addEventListener("click", () => { close(); setTimeout(() => window.startOnboarding?.(), 300); });

/* ---------- Mode hemat animasi ---------- */
$("#liteToggle").checked = localStorage.getItem(LITE_KEY) === "1";
$("#liteToggle").addEventListener("change", e => { try { localStorage.setItem(LITE_KEY, e.target.checked ? "1" : "0"); } catch {} applyLite(); });

/* ---------- Pilihan jenis notifikasi (dihormati server saat mengirim) ---------- */
(async () => {
  try {
    await auth.authStateReady(); const u = auth.currentUser; if (!u) return;
    const p = ((await getDoc(doc(db, "users", u.uid))).data() || {}).notif_prefs || {};
    document.querySelectorAll("#nfPrefs input[data-k]").forEach(i => { i.checked = p[i.dataset.k] !== false; });
  } catch {}
})();
$("#nfPrefs").addEventListener("change", async () => {
  const prefs = {}; document.querySelectorAll("#nfPrefs input[data-k]").forEach(i => { prefs[i.dataset.k] = i.checked; });
  const m = $("#nfMsg"); m.textContent = "Menyimpan...";
  try { await updateDoc(doc(db, "users", auth.currentUser.uid), { notif_prefs: prefs }); m.textContent = "Pilihan notifikasi tersimpan."; }
  catch (e) { m.textContent = e.code === "permission-denied" ? "Ditolak Firestore. Rules terbaru belum di-publish." : "Gagal menyimpan: " + (e.message || e); }
});

/* ---------- Tutorial Pengaturan ---------- */
$("#helpTourSet")?.addEventListener("click", () => { show("home"); setTimeout(() => window.startSettingsTour?.(), 300); });
