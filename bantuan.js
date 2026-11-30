// Papan aktivitas Robotik (timeline logbook) dan Pusat bantuan per peran. Dibuka dari kotak cari.
import { db, auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, getDocs, getDoc, doc, addDoc, query, orderBy, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

let me = null;
onAuthStateChanged(auth, async u => {
  if (!u) return;
  const s = await getDoc(doc(db, "users", u.uid)).catch(() => null);
  me = s && s.exists() ? { uid: u.uid, ...s.data() } : null;
});
const admin = () => me && ["PENGURUS", "SEKRETARIS"].includes(String(me.role || "").toUpperCase());
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function kotak(judul) {
  const ov = el("div", "pal on dtl");
  const card = el("div", "pal-card dtl-card");
  card.append(el("div", "dtl-label", judul));
  const isi = el("div", "dtl-rows"); card.append(isi);
  const tutup = el("button", "btn ghost small dtl-close", "Tutup"); tutup.type = "button";
  card.append(tutup); ov.append(card); document.body.append(ov);
  tutup.addEventListener("click", () => ov.remove());
  ov.addEventListener("click", e => { if (e.target === ov) ov.remove(); });
  return { isi, ov };
}

window.papanAktivitas = async function () {
  const { isi } = kotak("Papan aktivitas Robotik");
  if (admin()) {
    const j = el("input", "pal-in"); j.placeholder = "Judul kegiatan"; j.maxLength = 80;
    const t = el("textarea", "pal-in"); t.placeholder = "Catatan singkat"; t.maxLength = 1000; t.rows = 3;
    const tg = el("input", "pal-in"); tg.type = "date";
    const kirim = el("button", "btn small", "Tambah catatan"); kirim.type = "button";
    const msg = el("div", "muted", ""); msg.style.fontSize = "13px";
    kirim.addEventListener("click", async () => {
      if (!j.value.trim() || !tg.value) { msg.textContent = "Isi judul dan tanggal."; return; }
      kirim.disabled = true;
      try {
        await addDoc(collection(db, "logbook"), { date: tg.value, judul: j.value.trim(), isi: t.value.trim(), by: me.nama || "", created_at: serverTimestamp() });
        msg.textContent = "Tersimpan.";
        j.value = ""; t.value = "";
        setTimeout(() => { document.querySelector(".pal")?.remove(); window.papanAktivitas(); }, 400);
      } catch (e) { msg.textContent = "Gagal menyimpan."; }
      kirim.disabled = false;
    });
    isi.append(j, tg, t, kirim, msg);
  }
  try {
    const s = await getDocs(query(collection(db, "logbook"), orderBy("date", "desc"), limit(30)));
    if (!s.size) isi.append(el("div", "dtl-row muted", "Belum ada catatan."));
    s.docs.forEach(d => {
      const a = d.data(); const row = el("div", "dtl-row tl-row");
      row.append(el("div", "notif-t", a.judul || ""), el("div", "notif-m", `${a.date || ""}${a.by ? " · " + a.by : ""}${a.isi ? " · " + a.isi : ""}`));
      isi.append(row);
    });
  } catch (e) { isi.append(el("div", "dtl-row muted", "Data belum bisa dimuat.")); }
};

window.bantuan = function () {
  const { isi } = kotak("Pusat bantuan");
  const peran = me ? String(me.role || "").toUpperCase() : "";
  const bagian = peran === "PENGURUS"
    ? [["Absen manual","Pilih anggota, status, dan tanggal, lalu simpan."],["Kelola anggota","Ubah nama, peran, atau nonaktifkan akun."],["Reset password","Pilih anggota, isi password baru minimal 8 karakter."],["Verifikasi izin","Setujui atau tolak izin dan koreksi absen."],["Kas","Catat pembayaran kas per anggota."]]
    : peran === "SEKRETARIS"
    ? [["Absen manual","Pilih anggota, status, dan tanggal, lalu simpan."],["Verifikasi izin","Setujui atau tolak izin dan koreksi absen."],["Kas","Lihat dan catat pembayaran kas."]]
    : [["Absen","Buka layar QR saat sesi dibuka, lalu pindai kodenya."],["Izin","Ajukan izin atau sakit dari bagian Tidak bisa hadir."],["Koreksi absen","Ajukan koreksi untuk tanggal dalam 7 hari terakhir."],["Kas","Lihat status kas bulanmu."]];
  bagian.forEach(([j, k]) => { const r = el("div", "dtl-row"); r.append(el("div", "notif-t", j), el("div", "notif-m", k)); isi.append(r); });
};
