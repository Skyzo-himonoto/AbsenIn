// Obrolan umum AbsenIn: pesan publik untuk anggota aktif, dengan cache lokal agar pesan terakhir langsung tampil.
import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  collection, doc, getDoc, addDoc, deleteDoc, setDoc, query, orderBy, limit,
  onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = id => document.getElementById(id);
const BATAS = 300;
const KUNCI_CACHE = "absenin_obrolan_cache";
const KUNCI_TEMA = "absenin_theme_obrolan";
let profil = null, uid = null, pesan = [], diblokir = new Set(), balasKe = null;

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function ms(v) {
  if (!v) return 0;
  if (typeof v === "number") return v;
  if (v.toMillis) return v.toMillis();
  return Date.parse(v) || 0;
}
function jam(v) {
  const t = ms(v);
  if (!t) return "";
  return new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}
function inisial(nama) {
  const k = String(nama || "?").trim().split(/\s+/);
  return ((k[0] || "?")[0] + (k[1] ? k[1][0] : "")).toUpperCase();
}
function toast(teks) {
  const t = $("obToast");
  t.textContent = teks;
  t.classList.add("on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("on"), 1300);
}
function bisaHapus(p) {
  return profil && (p.user_id === profil.user_id || ["PENGURUS", "SEKRETARIS"].includes(profil.role));
}

function simpanCache() {
  try {
    const kecil = pesan.slice(-50).map(p => ({
      id: p.id, user_id: p.user_id, nama: p.nama, text: p.text,
      t: ms(p.created_at), balas_ke: p.balas_ke || null, balas_teks: p.balas_teks || "", fotoAda: !!p.image
    }));
    localStorage.setItem(KUNCI_CACHE, JSON.stringify(kecil));
  } catch (e) { /* penyimpanan penuh: abaikan */ }
}
function muatCache() {
  try {
    const c = JSON.parse(localStorage.getItem(KUNCI_CACHE) || "[]");
    if (c.length) {
      pesan = c.map(p => ({ ...p, created_at: p.t }));
      $("jumlahOnline").textContent = c.length + " pesan";
      tampilPesan();
    }
  } catch (e) { /* cache rusak: abaikan */ }
}

function tampilPesan() {
  const box = $("pesan");
  const saya = profil ? profil.user_id : null;
  const daftar = pesan.filter(p => !diblokir.has(p.user_id));
  box.innerHTML = "";
  if (!daftar.length) {
    box.innerHTML = '<div class="ob-empty">Belum ada pesan. Mulai obrolan!</div>';
    return;
  }
  for (const p of daftar) {
    const mine = p.user_id === saya;
    const row = document.createElement("div");
    row.className = "ob-row" + (mine ? " saya" : "");
    row.innerHTML =
      (mine ? "" : '<div class="ob-av">' + esc(inisial(p.nama || p.user_id)) + "</div>") +
      '<div class="ob-col">' +
        (mine ? "" : '<div class="ob-nm">' + esc(p.nama || p.user_id) + "</div>") +
        '<div class="ob-bub">' +
          (p.balas_ke ? '<div class="ob-quote">' + esc(p.balas_teks || "") + "</div>" : "") +
          (p.image ? '<img class="ob-img" alt="Foto" src="' + p.image + '">' : (p.fotoAda ? '<div class="ob-quote">Foto</div>' : "")) +
          (p.text ? esc(p.text) : "") +
        "</div>" +
      "</div>";
    pasangTekan(row.querySelector(".ob-bub"), p);
    box.appendChild(row);
  }
  box.scrollTop = box.scrollHeight;
}

// Tekan lama (450 ms) membuka menu. Geser jari menggagalkan tekan agar scroll tetap lancar.
function pasangTekan(el, p) {
  let timer = null, x0 = 0, y0 = 0;
  el.addEventListener("pointerdown", e => {
    x0 = e.clientX; y0 = e.clientY;
    timer = setTimeout(() => { timer = null; bukaMenuPesan(p, el); }, 450);
  });
  el.addEventListener("pointermove", e => {
    if (timer && Math.hypot(e.clientX - x0, e.clientY - y0) > 8) { clearTimeout(timer); timer = null; }
  });
  const batal = () => { if (timer) { clearTimeout(timer); timer = null; } };
  el.addEventListener("pointerup", batal);
  el.addEventListener("pointerleave", batal);
  el.addEventListener("pointercancel", batal);
  el.addEventListener("contextmenu", e => { e.preventDefault(); bukaMenuPesan(p, el); });
}

function bukaMenuPesan(p, bubbleEl) {
  const prev = $("ctxPrev");
  const menu = $("ctxMenu");
  const r = bubbleEl.getBoundingClientRect();
  const mine = p.user_id === (profil && profil.user_id);
  // Pratinjau pesan tampil di posisi pesan aslinya: kanan untuk pesan kamu, kiri untuk yang lain.
  prev.innerHTML = "";
  prev.appendChild(bubbleEl.cloneNode(true));
  prev.style.top = Math.max(12, r.top) + "px";
  prev.style.left = mine ? "auto" : Math.max(12, r.left) + "px";
  prev.style.right = mine ? Math.max(12, innerWidth - r.right) + "px" : "auto";
  menu.innerHTML = "";
  const aksi = [{ label: "Balas", fn: () => setBalas(p) }, { label: "Salin", fn: () => salin(p.text) }];
  if (!mine) {
    aksi.push({ label: "Laporkan", fn: () => lapor(p) });
    aksi.push({ label: "Blokir @" + p.user_id, fn: () => blokir(p.user_id), bahaya: true });
  }
  if (bisaHapus(p)) aksi.push({ label: "Hapus pesan", fn: () => hapusPesan(p), bahaya: true });
  for (const a of aksi) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ob-item" + (a.bahaya ? " danger" : "");
    b.textContent = a.label;
    b.onclick = () => { tutupCtx(); a.fn(); };
    menu.appendChild(b);
  }
  $("ctx").classList.add("on");
  // Menu diletakkan di bawah pratinjau, di sisi yang sama.
  requestAnimationFrame(() => {
    const pr = prev.getBoundingClientRect();
    const atas = Math.min(pr.bottom + 10, innerHeight - menu.offsetHeight - 16);
    menu.style.top = Math.max(12, atas) + "px";
    menu.style.left = mine ? "auto" : Math.max(12, pr.left) + "px";
    menu.style.right = mine ? Math.max(12, innerWidth - pr.right) + "px" : "auto";
  });
}
function tutupCtx() { $("ctx").classList.remove("on"); }

