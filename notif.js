// Pusat notifikasi (lonceng) + timeline aktivitas Robotik (tahap 7 dan 8).
// Pengumuman untuk semua; aktivitas terbaru anggota hanya untuk pengurus/sekretaris (sesuai aturan Firestore).
import { db, auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, getDocs, getDoc, doc, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const KEY = "absenin_notif_seen";
let pengumuman = [];
let aktivitas = [];

const fmt = ts => { const d = ts && ts.toDate ? ts.toDate() : null; return d ? new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 16).replace("T", " ") : ""; };
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

async function loadPengumuman() {
  try {
    const s = await getDocs(query(collection(db, "announcements"), orderBy("created_at", "desc"), limit(15)));
    pengumuman = s.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { pengumuman = []; }
  const seen = Number(localStorage.getItem(KEY) || 0);
  const baru = pengumuman.filter(i => i.created_at && i.created_at.toMillis && i.created_at.toMillis() > seen).length;
  document.querySelectorAll(".notif-btn").forEach(b => b.classList.toggle("has-new", baru > 0));
}

// Aktivitas terbaru: hanya untuk pengurus/sekretaris.
onAuthStateChanged(auth, async u => {
  if (!u) return;
  try {
    const me = await getDoc(doc(db, "users", u.uid));
    const role = me.exists() ? String(me.data().role || "").toUpperCase() : "";
    if (role !== "PENGURUS" && role !== "SEKRETARIS") return;
    const s = await getDocs(query(collection(db, "attendances"), orderBy("created_at", "desc"), limit(12)));
    aktivitas = s.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { aktivitas = []; }
});

function openPanel() {
  const ov = el("div", "pal on dtl");
  const card = el("div", "pal-card dtl-card");
  card.append(el("div", "dtl-label", "Notifikasi"));
  const list = el("div", "dtl-rows");
  if (!pengumuman.length) list.append(el("div", "dtl-row muted", "Belum ada pengumuman."));
  pengumuman.forEach(i => {
    const row = el("div", "dtl-row");
    row.append(el("div", "notif-t", i.title || "Pengumuman"), el("div", "notif-m", `${fmt(i.created_at)}${i.body ? " · " + i.body : ""}`));
    list.append(row);
  });
  card.append(list);
  if (aktivitas.length) {
    card.append(el("div", "dtl-label", "Aktivitas terbaru"));
    const tl = el("div", "dtl-rows tl");
    aktivitas.forEach(a => {
      const row = el("div", "dtl-row tl-row");
      row.append(el("div", "notif-t", `${a.nama || a.user_id} · ${a.status || ""}`), el("div", "notif-m", `${a.date || ""} ${a.time || ""} · ${a.method || ""}`));
      tl.append(row);
    });
    card.append(tl);
  }
  const tutup = el("button", "btn ghost small dtl-close", "Tutup");
  tutup.type = "button";
  card.append(tutup);
  ov.append(card);
  document.body.append(ov);
  const close = () => ov.remove();
  tutup.addEventListener("click", close);
  ov.addEventListener("click", e => { if (e.target === ov) close(); });
  localStorage.setItem(KEY, String(Date.now()));
  document.querySelectorAll(".notif-btn").forEach(b => b.classList.remove("has-new"));
}

const host = document.querySelector(".top-actions") || document.querySelector("main");
if (host) {
  const b = el("button", "notif-btn");
  b.type = "button";
  b.setAttribute("aria-label", "Notifikasi");
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 6 2.5 7 2.5 7h-17S6 14 6 8"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>';
  b.addEventListener("click", openPanel);
  host.prepend(b);
}
loadPengumuman();
