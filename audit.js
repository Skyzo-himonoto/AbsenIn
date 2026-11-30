// Riwayat perubahan data (khusus PENGURUS, karena aturan Firestore membatasi baca audit_logs ke pengurus).
// Membuka daftar 60 catatan terakhir: waktu, pelaku, tindakan, dan sasaran.
import { db, auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, getDocs, getDoc, doc, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

let boleh = false;
onAuthStateChanged(auth, async u => {
  if (!u) return;
  try {
    const me = await getDoc(doc(db, "users", u.uid));
    boleh = me.exists() && String(me.data().role || "").toUpperCase() === "PENGURUS";
  } catch (e) { boleh = false; }
});

const fmt = ts => { const d = ts && ts.toDate ? ts.toDate() : null; return d ? new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 16).replace("T", " ") : ""; };
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

window.riwayatPerubahan = async function () {
  if (!boleh) return;
  const ov = el("div", "pal on dtl");
  const card = el("div", "pal-card dtl-card");
  card.append(el("div", "dtl-label", "Riwayat perubahan"));
  const list = el("div", "dtl-rows");
  list.append(el("div", "dtl-row muted", "Memuat…"));
  const tutup = el("button", "btn ghost small dtl-close", "Tutup"); tutup.type = "button";
  card.append(list, tutup); ov.append(card); document.body.append(ov);
  const close = () => ov.remove();
  tutup.addEventListener("click", close);
  ov.addEventListener("click", e => { if (e.target === ov) close(); });
  try {
    const s = await getDocs(query(collection(db, "audit_logs"), orderBy("created_at", "desc"), limit(60)));
    list.innerHTML = "";
    if (!s.size) list.append(el("div", "dtl-row muted", "Belum ada riwayat."));
    s.docs.forEach(d => {
      const a = d.data();
      const row = el("div", "dtl-row");
      row.append(el("div", "notif-t", `${a.action || ""} · ${a.target || ""}`), el("div", "notif-m", `${fmt(a.created_at)} · ${a.actor_id || ""}${a.detail ? " · " + a.detail : ""}`));
      list.append(row);
    });
  } catch (e) { list.innerHTML = ""; list.append(el("div", "dtl-row muted", "Data belum bisa dimuat.")); }
};
