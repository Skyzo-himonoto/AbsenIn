import { pwProblem } from "./pwpolicy.js";
import { auth, db } from "./firebase.js";
import { onAuthStateChanged, updatePassword, reauthenticateWithCredential, EmailAuthProvider } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { doc, getDoc, updateDoc, setDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = s => document.querySelector(s);
const HEX = /^#[0-9a-f]{6}$/i;
const LEGACY = { orange: "#f59b22", robotik: "#2b7de9", neon: "#00bcd4", emas: "#d4a017" };
let uid = null, bio = "", photo = "", cover = "", frame = "none", name = "", display = "";
let userIdSaya = "", privatNow = false;

const say = t => document.querySelectorAll("[data-pfmsg]").forEach(el => { el.textContent = t; });
const initials = n => (n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();

function paint() {
  const html = photo ? `<img src="${photo}" alt="Foto profil">` : initials(name);
  for (const [sel, small] of [["#pfPhoto", false], ["#setBtn", true]]) {
    const el = $(sel);
    if (!el) continue;
    el.className = "pfp" + (small ? " sm" : "");
    el.style.setProperty("--ring", frame === "none" ? "transparent" : frame);
    el.innerHTML = `<div class="pfp-in">${html}</div>`;
  }
  { const c = $("#pfCoverBox"); if (c) c.style.backgroundImage = cover ? `url("${cover}")` : ""; }
  $("#pfDot")?.style.setProperty("--dot", frame === "none" ? "transparent" : frame);
  document.querySelectorAll("#pfPalette button").forEach(b => b.classList.toggle("on", b.dataset.c === frame));
}

// Palet 56 warna + tanpa + pilih sendiri
function buildPalette() {
  const box = $("#pfPalette");
  if (!box) return;
  const cols = [];
  for (const l of [28, 42, 56, 72]) for (let h = 0; h < 360; h += 30) cols.push(`hsl(${h} 75% ${l}%)`);
  const toHex = css => { const c = document.createElement("canvas").getContext("2d"); c.fillStyle = css; return c.fillStyle; };
  const hexes = cols.map(toHex);
  ["#111111", "#444444", "#777777", "#aaaaaa", "#dddddd", "#ffffff", "#8d6e63", "#ffd54f"].forEach(x => hexes.push(x));
  box.innerHTML =
    `<button type="button" class="none" data-c="none" aria-label="Tanpa bingkai"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>` +
    hexes.map(x => `<button type="button" data-c="${x}" style="--c:${x}" aria-label="Warna ${x}"></button>`).join("") +
    `<label class="custom" title="Pilih sendiri"><input type="color" id="pfCustom" value="#f59b22"></label>`;
}

// Decode dengan ukuran kecil supaya hemat memori di HP kentang
async function shrink(file) {
  const S = 256, c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d");
  let src, w, h, close = () => {};
  if (window.createImageBitmap) {
    try {
      const probe = await createImageBitmap(file);
      w = probe.width; h = probe.height; probe.close();
      const k = Math.max(S / w, S / h, 0.05);
      src = await createImageBitmap(file, { resizeWidth: Math.max(1, Math.round(w * k)), resizeHeight: Math.max(1, Math.round(h * k)), resizeQuality: "medium" });
      close = () => src.close();
    } catch { src = null; }
  }
  if (!src) {
    const url = URL.createObjectURL(file);
    src = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("Gambar tidak bisa dibaca. Pilih foto JPG atau PNG dari galeri (bukan HEIC, PDF, atau file dari aplikasi lain).")); i.src = url; });
    close = () => URL.revokeObjectURL(url);
  }
  const sw = src.width, sh = src.height, side = Math.min(sw, sh);
  ctx.drawImage(src, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, S, S);
  close();
  return c.toDataURL("image/jpeg", 0.72);
}

// Background profil: dipotong 640x240 supaya ringan di HP kentang
async function shrinkCover(file) {
  const W = 640, H = 240, c = document.createElement("canvas"); c.width = W; c.height = H;
  let src, close = () => {};
  if (window.createImageBitmap) {
    try {
      const p = await createImageBitmap(file), k = Math.max(W / p.width, H / p.height); const w = Math.round(p.width * k), h = Math.round(p.height * k); p.close();
      src = await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: "medium" }); close = () => src.close();
    } catch { src = null; }
  }
  if (!src) {
    const url = URL.createObjectURL(file);
    src = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("Gambar tidak bisa dibaca. Pilih foto JPG atau PNG dari galeri (bukan HEIC, PDF, atau file dari aplikasi lain).")); i.src = url; });
    close = () => URL.revokeObjectURL(url);
  }
  const k = Math.max(W / src.width, H / src.height), dw = src.width * k, dh = src.height * k;
  c.getContext("2d").drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh); close();
  return c.toDataURL("image/jpeg", 0.7);
}
async function pickCover(e) {
  const f = e.target.files?.[0]; if (!f) return;
  say("Memproses background...");
  const prev = cover;
  try { cover = await shrinkCover(f); paint(); if (!(await persist({ cover_url: cover }, "Background tersimpan."))) { cover = prev; paint(); } }
  catch (err) { say("Background gagal diproses: " + (err.message || err)); }
  e.target.value = "";
}

