// Untuk akun staf (PENGURUS / SEKRETARIS):
// 1) Tombol pintasan "Dashboard pengurus" di semua dashboard (siswa, sekretaris, pengurus).
// 2) Kolom "Cari nama" di atas daftar anggota yang panjang (absen manual, kelola anggota, reset password).
// Hak akses tetap dijaga server dan aturan Firestore; tombol ini hanya pintasan tampilan.
import { db, auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

function pasangCari() {
  document.querySelectorAll("select.input, select").forEach(sel => {
    if (sel.dataset.cari || sel.options.length < 8) return;
    sel.dataset.cari = "1";
    const isi = [...sel.options].map(o => ({ value: o.value, text: o.textContent }));
    const kotak = el("input", "input cari-nama");
    kotak.type = "search";
    kotak.placeholder = "Cari nama";
    kotak.setAttribute("aria-label", "Cari nama");
    kotak.style.marginBottom = "8px";
    sel.before(kotak);
    kotak.addEventListener("input", () => {
      const q = kotak.value.trim().toLowerCase();
      const nilai = sel.value;
      sel.innerHTML = "";
      isi.filter(x => !q || x.text.toLowerCase().includes(q)).forEach(x => {
        const o = el("option", "", x.text); o.value = x.value; sel.append(o);
      });
      if ([...sel.options].some(o => o.value === nilai)) sel.value = nilai;
      sel.dispatchEvent(new Event("change"));
    });
  });
}

function pasangPintasan(role) {
  if (document.getElementById("pintasStaf")) return;
  const tujuan = role === "PENGURUS" ? "dashboard-pengurus.html" : "dashboard-sekretaris.html";
  const label = role === "PENGURUS" ? "Dashboard pengurus" : "Dashboard sekretaris";
  const a = el("a", "btn ghost small", label);
  a.id = "pintasStaf";
  a.href = tujuan;
  a.style.margin = "0 8px 12px 0";
  const main = document.querySelector("main");
  if (main) main.prepend(a);
}

onAuthStateChanged(auth, async u => {
  if (!u) return;
  try {
    const s = await getDoc(doc(db, "users", u.uid));
    const role = s.exists() ? String(s.data().role || "").toUpperCase() : "";
    if (role === "PENGURUS" || role === "SEKRETARIS") {
      const halaman = location.pathname.split("/").pop();
      // di halaman tujuan sendiri tidak perlu pintasan
      if (!(role === "PENGURUS" && halaman === "dashboard-pengurus.html") && !(role === "SEKRETARIS" && halaman === "dashboard-sekretaris.html")) pasangPintasan(role);
      pasangCari();
      new MutationObserver(pasangCari).observe(document.body, { childList: true, subtree: true });
    }
  } catch (e) { /* diam */ }
});
