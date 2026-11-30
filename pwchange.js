// Wajib ganti password: tampil di semua dashboard bila users/{uid}.must_change_password === true.
import { auth, db } from "./firebase.js";
import { updatePassword, signOut } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { pwProblem } from "./pwpolicy.js";

const $ = s => document.querySelector(s);
function show(u, d) {
  const ov = document.createElement("div");
  ov.className = "pw-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Ganti password");
  ov.innerHTML = `<div class="pw-box"><div class="eyebrow">KEAMANAN AKUN</div><h2 style="margin:4px 0 8px">Buat password barumu</h2>
    <p class="muted" style="font-size:14px">Password awal dari pengurus hanya untuk masuk pertama kali. Buat password baru yang hanya kamu yang tahu.</p>
    <label for="pwN1">Password baru</label><input class="input" id="pwN1" type="password" autocomplete="new-password">
    <label for="pwN2">Ulangi password baru</label><input class="input" id="pwN2" type="password" autocomplete="new-password">
    <label style="display:flex;gap:8px;align-items:center;margin:10px 0"><input id="pwShow" type="checkbox" style="width:auto"> Tampilkan password</label>
    <p class="muted" id="pwMsg" style="font-size:13px;min-height:18px" aria-live="polite">Minimal 8 karakter, kombinasi huruf dan angka.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="pwSave" type="button">Simpan password</button><button class="btn ghost" id="pwOut" type="button">Keluar</button></div></div>`;
  document.body.appendChild(ov);
  const main = document.querySelector("main"); main?.setAttribute("inert", ""); document.body.style.overflow = "hidden";
  const msg = t => { $("#pwMsg").textContent = t; };
  $("#pwShow").addEventListener("change", e => { $("#pwN1").type = $("#pwN2").type = e.target.checked ? "text" : "password"; });
  $("#pwOut").addEventListener("click", async () => { try { await signOut(auth); } catch {} location.href = "index.html"; });
  $("#pwSave").addEventListener("click", async () => {
    const a = $("#pwN1").value, b = $("#pwN2").value;
    const bad = pwProblem(a, { id: d.user_id, name: d.nama });
    if (bad) return msg(bad);
    if (a !== b) return msg("Kedua password belum sama.");
    const btn = $("#pwSave"); btn.disabled = true; msg("Menyimpan…");
    try {
      await updatePassword(u, a);
      await updateDoc(doc(db, "users", u.uid), { must_change_password: false });
      location.reload();
    } catch (e) {
      btn.disabled = false;
      msg(e.code === "auth/requires-recent-login" ? "Sesi sudah terlalu lama. Tekan Keluar, masuk lagi, lalu ganti password."
        : e.code === "auth/weak-password" ? "Password terlalu lemah. Coba yang lebih panjang."
        : "Gagal menyimpan: " + (e.message || e));
    }
  });
  $("#pwN1").focus();
}
(async () => {
  try { await auth.authStateReady(); } catch {}
  const u = auth.currentUser; if (!u) return;
  try {
    const d = (await getDoc(doc(db, "users", u.uid))).data();
    if (d && d.must_change_password === true) show(u, d);
  } catch {}
})();
