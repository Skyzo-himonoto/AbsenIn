// Obrolan umum AbsenIn: pesan publik untuk anggota aktif. Pesan dibaca dan dikirim langsung ke Firestore.
import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  collection, doc, getDoc, addDoc, deleteDoc, setDoc, query, orderBy, limit,
  onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = id => document.getElementById(id);
const BATAS = 300;
let profil = null, uid = null;
let pesan = [], diblokir = new Set(), balasKe = null, pesanAktif = null;

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function jam(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}
function bisaHapus(p) {
  return profil && (p.user_id === profil.user_id || ["PENGURUS", "SEKRETARIS"].includes(profil.role));
}

function inisial(nama) {
  const t = String(nama || "?").trim().split(/\s+/);
  return ((t[0] || "?")[0] + (t[1] ? t[1][0] : "")).toUpperCase();
}

function tampilPesan() {
  const box = $("pesan");
  const daftar = pesan.filter(p => !diblokir.has(p.user_id));
  box.innerHTML = "";
  if (!daftar.length) {
    box.innerHTML = '<div class="ob-empty">Belum ada pesan. Mulai obrolan!</div>';
    return;
  }
  for (const p of daftar) {
    const saya = p.user_id === profil.user_id;
    const row = document.createElement("div");
    row.className = "ob-row" + (saya ? " saya" : "");
    row.innerHTML =
      '<div class="ob-av">' + esc(inisial(p.nama || p.user_id)) + '</div>' +
      '<div class="ob-bub">' +
        (saya ? "" : '<div class="ob-nm">' + esc(p.nama || p.user_id) + '</div>') +
        (p.balas_ke ? '<div class="ob-quote">' + esc(p.balas_teks || "") + '</div>' : "") +
        '<div class="ob-txt">' + esc(p.text) + '</div>' +
        '<div class="ob-tm">' + jam(p.created_at) + '</div>' +
      '</div>';
    let timer = null;
    const mulai = () => { timer = setTimeout(() => bukaAksi(p), 500); };
    const batal = () => clearTimeout(timer);
    const bub = row.querySelector(".ob-bub");
    bub.addEventListener("pointerdown", mulai);
    bub.addEventListener("pointerup", batal);
    bub.addEventListener("pointerleave", batal);
    bub.addEventListener("pointercancel", batal);
    bub.addEventListener("contextmenu", e => { e.preventDefault(); bukaAksi(p); });
    box.appendChild(row);
  }
  box.scrollTop = box.scrollHeight;
}

function bukaAksi(p) {
  pesanAktif = p;
  const aksi = [{ label: "Balas", fn: () => setBalas(p) }, { label: "Salin", fn: () => salin(p.text) }];
  if (p.user_id !== profil.user_id) {
    aksi.push({ label: "Laporkan", fn: () => lapor(p) });
    aksi.push({ label: "Blokir @" + p.user_id, fn: () => blokir(p.user_id), bahaya: true });
  }
  if (bisaHapus(p)) aksi.push({ label: "Hapus pesan", fn: () => hapusPesan(p), bahaya: true });
  const wrap = $("daftarAksi");
  wrap.innerHTML = "";
  for (const a of aksi) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = a.label;
    if (a.bahaya) b.className = "bahaya";
    b.onclick = () => { tutupSheet("sheetAksi"); a.fn(); };
    wrap.appendChild(b);
  }
  $("sheetAksi").classList.add("open");
}

function tutupSheet(id) { $(id).classList.remove("open"); }

function setBalas(p) {
  balasKe = p;
  $("infoBalas").textContent = "Membalas " + (p.nama || p.user_id);
  $("balasBar").classList.add("on");
  $("isi").focus();
}
function batalBalas() {
  balasKe = null;
  $("balasBar").classList.remove("on");
}
$("batalBalas").onclick = batalBalas;

async function salin(teks) {
  try { await navigator.clipboard.writeText(teks); } catch (e) { /* abaikan */ }
}

async function lapor(p) {
  try {
    await addDoc(collection(db, "laporan"), {
      pelapor: profil.user_id, pesan_id: p.id, pengirim: p.user_id,
      isi: String(p.text || "").slice(0, 300), created_at: serverTimestamp()
    });
    $("status").querySelector("#jumlahOnline").textContent = "Pesan dilaporkan. Terima kasih.";
  } catch (e) {
    $("status").querySelector("#jumlahOnline").textContent = "Gagal melapor. Coba lagi.";
  }
}