async function salin(teks) {
  let ok = false;
  try { await navigator.clipboard.writeText(teks); ok = true; }
  catch (e) {
    const t = document.createElement("textarea");
    t.value = teks; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    t.remove();
  }
  toast(ok ? "Tersalin" : "Gagal menyalin");
}

let fotoSiap = null;
$("btnFoto").onclick = () => $("fileFoto").click();
$("batalFoto").onclick = () => { fotoSiap = null; $("prevBox").classList.remove("on"); $("fileFoto").value = ""; };
$("fileFoto").addEventListener("change", async e => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) { toast("Hanya foto yang bisa dikirim"); return; }
  try {
    fotoSiap = await kecilkanFoto(file);
    $("prevImg").src = fotoSiap;
    $("prevBox").classList.add("on");
    $("isi").focus();
  } catch (err) {
    toast("Foto tidak bisa dibaca");
  }
});
// Kecilkan foto di browser agar muat di Firestore (maks ~400 KB per foto).
function kecilkanFoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maks = 900;
      let w = img.width, h = img.height;
      const skala = Math.min(1, maks / Math.max(w, h));
      w = Math.round(w * skala); h = Math.round(h * skala);
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      let kualitas = 0.7, hasil = c.toDataURL("image/jpeg", kualitas);
      while (hasil.length > 400000 && kualitas > 0.3) { kualitas -= 0.1; hasil = c.toDataURL("image/jpeg", kualitas); }
      if (hasil.length > 400000) reject(new Error("terlalu besar")); else resolve(hasil);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function setBalas(p) {
  balasKe = p;
  const cuplikan = String(p.text || (p.image ? "Foto" : "")).slice(0, 40);
  $("infoBalas").textContent = "Membalas " + (p.nama || p.user_id) + ": " + cuplikan;
  $("balasBar").classList.add("on");
  $("isi").focus();
}
function batalBalas() {
  balasKe = null;
  $("balasBar").classList.remove("on");
}
$("batalBalas").onclick = batalBalas;

