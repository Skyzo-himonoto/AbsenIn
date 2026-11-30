// Permintaan koreksi absen (memakai alur izin yang sudah ada).
// Siswa: form pengajuan (tanggal max 7 hari ke belakang, status yang benar, alasan singkat). Disimpan di leave_requests.
// Pengurus: saat izin "Koreksi absen" disetujui, catatan absen tanggal itu diperbaiki (status diubah, method Manual, catatan Koreksi).
import { db, auth, syncIzin, API_BASE } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, addDoc, getDoc, getDocs, setDoc, doc, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const ymdWIB = (offsetHari = 0) => {
  const d = new Date(Date.now() + 7 * 3600000 - offsetHari * 86400000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
};
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

let me = null;
onAuthStateChanged(auth, async u => {
  if (!u) return;
  const s = await getDoc(doc(db, "users", u.uid)).catch(() => null);
  me = s && s.exists() ? { uid: u.uid, ...s.data() } : null;
  const sec = document.getElementById("izin");
  if (sec && me && !document.getElementById("btnKoreksi")) {
    const b = el("button", "btn ghost small", "Koreksi absen");
    b.id = "btnKoreksi"; b.type = "button";
    b.style.marginBottom = "10px";
    b.addEventListener("click", bukaForm);
    sec.prepend(b);
  }
});

function bukaForm() {
  const ov = el("div", "pal on dtl");
  const card = el("div", "pal-card dtl-card");
  card.append(el("div", "dtl-label", "Koreksi absen"));
  const tgl = el("input", "pal-in"); tgl.type = "date"; tgl.min = ymdWIB(7); tgl.max = ymdWIB(0); tgl.value = ymdWIB(0);
  const sts = el("select", "pal-in");
  ["Hadir", "Telat"].forEach(v => { const o = el("option", "", v); o.value = v; sts.append(o); });
  const alasan = el("input", "pal-in"); alasan.maxLength = 120; alasan.placeholder = "Alasan singkat";
  const pesan = el("div", "dtl-row muted", "");
  const kirim = el("button", "btn small", "Kirim"); kirim.type = "button";
  const batal = el("button", "btn ghost small dtl-close", "Tutup"); batal.type = "button";
  const row = el("div", "dtl-rows");
  row.append(tgl, sts, alasan, pesan);
  card.append(row, kirim, batal);
  ov.append(card); document.body.append(ov);
  const tutup = () => ov.remove();
  batal.addEventListener("click", tutup);
  ov.addEventListener("click", e => { if (e.target === ov) tutup(); });
  kirim.addEventListener("click", async () => {
    if (!me) { pesan.textContent = "Sesi belum siap. Coba lagi."; return; }
    if (!tgl.value || tgl.value < tgl.min || tgl.value > tgl.max) { pesan.textContent = "Pilih tanggal dalam 7 hari terakhir."; return; }
    kirim.disabled = true;
    try {
      // Deteksi ganda: satu tanggal hanya boleh satu permintaan koreksi yang masih menunggu.
      const ada = await getDocs(query(collection(db, "leave_requests"), where("user_id", "==", me.user_id), where("date", "==", tgl.value)));
      if (ada.docs.some(x => x.data().reason === "Koreksi absen" && x.data().status === "Menunggu")) {
        pesan.textContent = "Sudah ada permintaan koreksi untuk tanggal ini.";
        kirim.disabled = false;
        return;
      }
      const ref = await addDoc(collection(db, "leave_requests"), {
        user_id: me.user_id, nama: me.nama, date: tgl.value,
        reason: "Koreksi absen",
        detail: `Status diminta: ${sts.value}. ${alasan.value.trim()}`.slice(0, 500),
        status: "Menunggu", created_at: serverTimestamp()
      });
      syncIzin(ref.id);
      // Beri tahu pengurus dan sekretaris (gagal diam-diam, pengajuan tetap tersimpan)
      try {
        const tok = await auth.currentUser.getIdToken();
        fetch(API_BASE + "/api/izin-notify", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body: JSON.stringify({ izinId: ref.id }) }).catch(() => {});
      } catch (e) { /* abaikan */ }
      tutup();
      window.toast?.("Permintaan koreksi terkirim.");
    } catch (e) {
      pesan.textContent = "Gagal mengirim. Periksa koneksi.";
      kirim.disabled = false;
    }
  });
}

// Pengurus: persetujuan koreksi memperbaiki catatan absen tanggal itu.
document.addEventListener("click", async e => {
  const b = e.target.closest('[data-izin-status="Disetujui"]');
  if (!b || !b.dataset.izinId) return;
  try {
    const s = await getDoc(doc(db, "leave_requests", b.dataset.izinId));
    if (!s.exists()) return;
    const d = s.data();
    if (d.reason !== "Koreksi absen") return;
    const m = /Status diminta:\s*(Hadir|Telat)/.exec(d.detail || "");
    if (!m) return;
    const id = `${d.user_id}_${d.date}`;
    await setDoc(doc(db, "attendances", id), {
      user_id: d.user_id, nama: d.nama, date: d.date, time: "", method: "Manual",
      status: m[1], created_at: serverTimestamp(), note: "Koreksi absen (disetujui pengurus)"
    }, { merge: true });
  } catch (err) { console.warn("koreksi", err); }
}, true);