/*PERSIST-START*/
// Simpan langsung foto/background tanpa menunggu tombol Simpan; hanya kunci yang berubah yang ditulis
async function persist(patch, okMsg) {
  if (!uid) { say("Sesi belum siap. Coba lagi sebentar."); return false; }
  say("Menyimpan...");
  try { await updateDoc(doc(db, "users", uid), patch); sinkronPublik().catch(() => {}); say(okMsg); return true; }
  catch (e) { say(e.code === "permission-denied" ? "Ditolak Firestore. Rules terbaru belum di-publish di Firebase." : "Gagal menyimpan: " + (e.message || e)); return false; }
}
/*PERSIST-END*/
async function pick(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  say("Memproses foto...");
  const prev = photo;
  try { photo = await shrink(f); paint(); if (!(await persist({ avatar_url: photo }, "Foto tersimpan."))) { photo = prev; paint(); } }
  catch (err) { say("Foto gagal diproses: " + (err.message || err) + ". Tutup aplikasi lain lalu coba lagi."); }
  e.target.value = "";
}

onAuthStateChanged(auth, async u => {
  if (!u) return;
  uid = u.uid;
  try {
    const d = (await getDoc(doc(db, "users", uid))).data() || {};
    name = d.nama || d.nama_lengkap || d.name || "";
    photo = d.avatar_url || "";
    cover = typeof d.cover_url === "string" ? d.cover_url : "";
    bio = typeof d.bio === "string" ? d.bio : "";
    $("#pfBio").value = bio; $("#pfBioView").textContent = bio;
    const f = d.active_frame_id;
    frame = HEX.test(f || "") ? f : (LEGACY[f] || "none");
    display = d.display_name || "";
    userIdSaya = d.user_id || "";
    try { if (userIdSaya) privatNow = !!(await getDoc(doc(db, "profil_publik", userIdSaya))).data()?.privat; } catch (e) { privatNow = false; }
    const pvb = $("#pfPrivat"); if (pvb) pvb.checked = privatNow;
    try { if (userIdSaya && !(await getDoc(doc(db, "profil_publik", userIdSaya))).exists()) sinkronPublik().catch(() => {}); } catch (e) {}
    const rr = String(d.role || "SISWA").toUpperCase();
    const role = rr === "PENGURUS" ? "Pengurus" : rr === "SEKRETARIS" ? "Sekretaris" : "Siswa";
    $("#pfName").textContent = display || name || "Anggota";
    $("#pfDisplay").value = display || name;
    $("#pfId2").textContent = d.user_id || "—";
    $("#pfRole2").textContent = role;
    $("#pfSub").textContent = role !== "Siswa" ? (d.jabatan ? d.jabatan + " · " + role : role) : role + " · " + (d.kelas || "Anggota Robotik");
    { const w = display || name || "Anggota", f = w.split(" ")[0];
      const a = $("#whoName"); if (a) a.textContent = f;
      const b = $("#whoRole"); if (b) b.textContent = d.jabatan || role;
      const c = $("#staffFirst"); if (c) c.textContent = f;
      const j = $("#staffJabatan"); if (j) j.textContent = d.jabatan || ""; }
    if (role !== "Siswa") { const t = $("#toPengurus"); if (t) { t.href = role === "Sekretaris" ? "dashboard-sekretaris.html" : "dashboard-pengurus.html"; t.textContent = role === "Sekretaris" ? "← Dashboard sekretaris" : "← Dashboard pengurus"; t.classList.remove("hidden"); } }
    if (display) { const g = $("#userName"); if (g) g.textContent = display.split(" ")[0] + "!"; }
  } catch (e) { say("Gagal memuat profil: " + (e.message || e)); }
  paint();
});

