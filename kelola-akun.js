// Ubah data anggota dan password massal. Dipakai di halaman tambah anggota (pengurus & sekretaris).
import { auth, db, API_BASE } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = id => document.getElementById(id);
const ALFABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

function passwordAcak(panjang = 10) {
  const b = new Uint32Array(panjang);
  crypto.getRandomValues(b);
  return Array.from(b, x => ALFABET[x % ALFABET.length]).join("");
}

async function kirim(path, body) {
  const token = await auth.currentUser.getIdToken();
  const r = await fetch(API_BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Gagal (" + r.status + ")");
  return j;
}

function unduhCsv(nama, baris) {
  const q = v => '"' + String(v ?? "").replaceAll('"', '""') + '"';
  const csv = baris.map(b => b.map(q).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$("editAcak")?.addEventListener("click", () => { $("editPassword").value = passwordAcak(); });

$("editBtn")?.addEventListener("click", async () => {
  const msg = $("editMsg"), btn = $("editBtn");
  const userId = $("editUserId").value.trim().toUpperCase();
  const body = { userId };
  if ($("editNama").value.trim()) body.nama = $("editNama").value.trim();
  if ($("editKelas").value.trim()) body.kelas = $("editKelas").value.trim();
  if ($("editPassword").value) body.password = $("editPassword").value;
  if (!userId) { msg.textContent = "Isi ID unik anggota dulu."; return; }
  if (!body.nama && !body.kelas && !body.password) { msg.textContent = "Tidak ada perubahan yang diisi."; return; }
  btn.disabled = true; msg.textContent = "Menyimpan...";
  try {
    const j = await kirim("/api/admin/reset-password", { action: "update-member", ...body });
    msg.textContent = j.message || "Berhasil disimpan.";
    if (body.password) {
      unduhCsv("password-" + userId + ".csv", [["ID", "PASSWORD_BARU"], [userId, body.password]]);
    }
    $("editPassword").value = "";
  } catch (e) {
    msg.textContent = e.message;
  } finally {
    btn.disabled = false;
  }
});

$("pwAllBtn")?.addEventListener("click", async () => {
  const msg = $("pwAllMsg"), btn = $("pwAllBtn"), scope = $("pwScope").value;
  const konfirmasi = scope === "siswa-sekretaris"
    ? "Buat password baru untuk SEMUA siswa dan sekretaris? Semua akun itu akan keluar dan wajib ganti password saat masuk."
    : "Buat password baru untuk SEMUA siswa? Semua siswa akan keluar dan wajib ganti password saat masuk.";
  if (!confirm(konfirmasi)) return;
  btn.disabled = true; msg.textContent = "Memproses...";
  try {
    const j = await kirim("/api/admin/reset-password", { action: "bulk-password", scope });
    const baris = [["ID", "NAMA", "KELAS", "ROLE", "PASSWORD_BARU", "STATUS"],
      ...j.results.map(r => [r.user_id, r.nama, r.kelas, r.role, r.password, r.status])];
    unduhCsv("password-baru-semua-anggota.csv", baris);
    msg.textContent = `Selesai: ${j.count - j.gagal} berhasil, ${j.gagal} gagal. File CSV sudah diunduh, simpan dengan aman.`;
  } catch (e) {
    msg.textContent = e.message;
  } finally {
    btn.disabled = false;
  }
});

// Opsi "siswa dan sekretaris" hanya untuk pengurus
onAuthStateChanged(auth, async user => {
  if (!user) return;
  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    const role = snap.exists() ? String(snap.data().role || "").toUpperCase() : "";
    if (role !== "PENGURUS") $("pwScopeSekretaris")?.remove();
  } catch (e) {}
});
