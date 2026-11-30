// Tahap 11: monitoring error. Hanya untuk pengurus/sekretaris (aturan Firestore membolehkan baca system_logs untuk mereka).
// Jika ada catatan SHEETS_SYNC_FAIL dalam 24 jam terakhir, tombol Pengaturan di navbar diberi titik merah. Tanpa teks baru.
import { db } from "./firebase.js";
import { collection, query, where, limit, getDocs } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

async function cekSinkron() {
  try {
    // Hanya filter kesamaan (tanpa indeks gabungan); rentang waktu disaring di browser.
    const snap = await getDocs(query(collection(db, "system_logs"), where("action_type", "==", "SHEETS_SYNC_FAIL"), limit(50)));
    const batas = Date.now() - 24 * 60 * 60 * 1000;
    const n = snap.docs.filter(d => { const t = d.data().timestamp; return t && t.toMillis && t.toMillis() >= batas; }).length;
    document.querySelectorAll('.bnav-btn[data-go="settings"]').forEach(b => b.classList.toggle("has-alert", n > 0));
  } catch (e) { /* diam: tidak mengganggu dashboard */ }
}
cekSinkron();
setInterval(cekSinkron, 5 * 60 * 1000);