buildPalette();
$("#pfColorBtn")?.addEventListener("click", () => {
  const p = $("#pfPalette"), open = p.classList.toggle("hidden") === false;
  $("#pfColorBtn").setAttribute("aria-expanded", open);
});
$("#pfPalette")?.addEventListener("click", e => {
  const b = e.target.closest("button[data-c]");
  if (b) { frame = b.dataset.c; paint(); }
});
$("#pfPalette")?.addEventListener("input", e => {
  if (e.target.id === "pfCustom") { frame = e.target.value; paint(); }
});
// Satu bingkai foto menjadi pintu masuk untuk semua aksi foto.
$("#pfPhoto")?.addEventListener("click", () => { const box=$("#pfPhotoActions"); if(box) box.hidden=!box.hidden; });
$("#pfPhoto")?.setAttribute("role","button");
$("#pfPhoto")?.setAttribute("tabindex","0");
$("#pfPhoto")?.setAttribute("aria-label","Ubah foto profil");
$("#pfPhoto")?.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("#pfPhoto").click();}});
$("#pfChooseGallery")?.addEventListener("click",()=>$("#pfGallery")?.click());
$("#pfChooseSelfie")?.addEventListener("click",()=>$("#pfSelfie")?.click());
$("#pfRemoveAction")?.addEventListener("click",()=>{if(confirm("Hapus foto profil?")) $("#pfRemove")?.click();});
$("#pfGallery")?.addEventListener("change", pick);
$("#pfCoverGallery")?.addEventListener("change", pickCover);
$("#pfCoverRemove")?.addEventListener("click", async () => { const prev = cover; cover = ""; paint(); if (!(await persist({ cover_url: "" }, "Background dihapus."))) { cover = prev; paint(); } });
$("#pfSelfie")?.addEventListener("change", pick);
$("#pfRemove")?.addEventListener("click", async () => { const prev = photo; photo = ""; paint(); if (!(await persist({ avatar_url: "" }, "Foto dihapus."))) { photo = prev; paint(); } });
$("#pfSave")?.addEventListener("click", async () => {
  if (!uid) return;
  const btn = $("#pfSave");
  btn.disabled = true; say("Menyimpan...");
  try {
    const dn = $("#pfDisplay").value.trim().slice(0, 40);
    await updateDoc(doc(db, "users", uid), { avatar_url: photo, cover_url: cover, bio: $("#pfBio").value.trim().slice(0, 80), active_frame_id: frame, display_name: dn });
    display = dn;
    $("#pfName").textContent = dn || name || "Anggota";
    { const f = (dn || name || "Anggota").split(" ")[0]; const a = $("#whoName"); if (a) a.textContent = f; const c = $("#staffFirst"); if (c) c.textContent = f; }
    bio = $("#pfBio").value.trim().slice(0, 80); $("#pfBioView").textContent = bio;
    if (dn) { const g = $("#userName"); if (g) g.textContent = dn.split(" ")[0] + "!"; }
    say("Profil tersimpan."); sinkronPublik().catch(() => {});
  } catch (e) {
    say(e.code === "permission-denied"
      ? "Ditolak Firestore. Rules terbaru belum di-publish di Firebase."
      : "Gagal menyimpan: " + (e.message || e));
  }
  btn.disabled = false;
});

$("#pfLogout")?.addEventListener("click", () => document.querySelector("[data-logout-btn]")?.click());

$("#pfPwBtn")?.addEventListener("click", async () => {
  const out = $("#pfPwMsg"), cur = $("#pfOldPw").value, nw = $("#pfNewPw").value, user = auth.currentUser;
  if (!user) { out.textContent = "Sesi tidak ditemukan. Login ulang."; return; }
  const ses = (() => { try { return JSON.parse(localStorage.getItem("ear_session")) || {}; } catch { return {}; } })();
  const bad = pwProblem(nw, { id: ses.id, name: ses.name, old: cur });
  if (!cur || bad) { out.textContent = !cur ? "Isi password lama dan password baru." : bad; return; }
  const btn = $("#pfPwBtn"); btn.disabled = true; out.textContent = "Memproses...";
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, cur));
    await updatePassword(user, nw);
    $("#pfOldPw").value = ""; $("#pfNewPw").value = "";
    out.textContent = "Password berhasil diganti.";
  } catch (e) {
    out.textContent = /invalid-credential|wrong-password/.test(e.code || "") ? "Password lama salah." : "Gagal: " + (e.message || e);
  }
  btn.disabled = false;
});


// profil_publik: nama, foto, dan privasi (sampul & bio hanya jika publik).
// profil_detail: sampul & bio selalu, hanya bisa dibaca pemilik dan pengurus/sekretaris.
async function sinkronPublik() {
  if (!uid || !userIdSaya) return;
  const pv = $("#pfPrivat");
  privatNow = pv ? pv.checked : privatNow;
  await setDoc(doc(db, "profil_publik", userIdSaya), {
    user_id: userIdSaya,
    nama: name || "",
    display_name: display || "",
    avatar_url: photo || "",
    cover_url: privatNow ? "" : (cover || ""),
    bio: privatNow ? "" : (bio || ""),
    privat: privatNow,
    updated_at: Date.now()
  });
  await setDoc(doc(db, "profil_detail", userIdSaya), {
    user_id: userIdSaya,
    cover_url: cover || "",
    bio: bio || "",
    updated_at: Date.now()
  });
}
$("#pfPrivat")?.addEventListener("change", () => {
  sinkronPublik().then(() => say("Pengaturan privasi tersimpan.")).catch(() => say("Gagal menyimpan privasi."));
});
