// Ubah peran anggota (khusus PENGURUS): Siswa / Sekretaris / Pengurus + jabatan. Tiap perubahan dicatat di riwayat perubahan.
import { db, auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { doc, getDoc, getDocs, updateDoc, addDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

let me = null;
onAuthStateChanged(auth, async u => {
  if (!u) return;
  const s = await getDoc(doc(db, "users", u.uid)).catch(() => null);
  me = s && s.exists() ? { uid: u.uid, ...s.data() } : null;
  pasang();
});

function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
let sudah = false;

function pasang() {
  if (sudah || !me || String(me.role || "").toUpperCase() !== "PENGURUS") return;
  const nama = document.getElementById("mgName");
  if (!nama) return;
  sudah = true;
  let semua = [];
  getDocs(collection(db, "users")).then(q => { semua = q.docs.map(d => ({ docId: d.id, ...d.data() })); isiDariPilihan(); }).catch(() => {});
  const wrap = el("div", "peran-wrap");
  wrap.style.marginTop = "12px";
  const lblPeran = el("label", "", "Peran");
  const selPeran = el("select", "input");
  ["SISWA", "SEKRETARIS", "PENGURUS"].forEach(v => { const o = el("option", "", v); o.value = v; selPeran.append(o); });
  const lblJab = el("label", "", "Jabatan");
  const inpJab = el("input", "input"); inpJab.placeholder = "contoh: Ketua"; inpJab.maxLength = 40;
  const pesan = el("div", "muted", "");
  pesan.style.fontSize = "13px";
  const simpan = el("button", "btn small", "Simpan peran"); simpan.type = "button";
  simpan.style.marginTop = "8px";
  wrap.append(lblPeran, selPeran, lblJab, inpJab, pesan);
  // Satu kartu: bagian Peran & Jabatan masuk di atas baris tombol, tombol disusun grid 2 kolom.
  const baris = document.getElementById("mgRename")?.parentElement || nama.parentElement;
  baris.before(wrap);
  baris.classList.add("kelola-row");
  baris.append(simpan);
  simpan.classList.add("kelola-btn");
  wrap.classList.add("kelola-peran");
  wrap.style.marginTop = "14px";

  let isiDariPilihan = () => {}; // diganti di bawah
  isiDariPilihan = () => {
    const id = document.getElementById("mgUser")?.value;
    const m = semua.find(x => x.docId === id);
    if (m) { selPeran.value = String(m.role || "SISWA").toUpperCase(); inpJab.value = m.jabatan || ""; }
  };
  document.getElementById("mgUser")?.addEventListener("change", () => setTimeout(isiDariPilihan, 0));
  setTimeout(isiDariPilihan, 300);

  simpan.addEventListener("click", async () => {
    const id = document.getElementById("mgUser")?.value;
    if (!id) return;
    if (id === me.uid || semua.find(x => x.docId === id)?.user_id === me.user_id) {
      pesan.textContent = "Peran akun sendiri tidak bisa diubah di sini.";
      return;
    }
    simpan.disabled = true;
    try {
      const jabatan = selPeran.value === "SISWA" ? "" : inpJab.value.trim();
      await updateDoc(doc(db, "users", id), { role: selPeran.value, jabatan });
      await addDoc(collection(db, "audit_logs"), {
        actor_uid: me.uid, actor_id: me.user_id, actor_role: me.role,
        action: "PERAN_UBAH", target: id.slice(0, 60),
        detail: `${selPeran.value}${jabatan ? " · " + jabatan : ""}`.slice(0, 300),
        created_at: serverTimestamp()
      });
      pesan.textContent = "Peran tersimpan.";
    } catch (e) {
      pesan.textContent = "Gagal menyimpan. Periksa koneksi.";
    }
    simpan.disabled = false;
  });
}
