// Rekap kehadiran bulanan per anggota (pengurus & sekretaris). Bisa diunduh sebagai CSV.
import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, getDocs, getDoc, doc, query, where, limit } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = id => document.getElementById(id);
let baris = [];

function bulanIni() { return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 7); }
$("bulan").value = bulanIni();
$("bulan").onchange = muat;
$("unduh").onclick = unduhCsv;

onAuthStateChanged(auth, async u => {
  if (!u) { location.href = "index.html"; return; }
  const me = await getDoc(doc(db, "users", u.uid));
  if (!me.exists() || !["PENGURUS", "SEKRETARIS"].includes(me.data().role)) {
    $("info").textContent = "Halaman ini hanya untuk pengurus dan sekretaris.";
    $("tabel").hidden = true;
    return;
  }
  muat();
});

async function muat() {
  const ym = $("bulan").value;
  if (!ym) return;
  $("info").textContent = "Memuat…";
  try {
    const [users, absen] = await Promise.all([
      getDocs(query(collection(db, "users"), limit(500))),
      getDocs(query(collection(db, "attendances"),
        where("date", ">=", ym + "-01"), where("date", "<=", ym + "-31"), limit(5000)))
    ]);
    const hitung = {};
    absen.docs.forEach(d => {
      const a = d.data();
      if (!a.user_id) return;
      hitung[a.user_id] = hitung[a.user_id] || { hadir: 0, telat: 0 };
      if (a.status === "Hadir") hitung[a.user_id].hadir++;
      else if (a.status === "Telat") hitung[a.user_id].telat++;
    });
    baris = users.docs.map(d => d.data())
      .filter(x => x.status !== "NONAKTIF")
      .map(x => {
        const h = hitung[x.user_id] || { hadir: 0, telat: 0 };
        return { id: x.user_id || "", nama: x.nama || "", kelas: x.kelas || "", hadir: h.hadir, telat: h.telat };
      })
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
    tampil();
    $("info").textContent = "Bulan " + ym + " · " + baris.length + " anggota";
  } catch (e) {
    $("info").textContent = "Gagal memuat (" + (e.code || "error") + ")";
  }
}

function tampil() {
  const tbody = $("isi");
  tbody.innerHTML = "";
  baris.forEach((b, i) => {
    const tr = document.createElement("tr");
    [i + 1, b.id, b.nama, b.kelas, b.hadir, b.telat].forEach(v => {
      const td = document.createElement("td");
      td.textContent = v;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  $("tabel").hidden = false;
}

function unduhCsv() {
  const ym = $("bulan").value;
  const kolom = ["No", "ID", "Nama", "Kelas", "Hadir", "Telat"];
  const baris2 = [kolom.join(",")].concat(baris.map((b, i) =>
    [i + 1, b.id, b.nama, b.kelas, b.hadir, b.telat].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(",")));
  const blob = new Blob(["\uFEFF" + baris2.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "rekap-kehadiran-" + ym + ".csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
