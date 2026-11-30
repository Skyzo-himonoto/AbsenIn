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
  if (s.total >= 1) out.push({ ic: "🌱", t: "Pemula", d: "Sudah hadir pertama kali" });
  if (s.total >= 5) out.push({ ic: "🔥", t: "Rajin", d: "Hadir 5 kali atau lebih" });
  if (s.total >= 10) out.push({ ic: "🏆", t: "Setia", d: "Hadir 10 kali atau lebih" });
  if (s.total >= 3 && s.telat === 0) out.push({ ic: "⏰", t: "Tepat waktu", d: "Tidak pernah telat (min. 3 kali hadir)" });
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
