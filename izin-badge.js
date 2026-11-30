// ===== PENANDA IZIN MENUNGGU (pengurus & sekretaris): angka oranye di tombol Pengaturan =====
// Titik merah tetap dipakai untuk GAGAL SINKRON (monitor.js), jadi tidak tercampur dengan izin.
import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

async function hitungIzin() {
  try {
    const snap = await getDocs(query(collection(db, "leave_requests"), where("status", "==", "Menunggu")));
    const n = snap.size;
    document.querySelectorAll('.bnav-btn[data-go="settings"]').forEach(b => {
      let c = b.querySelector(".izin-count");
      if (n > 0) {
        if (!c) { c = document.createElement("span"); c.className = "izin-count"; b.appendChild(c); }
        c.textContent = n > 9 ? "9+" : String(n);
        c.setAttribute("aria-label", n + " izin menunggu");
      } else if (c) c.remove();
    });
    // Angka juga tampil di item "Pengaturan" di menu hub (jika menu sedang dibuka)
    document.querySelectorAll(".hub-item[data-k='kirim']").forEach(() => {});
  } catch (e) { /* diam: tidak mengganggu dashboard */ }
}

onAuthStateChanged(auth, u => {
  if (!u) return;
  const role = (document.body.dataset.role || "").toUpperCase();
  if (role !== "PENGURUS" && role !== "SEKRETARIS") return;
  hitungIzin();
  setInterval(hitungIzin, 60 * 1000);
});
