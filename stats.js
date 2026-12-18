function ikonSvg(p){return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';}
// ===== STATISTIK SISWA, LENCANA, DAN CUACA KAMIS (tahap 1: tanpa perubahan aturan Firestore) =====
import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { doc, getDoc, collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

// Lokasi cuaca: ganti dengan koordinat sekolah (default: pusat Jakarta)
const LOKASI = { lat: -6.2, lng: 106.8, nama: "Jakarta" };

const pad = n => String(n).padStart(2, "0");
const wibNow = () => new Date(Date.now() + 7 * 3600000);
const ymd = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#39;" }[c]));

function kartu(judul, eyebrow, isi, id) {
  return `<section class="card stat-card" id="${id}" style="margin-bottom:20px">
    <div class="section-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h2>${esc(judul)}</h2></div></div>
    ${isi}
  </section>`;
}

// ---------- CUACA KAMIS ----------
function nextKamis(now) {
  const dow = now.getUTCDay();
  let add = (4 - dow + 7) % 7;
  if (add === 0 && now.getUTCHours() >= 15) add = 7;
  const d = new Date(now); d.setUTCDate(d.getUTCDate() + add);
  return ymd(d);
}
async function renderCuaca(host) {
  const target = nextKamis(wibNow());
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${LOKASI.lat}&longitude=${LOKASI.lng}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FJakarta&forecast_days=10`;
  try {
    const r = await fetch(url);
    const j = await r.json();
    const i = j.daily.time.indexOf(target);
    if (i < 0) { host.innerHTML = `<p class="muted">Prakiraan Kamis belum tersedia.</p>`; return; }
    const hujan = j.daily.precipitation_probability_max[i];
    const tMax = Math.round(j.daily.temperature_2m_max[i]);
    const tMin = Math.round(j.daily.temperature_2m_min[i]);
    const saran = hujan >= 60 ? "Kemungkinan hujan tinggi. Siapkan latihan di dalam ruangan." :
      hujan >= 30 ? "Ada kemungkinan hujan. Bawa payung." : "Cuaca cerah, aman untuk latihan outdoor.";
    host.innerHTML = `<div class="weather-row"><div class="w-big">${tMax}°</div>
      <div><div><b>Kamis ${esc(target.slice(8))}/${esc(target.slice(5,7))}</b> · ${esc(LOKASI.nama)}</div>
      <div class="muted">Min ${tMin}° · peluang hujan ${hujan}%</div></div></div>
      <p class="muted" style="margin:10px 0 0">${esc(saran)}</p>`;
  } catch (e) {
    host.innerHTML = `<p class="muted">Cuaca tidak bisa dimuat sekarang.</p>`;
  }
}

// ---------- STATISTIK & LENCANA SISWA ----------
function hitung(absensi) {
  const hadir = absensi.filter(a => a.status === "Hadir" || a.status === "Telat");
  const telat = absensi.filter(a => a.status === "Telat").length;
  const tanggal = [...new Set(hadir.map(a => a.date))].sort().reverse();
  // streak: hari kegiatan berturut-turut yang hadir (urut dari terbaru)
  let streak = 0;
  for (const t of tanggal) { streak++; }
  return { total: hadir.length, telat, streak, tanggal, hadirSet: new Set(tanggal) };
}
function lencana(s) {
  const out = [];
  if (s.total >= 1) out.push({ ic: ikonSvg('<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>'), t: "Pemula", d: "Sudah hadir pertama kali" });
  if (s.total >= 5) out.push({ ic: ikonSvg('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'), t: "Rajin", d: "Hadir 5 kali atau lebih" });
  if (s.total >= 10) out.push({ ic: ikonSvg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'), t: "Setia", d: "Hadir 10 kali atau lebih" });
  if (s.total >= 3 && s.telat === 0) out.push({ ic: ikonSvg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), t: "Tepat waktu", d: "Tidak pernah telat (min. 3 kali hadir)" });
  return out;
}
function htmlStatistik(s, awalBulan, hariIni) {
  const bars = [];
  for (let d = 1; d <= hariIni; d++) {
    const key = awalBulan + pad(d);
    const on = s.hadirSet.has(key);
    bars.push(`<div class="bar-col"><div class="bar ${on ? "on" : ""}" title="${key}"></div><small>${d}</small></div>`);
  }
  const lb = lencana(s);
  return `
    <div class="stat-grid">
      <div class="stat-box"><b>${s.total}</b><span>Total hadir</span></div>
      <div class="stat-box"><b>${s.telat}</b><span>Telat</span></div>
      <div class="stat-box"><b>${s.tanggal.length ? s.tanggal.length : 0}</b><span>Hari hadir</span></div>
    </div>
    <div class="bar-chart">${bars.join("")}</div>
    <div class="badge-row">${lb.length ? lb.map(b => `<div class="badge-chip" title="${esc(b.d)}"><span>${b.ic}</span> ${esc(b.t)}</div>`).join("")
      : `<p class="muted" style="margin:0">Hadir sekali untuk membuka lencana pertama.</p>`}</div>`;
}

async function renderSiswa(host, uid) {
  const me = await getDoc(doc(db, "users", uid));
  if (!me.exists()) return;
  const userId = me.data().user_id;
  const q = query(collection(db, "attendances"), where("user_id", "==", userId));
  const snap = await getDocs(q);
  const mulai = window.ABSENIN_MULAI || "2026-11-19";
  const absensi = snap.docs.map(d => d.data()).filter(a => String(a.date || "") >= mulai);
  const s = hitung(absensi);
  const now = wibNow();
  const awalBulan = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-`;
  host.innerHTML = htmlStatistik(s, awalBulan, now.getUTCDate());
}

// ---------- PASANG KE BERANDA ----------
onAuthStateChanged(auth, async u => {
  if (!u) return;
  const main = document.querySelector("main") || document.body;
  const role = (document.body.dataset.role || "").toUpperCase();
  const first = main.querySelector("section");
  const wrap = document.createElement("div");
  wrap.id = "statsWrap";
  wrap.innerHTML = kartu("Cuaca latihan", "KAMIS INI", `<div id="cuacaBox"><p class="muted">Memuat…</p></div>`, "cuacaCard")
    + (role === "SISWA" ? kartu("Kehadiranku", "STATISTIK", `<div id="statBox"><p class="muted">Memuat…</p></div>`, "statCard") : "");
  if (first) first.insertAdjacentElement("beforebegin", wrap); else main.prepend(wrap);
  renderCuaca(document.getElementById("cuacaBox"));
  if (role === "SISWA") {
    try { await renderSiswa(document.getElementById("statBox"), u.uid); }
    catch (e) { document.getElementById("statBox").innerHTML = `<p class="muted">Statistik belum bisa dimuat.</p>`; }
  }
});
