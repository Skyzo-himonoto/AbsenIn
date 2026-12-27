// Beranda terisi (data nyata, real-time): pengurus = grafik harian, aktivitas, pengumuman, ringkasan kas; siswa = aktivitas saya, pengumuman.
import { db, auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, onSnapshot, doc, getDoc, query, where, orderBy, limit } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const ymdWIB = (off = 0) => { const d = new Date(Date.now() + 7 * 3600000 - off * 86400000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}`; };
const ymWIB = () => ymdWIB(0).slice(0, 7);
const fmtWaktu = ts => { const d = ts && ts.toDate ? ts.toDate() : null; return d ? new Date(d.getTime() + 7*3600000).toISOString().slice(0,16).replace("T"," ") : ""; };
function el(t,c,x){const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n;}
const reduce = () => (matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || document.documentElement.classList.contains("lite");

function kartu(judul, i) {
  const c = el("section", "card bh-card");
  c.style.setProperty("--i", String(i));
  c.append(el("div", "eyebrow", judul.eyebrow), el("h2", "", judul.h));
  c.dataset.ready = "0";
  return c;
}

function bangunWrap() {
  const wrap = el("div", "bh-wrap");
  wrap.id = "berandaHub";
  wrap.style.margin = "16px 0";
  return wrap;
}

function tempelSetelahStatistik(wrap) {
  if (document.getElementById("berandaHub")) return true;
  const stats = document.querySelector(".stats") || [...document.querySelectorAll("main section, main div")].find(x => /terdaftar|Absensi/i.test(x.textContent) && x.children.length >= 2 && x.getBoundingClientRect().height < 320);
  const anchor = stats ? (stats.closest("section") || stats) : document.querySelector("main > *");
  if (!anchor) return false;
  anchor.after(wrap);
  return true;
}

function tampilSetiapKartu(wrap) {
  wrap.querySelectorAll(".bh-card").forEach((c, i) => {
    c.style.animationDelay = (reduce() ? 0 : i * 90) + "ms";
    c.classList.add("bh-in");
  });
}

// Titik bulat per hari: ukuran mengikuti jumlah hadir. Bisa digulir ke samping kalau harinya banyak.
(function pasangGrafikBulat() {
  if (document.getElementById("bhBulatCss")) return;
  const st = document.createElement("style");
  st.id = "bhBulatCss";
  st.textContent = ".bh-bars{gap:4px!important;overflow-x:auto;align-items:flex-end;padding-bottom:2px}" +
    ".bh-col{flex:0 0 auto!important;min-width:22px}" +
    ".bh-bar{max-width:none!important;flex:0 0 auto;border-radius:50%!important}" +
    ".bh-lbl{font-size:10px;white-space:nowrap}";
  document.head.appendChild(st);
})();
function barGrafik(items) {
  const maks = Math.max(1, ...items.map(x => x.n));
  const bars = el("div", "bh-bars");
  items.forEach(it => {
    const col = el("div", "bh-col");
    const b = el("div", "bh-bar");
    const d = it.n > 0 ? Math.round(8 + (it.n / maks) * 16) : 8;
    b.style.width = d + "px";
    b.style.height = d + "px";
    b.title = `${it.n} hadir`;
    col.append(b, el("div", "bh-lbl", it.label));
    bars.append(col);
  });
  return bars;
}

function listDaftar(items, kosong) {
  const box = el("div", "bh-list");
  if (!items.length) box.append(el("div", "bh-row muted", kosong));
  items.forEach(t => box.append(el("div", "bh-row", t)));
  return box;
}

async function mulai(u) {
  const s = await getDoc(doc(db, "users", u.uid)).catch(() => null);
  if (!s || !s.exists()) return;
  const me = s.data(); const role = String(me.role || "SISWA").toUpperCase(); const uid = String(me.user_id || "");
  const pengurus = ["PENGURUS","SEKRETARIS"].includes(role);
  const wrap = bangunWrap();
  if (!tempelSetelahStatistik(wrap)) return;

  const kGrafik = pengurus ? kartu({ eyebrow: "HARI INI", h: "Kehadiran bulan ini" }, 0) : null;
  const kAktivitas = kartu({ eyebrow: pengurus ? "TERBARU" : "SAYA", h: pengurus ? "Aktivitas terbaru" : "Absen terakhir" }, pengurus ? 1 : 0);
  const kPengumuman = kartu({ eyebrow: "INFO", h: "Pengumuman" }, pengurus ? 2 : 1);
  const kKas = pengurus ? kartu({ eyebrow: "KAS", h: "Ringkasan kas bulan ini" }, 3) : null;
  if (kGrafik) kGrafik.dataset.key = "grafik";
  kAktivitas.dataset.key = "aktivitas";
  kPengumuman.dataset.key = "pengumuman";
  if (kKas) kKas.dataset.key = "kas";
  [kGrafik, kAktivitas, kPengumuman, kKas].filter(Boolean).forEach(c => wrap.append(c));

  // Absensi (real-time)
  const qAbsen = pengurus
    ? query(collection(db, "attendances"), orderBy("created_at", "desc"), limit(200))
    : query(collection(db, "attendances"), where("user_id", "==", uid), limit(60));
  onSnapshot(qAbsen, snap => {
    const data = snap.docs.map(d => d.data()).filter(a => a.status === "Hadir" || a.status === "Telat" || !pengurus);
    if (pengurus && kGrafik) {
      const hariIni = Number(ymdWIB(0).slice(8,10)); const bulanIni = ymdWIB(0).slice(0,8);
      const hari = [...Array(hariIni)].map((_, k) => { const key = bulanIni + String(k + 1).padStart(2,"0"); return { key, label: String(k + 1), n: 0 }; });
      const mulai = window.ABSENIN_MULAI || "0000-00-00";
      data.forEach(a => { const h = hari.find(x => x.key === a.date); if (h && a.date >= mulai && (a.status === "Hadir" || a.status === "Telat")) h.n++; });
      kGrafik.querySelectorAll(".bh-bars,.bh-empty").forEach(x => x.remove());
      kGrafik.append(data.length ? barGrafik(hari) : el("div", "bh-empty muted", "Belum ada data kehadiran."));
    }
    const baris = data.slice(0, 5).map(a => `${a.nama || a.user_id || "-"} · ${a.status || "-"} · ${a.date || ""} ${a.time || ""}`);
    kAktivitas.querySelectorAll(".bh-list").forEach(x => x.remove());
    kAktivitas.append(listDaftar(baris, "Belum ada absen."));
  }, () => {});

  // Pengumuman (real-time)
  onSnapshot(query(collection(db, "announcements"), orderBy("created_at", "desc"), limit(3)), snap => {
    const baris = snap.docs.map(d => { const a = d.data(); return `${a.title || "Pengumuman"} · ${fmtWaktu(a.created_at)}`; });
    kPengumuman.querySelectorAll(".bh-list").forEach(x => x.remove());
    kPengumuman.append(listDaftar(baris, "Belum ada pengumuman."));
  }, () => {});

  // Ringkasan kas bulan ini (pengurus)
  if (pengurus && kKas) {
    const ym = ymWIB();
    onSnapshot(collection(db, "kas_payments"), snap => {
      const bulan = snap.docs.filter(d => d.id.endsWith("_" + ym));
      const lunas = bulan.filter(d => d.data().status === "Lunas").length;
      kKas.querySelectorAll(".bh-list").forEach(x => x.remove());
      kKas.append(listDaftar([`Lunas: ${lunas}`, `Belum bayar: ${Math.max(0, (bulan.length - lunas))} (dari catatan bulan ini)`], "Belum ada catatan kas bulan ini."));
    }, () => {});
  }
  tampilSetiapKartu(wrap);
}

onAuthStateChanged(auth, u => { if (u) mulai(u).catch(() => {}); });
