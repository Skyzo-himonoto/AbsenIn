// Tahap 6: detail profil anggota (hanya baca). Pengurus/sekretaris mencari anggota di kotak cari, lalu kartu detail terbuka.
import { db } from "./firebase.js";
import { collection, getDocs, query, where, limit, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const ymWIB = () => { const d = new Date(Date.now() + 7 * 3600000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
let members = null;

async function loadMembers() {
  if (members) return members;
  const s = await getDocs(query(collection(db, "users"), limit(300)));
  members = s.docs.map(d => ({ uid: d.id, ...d.data() })).filter(m => m.user_id);
  return members;
}
loadMembers().catch(() => {});

// Dipanggil navbar.js untuk menambah hasil anggota di kotak cari.
window.absenInExtra = q => {
  const t = (q || "").trim().toLowerCase();
  if (!t || !members) return [];
  return members
    .filter(m => (m.nama || "").toLowerCase().includes(t))
    .slice(0, 6)
    .map(m => ({ label: (members.filter(y => (y.nama || "").toLowerCase() === (m.nama || "").toLowerCase()).length > 1) ? `${m.nama} (${m.user_id})` : (m.nama || m.user_id), run: () => openDetail(m) }));
};

function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

async function openDetail(m) {
  const ov = el("div", "pal on dtl");
  const card = el("div", "pal-card dtl-card");
  const top = el("div", "dtl-top");
  top.append(el("div", "dtl-name", m.nama || m.user_id), el("div", "dtl-sub", `${m.user_id}${m.kelas ? " · " + m.kelas : ""}${m.role && m.role !== "SISWA" ? " · " + m.role : ""}`));
  const rows = el("div", "dtl-rows");
  const tutup = el("button", "btn ghost small dtl-close", "Tutup");
  tutup.type = "button";
  card.append(top, rows, tutup);
  ov.append(card);
  document.body.append(ov);
  const close = () => ov.remove();
  tutup.addEventListener("click", close);
  ov.addEventListener("click", e => { if (e.target === ov) close(); });

  const ym = ymWIB();
  const [y, mo] = ym.split("-").map(Number);
  rows.append(el("div", "dtl-row", "Memuat…"));
  try {
    const [att, kas] = await Promise.all([
      getDocs(query(collection(db, "attendances"), where("user_id", "==", m.user_id), limit(200))),
      getDoc(doc(db, "kas_payments", `${m.user_id}_${ym}`)).catch(() => null)
    ]);
    const hari = att.docs.map(d => d.data());
    const bulanIni = countBulan(hari, ym);
    const terbaru = [...hari].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 5);
    rows.innerHTML = "";
    rows.append(el("div", "dtl-row", `Kehadiran bulan ini: ${bulanIni} hari`));
    const kasSt = kas && kas.exists() ? (kas.data().status === "Lunas" ? "Lunas" : "Belum bayar") : "Belum dicatat";
    rows.append(el("div", "dtl-row", `Kas ${BULAN[mo - 1]} ${y}: ${kasSt}`));
    rows.append(el("div", "dtl-label", "Riwayat terbaru"));
    if (!terbaru.length) rows.append(el("div", "dtl-row muted", "Belum ada riwayat."));
    terbaru.forEach(a => rows.append(el("div", "dtl-row", `${a.date} · ${a.time || ""} · ${a.status || ""}`)));
  } catch (e) {
    rows.innerHTML = "";
    rows.append(el("div", "dtl-row muted", "Data belum bisa dimuat."));
  }
}
function countBulan(list, ym) { return list.filter(a => String(a.date || "").startsWith(ym) && (a.status === "Hadir" || a.status === "Telat")).length; }