async function lapor(p) {
  try {
    await addDoc(collection(db, "laporan"), {
      pelapor: profil.user_id, pesan_id: p.id, pengirim: p.user_id,
      isi: String(p.text || "").slice(0, 300), created_at: serverTimestamp()
    });
    toast("Pesan dilaporkan. Terima kasih.");
  } catch (e) { toast("Gagal melapor. Coba lagi."); }
}

async function blokir(targetId) {
  if (!confirm("Blokir @" + targetId + "? Pesannya tidak akan terlihat lagi di perangkatmu.")) return;
  try { await setDoc(doc(db, "blokir", uid, "daftar", targetId), { dibuat: serverTimestamp() }); toast("Akun diblokir"); }
  catch (e) { toast("Gagal memblokir"); }
}

async function hapusPesan(p) {
  if (!confirm("Hapus pesan ini?")) return;
  try { await deleteDoc(doc(db, "obrolan", p.id)); toast("Pesan dihapus"); }
  catch (e) { toast("Pesan tidak bisa dihapus"); }
}

function tampilBlokir() {
  const box = $("daftarBlokir");
  if (!diblokir.size) { box.innerHTML = '<p style="color:var(--mut);margin:8px 4px">Belum ada akun yang kamu blokir.</p>'; return; }
  box.innerHTML = "";
  for (const id of diblokir) {
    const row = document.createElement("div");
    row.className = "ob-blok-row";
    row.innerHTML = "<span>@" + esc(id) + "</span>";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Buka blokir";
    btn.onclick = () => deleteDoc(doc(db, "blokir", uid, "daftar", id)).then(() => toast("Blokir dibuka"));
    row.appendChild(btn);
    box.appendChild(row);
  }
}

function tutupSheet(id) { $(id).classList.remove("on"); }
function bukaSheet(id) { $(id).classList.add("on"); }

function temaSekarang() { return document.body.classList.contains("dark") ? "dark" : "light"; }
function gantiTema() {
  document.body.classList.toggle("dark");
  localStorage.setItem(KUNCI_TEMA, temaSekarang());
  setTemaTombol();
}
function setTemaTombol() {
  const gelap = temaSekarang() === "dark";
  $("btnTemaTeks").textContent = gelap ? "Tema terang" : "Tema gelap";
}

function bukaMenu() {
  const daftar = $("daftarMenu");
  daftar.innerHTML = "";
  const item = [
    { label: "Aturan obrolan", fn: () => bukaSheet("sheetAturan") },
    { label: "Akun yang diblokir", fn: () => { tampilBlokir(); bukaSheet("sheetBlokir"); } },
    { label: temaSekarang() === "dark" ? "Tema terang" : "Tema gelap", fn: gantiTema, id: "btnTemaTeks" }
  ];
  for (const it of item) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ob-item";
    b.textContent = it.label;
    if (it.id) b.id = it.id;
    b.onclick = () => { tutupSheet("sheetMenu"); it.fn(); };
    daftar.appendChild(b);
  }
  bukaSheet("sheetMenu");
}