async function blokir(targetId) {
  if (!confirm("Blokir @" + targetId + "? Pesannya tidak akan terlihat lagi di perangkatmu.")) return;
  await setDoc(doc(db, "blokir", uid, "daftar", targetId), { dibuat: serverTimestamp() });
}

async function hapusPesan(p) {
  if (!confirm("Hapus pesan ini?")) return;
  try { await deleteDoc(doc(db, "obrolan", p.id)); }
  catch (e) { alert("Pesan tidak bisa dihapus."); }
}

function tampilBlokir() {
  const box = $("daftarBlokir");
  if (!diblokir.size) { box.innerHTML = '<p class="muted">Belum ada akun yang kamu blokir.</p>'; return; }
  box.innerHTML = "";
  for (const id of diblokir) {
    const row = document.createElement("div");
    row.className = "obr-blok-row";
    row.innerHTML = `<span>@${esc(id)}</span>`;
    const btn = document.createElement("button");
    btn.className = "btn small ghost";
    btn.type = "button";
    btn.textContent = "Buka blokir";
    btn.onclick = () => deleteDoc(doc(db, "blokir", uid, "daftar", id));
    row.appendChild(btn);
    box.appendChild(row);
  }
}

$("kirimForm").addEventListener("submit", async e => {
  e.preventDefault();
  const teks = $("isi").value.trim();
  if (!teks || teks.length > BATAS || !profil) return;
  const btn = $("btnKirim");
  btn.disabled = true;
  try {
    const data = { user_id: profil.user_id, nama: profil.nama || profil.user_id, text: teks, created_at: serverTimestamp() };
    if (balasKe) {
      data.balas_ke = balasKe.id;
      data.balas_teks = (balasKe.nama || balasKe.user_id) + ": " + String(balasKe.text || "").slice(0, 80);
    }
    await addDoc(collection(db, "obrolan"), data);
    $("isi").value = "";
    batalBalas();
  } catch (err) {
    alert("Pesan gagal dikirim. Periksa koneksi.");
  } finally {
    btn.disabled = false;
  }
});

$("btnKembali").onclick = () => { if (history.length > 1) history.back(); else location.href = "index.html"; };
$("btnTema").onclick = () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("absenin_theme_obrolan", document.body.classList.contains("dark") ? "dark" : "light");
};
$("btnAturan").onclick = () => $("sheetAturan").classList.add("open");
$("tutupAturan").onclick = () => tutupSheet("sheetAturan");
$("btnDiblokir").onclick = () => { tampilBlokir(); $("sheetBlokir").classList.add("open"); };
$("tutupBlokir").onclick = () => tutupSheet("sheetBlokir");
$("tutupAksi").onclick = () => tutupSheet("sheetAksi");
document.querySelectorAll(".obr-sheet").forEach(s => s.addEventListener("click", e => { if (e.target === s) s.classList.remove("open"); }));

onAuthStateChanged(auth, async user => {
  if (!user) { location.href = "index.html"; return; }
  uid = user.uid;
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists() || snap.data().status === "NONAKTIF") { location.href = "index.html"; return; }
  profil = { ...snap.data(), user_id: snap.data().user_id || "" };
  if (localStorage.getItem("absenin_theme_obrolan") === "dark") document.body.classList.add("dark");

  onSnapshot(query(collection(db, "obrolan"), orderBy("created_at", "asc"), limit(200)), s => {
    pesan = s.docs.map(d => ({ id: d.id, ...d.data() }));
    $("jumlahOnline").textContent = pesan.length + " pesan";
    $("errBox").hidden = true;
    tampilPesan();
  }, err => {
    $("jumlahOnline").textContent = "Pesan belum bisa dimuat";
    const box = $("errBox");
    box.hidden = false;
    box.textContent = "Pesan belum bisa dimuat (" + (err && err.code ? err.code : "error") + "). Kemungkinan aturan Firestore untuk obrolan belum dipublikasikan, atau akunmu belum punya data di sistem.";
  });

  onSnapshot(collection(db, "blokir", uid, "daftar"), s => {
    diblokir = new Set(s.docs.map(d => d.id));
    tampilPesan();
    if ($("sheetBlokir").classList.contains("open")) tampilBlokir();
  });
});
