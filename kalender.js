// Kalender kegiatan (semua peran): menandai hari kegiatan (activity_days). Untuk siswa, hari yang dia hadir juga ditandai.
// Notifikasi perubahan akun (pengurus): saat akun dinonaktifkan/diaktifkan, anggota itu dikirimi notifikasi.
import { db, auth, sendNotification } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, getDocs, getDoc, doc, query, where, limit } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

let me = null;
onAuthStateChanged(auth, async u => {
  if (!u) return;
  const s = await getDoc(doc(db, "users", u.uid)).catch(() => null);
  me = s && s.exists() ? { uid: u.uid, ...s.data() } : null;
});

const BLN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const pad = n => String(n).padStart(2, "0");
const nowWIB = () => new Date(Date.now() + 7 * 3600000);
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

window.kalender = async function () {
  const now = nowWIB();
  let y = now.getUTCFullYear(), m = now.getUTCMonth();
  const ov = el("div", "pal on dtl");
  const card = el("div", "pal-card dtl-card kal-card");
  const judul = el("div", "dtl-label");
  const grid = el("div", "kal-grid");
  const nav = el("div", "kal-nav");
  const prev = el("button", "btn ghost small", "‹"); prev.type = "button";
  const next = el("button", "btn ghost small", "›"); next.type = "button";
  nav.append(prev, judul, next);
  const tutup = el("button", "btn ghost small dtl-close", "Tutup"); tutup.type = "button";
  card.append(nav, grid, tutup); ov.append(card); document.body.append(ov);
  tutup.addEventListener("click", () => ov.remove());
  ov.addEventListener("click", e => { if (e.target === ov) ov.remove(); });

  let hari = new Set(), hadir = new Set();
  try {
    const ad = await getDocs(collection(db, "activity_days"));
    ad.docs.forEach(d => hari.add(d.id));
    if (me && me.role === "SISWA" && me.user_id) {
      const at = await getDocs(query(collection(db, "attendances"), where("user_id", "==", me.user_id), limit(400)));
      at.docs.forEach(d => { const a = d.data(); if (a.status === "Hadir" || a.status === "Telat") hadir.add(a.date); });
    }
  } catch (e) { /* tampilkan kalender kosong bila data belum bisa dibaca */ }

  const gambar = () => {
    judul.textContent = `${BLN[m]} ${y}`;
    grid.innerHTML = "";
    const awal = new Date(Date.UTC(y, m, 1)).getUTCDay();
    const jumlah = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    for (let i = 0; i < awal; i++) grid.append(el("div", "kal-kosong"));
    for (let d = 1; d <= jumlah; d++) {
      const key = `${y}-${pad(m + 1)}-${pad(d)}`;
      const c = el("div", "kal-hari", String(d));
      if (hari.has(key)) c.classList.add("kal-kegiatan");
      if (hadir.has(key)) c.classList.add("kal-hadir");
      if (key === `${nowWIB().getUTCFullYear()}-${pad(nowWIB().getUTCMonth() + 1)}-${pad(nowWIB().getUTCDate())}`) c.classList.add("kal-today");
      grid.append(c);
    }
  };
  prev.addEventListener("click", () => { m--; if (m < 0) { m = 11; y--; } gambar(); });
  next.addEventListener("click", () => { m++; if (m > 11) { m = 0; y++; } gambar(); });
  gambar();
};

// Notifikasi perubahan akun: saat pengurus menonaktifkan/mengaktifkan akun anggota.
document.addEventListener("click", e => {
  const b = e.target.closest("[data-st][data-uid]");
  if (!b) return;
  const status = b.dataset.st, uid = b.dataset.uid;
  if (!uid || !status) return;
  setTimeout(() => {
    sendNotification({
      title: status === "NONAKTIF" ? "Status akun berubah" : "Status akun berubah",
      body: status === "NONAKTIF" ? "Akun kamu dinonaktifkan. Hubungi pengurus." : "Akun kamu sudah aktif kembali.",
      audience: "user", userId: uid, kind: "pengumuman"
    }).catch(() => {});
  }, 1500);
}, true);