// Kirim pesan: Enter kirim, Shift+Enter baris baru.
$("isi").addEventListener("input", () => {
  const isi = $("isi");
  isi.style.height = "auto";
  isi.style.height = Math.min(isi.scrollHeight, 120) + "px";
  $("btnKirim").classList.toggle("ready", isi.value.trim().length > 0);
});
$("isi").addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("kirimForm").requestSubmit(); }
});

$("kirimForm").addEventListener("submit", async e => {
  e.preventDefault();
  const teks = $("isi").value.trim();
  if ((!teks && !fotoSiap) || teks.length > BATAS || !profil) return;
  const btn = $("btnKirim");
  btn.disabled = true;
  try {
    const data = { user_id: profil.user_id, nama: profil.nama || profil.user_id, text: teks, created_at: serverTimestamp() };
    if (fotoSiap) data.image = fotoSiap;
    if (balasKe) {
      data.balas_ke = balasKe.id;
      data.balas_teks = (balasKe.nama || balasKe.user_id) + ": " + String(balasKe.text || "").slice(0, 80);
    }
    await addDoc(collection(db, "obrolan"), data);
    $("isi").value = "";
    $("isi").style.height = "auto";
    fotoSiap = null;
    $("prevBox").classList.remove("on");
    $("fileFoto").value = "";
    $("btnKirim").classList.remove("ready");
    batalBalas();
  } catch (err) {
    const kode = err && err.code ? err.code : (err && err.message ? err.message : "error");
    toast("Pesan gagal dikirim (" + kode + ")");
    console.error("Kirim obrolan gagal:", err);
  } finally {
    btn.disabled = false;
  }
});

$("btnKembali").onclick = () => { if (history.length > 1) history.back(); else location.href = "index.html"; };
$("btnMenu").onclick = bukaMenu;
$("tutupMenu").onclick = () => tutupSheet("sheetMenu");
$("tutupAturan").onclick = () => tutupSheet("sheetAturan");
$("tutupBlokir").onclick = () => tutupSheet("sheetBlokir");
document.querySelectorAll(".ob-sheet").forEach(s => s.addEventListener("click", e => { if (e.target === s) s.classList.remove("on"); }));
$("ctx").addEventListener("click", e => { if (e.target === $("ctx")) tutupCtx(); });

// Tema tersimpan; jika belum ada, ikuti tema gelap bila sistem gelap.
if (localStorage.getItem(KUNCI_TEMA) === "dark" || (!localStorage.getItem(KUNCI_TEMA) && matchMedia("(prefers-color-scheme: dark)").matches)) {
  document.body.classList.add("dark");
}
muatCache();
if (!localStorage.getItem("absenin_obrolan_hint")) {
  $("hint").classList.add("on");
  setTimeout(() => $("hint").classList.remove("on"), 3500);
  localStorage.setItem("absenin_obrolan_hint", "1");
}

onAuthStateChanged(auth, async user => {
  if (!user) { location.href = "index.html"; return; }
  uid = user.uid;
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists() || snap.data().status === "NONAKTIF") { location.href = "index.html"; return; }
  profil = { ...snap.data(), user_id: snap.data().user_id || "" };
  tampilPesan();

  onSnapshot(query(collection(db, "obrolan"), orderBy("created_at", "asc"), limit(200)), s => {
    pesan = s.docs.map(d => ({ id: d.id, ...d.data() }));
    $("jumlahOnline").textContent = pesan.length + " pesan";
    $("errBox").hidden = true;
    simpanCache();
    tampilPesan();
  }, err => {
    $("jumlahOnline").textContent = "Pesan belum bisa dimuat";
    const box = $("errBox");
    box.hidden = false;
    box.textContent = "Pesan belum bisa dimuat (" + (err && err.code ? err.code : "error") + "). Pastikan aturan Firestore untuk obrolan sudah dipublikasikan.";
  });

  onSnapshot(collection(db, "blokir", uid, "daftar"), s => {
    diblokir = new Set(s.docs.map(d => d.id));
    tampilPesan();
    if ($("sheetBlokir").classList.contains("on")) tampilBlokir();
  });
});
