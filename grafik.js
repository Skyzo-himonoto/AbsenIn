// Grafik mini real-time (dashboard siswa): kehadiran per bulan dan status kas per bulan.
// Memakai listener Firestore (onSnapshot), jadi grafik langsung berubah saat data baru masuk.
import { db, auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, onSnapshot, doc, getDoc, query, where, limit } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const BLN = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
function bulanList(n) {
  const now = new Date(Date.now() + 7 * 3600000); const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push({ ym: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, label: BLN[d.getUTCMonth()] });
  }
  return out;
}
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

let kartu = null;
function gambar(hadir, kas) {
  if (!kartu) return;
  kartu.innerHTML = "";
  const maks = Math.max(1, ...hadir.map(h => h.n));
  const grafik = (judul, items, warnaDefault) => {
    const wrap = el("div", "gm-wrap");
    wrap.append(el("div", "gm-judul", judul));
    const bars = el("div", "gm-bars");
    items.forEach(it => {
      const col = el("div", "gm-col");
      const bar = el("div", "gm-bar");
      bar.style.height = Math.max(4, Math.round((it.v / it.max) * 100)) + "%";
      bar.style.background = it.warna || warnaDefault;
      bar.title = it.title || "";
      col.append(bar, el("div", "gm-lbl", it.label));
      bars.append(col);
    });
    wrap.append(bars);
    return wrap;
  };
  const titikLive = el("span", "gm-live");
  titikLive.setAttribute("aria-hidden", "true");
  kartu.append(titikLive,
    grafik("Kehadiran", hadir.map(h => ({ v: h.n, max: maks, label: h.label, title: `${h.n} hari` })), "var(--orange)"),
    grafik("Kas", kas.map(k => ({ v: 100, max: 100, label: k.label, warna: k.lunas ? "#16845b" : "#d6d8de", title: k.lunas ? "Lunas" : "Belum" })), "#d6d8de"));
}

let stopAbsen = null, stopKas = [];
let hadirMap = {}, kasMap = {}, bulan = bulanList(6);

function render() {
  const hadir = bulan.map(b => ({ n: hadirMap[b.ym] || 0, label: b.label }));
  const kas = bulan.map(b => ({ label: b.label, lunas: !!kasMap[b.ym] }));
  gambar(hadir, kas);
}

onAuthStateChanged(auth, async u => {
  if (!u) return;
  try {
    const me = await getDoc(doc(db, "users", u.uid));
    const uid = me.exists() ? String(me.data().user_id || "") : "";
    const stats = document.querySelector("main section.stats");
    if (!uid || !stats || document.getElementById("grafikMini")) return;
    kartu = el("section", "card grafik-mini");
    kartu.id = "grafikMini";
    kartu.style.marginBottom = "20px";
    const hariIni = document.getElementById("sessDist")?.closest("section");
    (hariIni || stats).after(kartu);
    bulan = bulanList(6);

    // Kehadiran: listener real-time
    stopAbsen = onSnapshot(query(collection(db, "attendances"), where("user_id", "==", uid), limit(400)), snap => {
      const hitung = {};
      snap.docs.forEach(d => {
        const a = d.data(); const ym = String(a.date || "").slice(0, 7);
        if (a.status === "Hadir" || a.status === "Telat") hitung[ym] = (hitung[ym] || 0) + 1;
      });
      hadirMap = hitung; render();
    }, () => {});

    // Kas: listener per bulan (6 dokumen)
    stopKas = bulan.map(b => onSnapshot(doc(db, "kas_payments", `${uid}_${b.ym}`), s => {
      kasMap[b.ym] = !!(s.exists() && s.data().status === "Lunas");
      render();
    }, () => {}));
    render();
  } catch (e) { /* diam: dashboard tetap jalan */ }
});
