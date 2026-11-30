// Onboarding AbsenIn: tutorial dashboard (siswa, sekali saat login pertama) dan tutorial menu Pengaturan (semua peran, sekali saat pertama dibuka).
// Keduanya bisa diulang dari Pengaturan > Bantuan.
import { auth, db } from "./firebase.js";
import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = s => document.querySelector(s);
const session = () => { try { return JSON.parse(localStorage.getItem("ear_session")); } catch { return null; } };
const who = () => session()?.id || "anon";
const FLAGS = {
  main: { ls: () => "absenin_onb_" + who(), field: "onboarded" },
  settings: { ls: () => "absenin_onb_settings_" + who(), field: "onboarded_settings" }
};

const MAIN = [
  { t: "Selamat datang di AbsenIn", d: "Tur singkat ini menunjukkan cara memakai AbsenIn. Cuma sekitar 1 menit. Kamu bisa mengulangnya lewat foto bulat di pojok atas, lalu Bantuan." },
  { sel: "#sessInfo", t: "Status sesi absen", d: "Di sini kamu lihat apakah pengurus sudah membuka sesi absen hari ini, jam buka dan tutupnya, serta statusmu." },
  { sel: "#sessDist", t: "Cek jarak ke titik absen", d: "Absen hanya sah kalau kamu berada di radius lokasi kegiatan. Tekan tombol ini sebelum scan untuk memastikan kamu cukup dekat." },
  { sel: "#scanBtn", t: "Scan QR untuk absen", d: "Saat sesi dibuka, tekan tombol ini, izinkan kamera dan lokasi, lalu pindai QR di layar pengurus. QR berganti tiap 30 detik, jadi tidak bisa dititipkan." },
  { sel: "#heroAvatar", t: "Profil ID kamu", d: "Ketuk foto untuk membuka Pengaturan: ganti foto, background profil, warna bingkai, dan nama tampilan." },
  { sel: "#sumGrid", t: "Ringkasan bulan ini", d: "Jumlah hadir, telat, izin, dan alpa kamu bulan ini, plus peringkat dan hari kegiatan hadir beruntun." },
  { sel: "#riwayat", t: "Riwayat kehadiran", d: "Semua catatan absenmu: tanggal, jam, status, dan metode. Kalau ada yang tidak cocok, hubungi pengurus." },
  { sel: "#izin", t: "Ajukan izin", d: "Tidak bisa hadir? Ajukan izin sebelum kegiatan lewat form ini. Statusnya (Menunggu, Disetujui, Ditolak) tampil di tabel bawahnya." },
  { sel: "#setBtn", t: "Selesai!", d: "Semua pengaturan ada di foto bulat ini: profil, tampilan, notifikasi, keamanan, dan Bantuan. Selamat berkarya di Robotik!" }
];
const SETTINGS = [
  { t: "Selamat datang di Pengaturan", d: "Semua fitur dikelompokkan di sini supaya dashboard tetap rapi. Ketuk satu kategori untuk membukanya." },
  { sel: "#pfPhoto", t: "Foto dan background profil", d: "Ini satu-satunya foto profilmu. Ganti foto, selfie, atau background langsung dari kartu ini, perubahan tersimpan otomatis." },
  { sel: '[data-go="profil"]', t: "Profil", d: "Warna bingkai foto, nama tampilan, dan bio singkat." },
  { sel: '[data-go="tampilan"]', t: "Tampilan", d: "Pilih tema terang atau gelap, background halaman dari galeri HP, dan mode hemat animasi kalau HP terasa berat." },
  { sel: '[data-go="notif"]', t: "Notifikasi", d: "Aktifkan notifikasi lalu pilih jenis yang mau kamu terima: pengumuman, pengingat kegiatan, kabar izin, atau pengingat kas." },
  { sel: '[data-go="aman"]', t: "Keamanan", d: "Ganti password di sini. Untuk pengurus, ada juga kewajiban ganti password anggota dan riwayat tindakan." },
  { sel: '[data-go="akun"]', t: "Permintaan akun", d: "Calon anggota yang mendaftar muncul di sini. Buat akunnya, chat lewat WhatsApp, atau tolak." },
  { sel: '[data-go="staff"]', t: "Akun pengurus", d: "Daftar pengurus dan sekretaris. Ubah jabatan atau nonaktifkan akun yang tidak dipakai lagi. Tiap pengurus login dengan ID-nya sendiri." },
  { sel: '[data-go="data"]', t: "Data dan cadangan", d: "Unduh cadangan data dan pulihkan data yang hilang dengan aman." },
  { sel: '[data-go="bantuan"]', t: "Bantuan", d: "Ulangi tutorial dashboard atau tutorial Pengaturan ini kapan saja dari sini." },
  { sel: "#pfLogout", t: "Keluar", d: "Akhiri sesi di perangkat ini setelah selesai, terutama kalau memakai HP bersama." }
];

/*TIP-START*/
// Pilih sisi kartu penjelasan (atas/bawah layar) supaya tidak menutupi target yang disorot.
function tipSide(r, vh, tipH) {
  const band = tipH + 14 + 8;
  const bottomFree = r.bottom <= vh - band;
  const topFree = r.top >= band;
  const low = r.top + r.height / 2 > vh / 2;
  if (bottomFree && topFree) return low ? "top" : "bottom";
  if (bottomFree) return "bottom";
  if (topFree) return "top";
  return low ? "top" : "bottom";
}
/*TIP-END*/

let list = [], i = 0, key_ = "main", ov, spot, tip, running = false, raf = 0;
// Elemen dianggap tampil hanya jika benar-benar terlihat (bukan di dalam panel yang tertutup)
const shown = el => !!el && el.getClientRects().length > 0 && !el.closest(".drw:not(.on)")
  && (typeof el.checkVisibility !== "function" || el.checkVisibility({ checkVisibilityCSS: true }));

function mark(k) {
  const f = FLAGS[k];
  try { localStorage.setItem(f.ls(), "1"); } catch {}
  const uid = auth.currentUser?.uid;
  if (uid) updateDoc(doc(db, "users", uid), { [f.field]: true }).catch(() => {}); // cadangan lintas perangkat (butuh rules terbaru)
}
function close(done) {
  if (!running) return;
  running = false;
  ov?.remove(); spot?.remove(); tip?.remove();
  removeEventListener("resize", onMove); removeEventListener("scroll", onMove, true); removeEventListener("keydown", onKey);
  if (done) mark(key_);
}
function onKey(e) { if (e.key === "Escape") close(true); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); }
function go(n) { const j = i + n; if (j < 0) return; if (j >= list.length) return close(true); i = j; render(); }
function onMove() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; place(); }); } // ikuti gulir/ubah ukuran

function place() {
  if (!running) return;
  const s = list[i], el = s.sel && $(s.sel);
  if (!el || !shown(el)) {
    spot.style.display = "none"; ov.classList.add("dim");
    tip.style.top = "50%"; tip.style.bottom = "auto"; tip.style.transform = "translate(-50%,-50%)";
    return;
  }
  ov.classList.remove("dim");
  const r = el.getBoundingClientRect(), p = 8, vw = innerWidth, vh = innerHeight;
  const L = Math.max(2, r.left - p), T = Math.max(2, r.top - p), R = Math.min(vw - 2, r.right + p), B = Math.min(vh - 2, r.bottom + p);
  Object.assign(spot.style, { display: "block", top: T + "px", left: L + "px", width: Math.max(0, R - L) + "px", height: Math.max(0, B - T) + "px" });
  tip.style.transform = "translateX(-50%)";
  const side = tipSide(r, vh, tip.offsetHeight);
  tip.style.top = side === "top" ? "14px" : "auto"; tip.style.bottom = side === "top" ? "auto" : "14px";
}
function render() {
  const s = list[i], last = i === list.length - 1;
  tip.innerHTML = `<div class="ob-step">Langkah ${i + 1} dari ${list.length}</div><h3>${s.t}</h3><p>${s.d}</p>
    <div class="ob-dots">${list.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>
    <div class="ob-row"><button type="button" class="btn ghost small" data-a="skip">${last ? "Tutup" : "Lewati"}</button><span style="flex:1"></span>${i ? '<button type="button" class="btn ghost small" data-a="prev">Kembali</button>' : ""}<button type="button" class="btn small" data-a="next">${last ? "Selesai" : "Lanjut"}</button></div>`;
  const el = s.sel && $(s.sel);
  // gulir langsung (bukan halus) supaya posisi sorotan tidak meleset saat dihitung
  if (el && shown(el)) el.scrollIntoView({ block: "center", behavior: "auto" });
  place(); requestAnimationFrame(place); setTimeout(place, 120);
  tip.querySelector('[data-a="next"]').focus({ preventScroll: true });
}
function start(steps, k) {
  if (running) return;
  steps = steps || MAIN; key_ = k || "main";
  list = steps.filter(s => !s.sel || shown($(s.sel))); i = 0; running = true;
  ov = document.createElement("div"); ov.className = "ob-ov";
  spot = document.createElement("div"); spot.className = "ob-spot";
  tip = document.createElement("div"); tip.className = "ob-tip"; tip.setAttribute("role", "dialog"); tip.setAttribute("aria-live", "polite"); tip.setAttribute("aria-label", key_ === "settings" ? "Tutorial Pengaturan" : "Tutorial AbsenIn");
  tip.addEventListener("click", e => { const a = e.target.closest("button")?.dataset.a; if (a === "next") go(1); else if (a === "prev") go(-1); else if (a === "skip") close(true); });
  document.body.append(ov, spot, tip);
  addEventListener("resize", onMove); addEventListener("scroll", onMove, true); addEventListener("keydown", onKey);
  render();
}
async function seen(k) {
  const f = FLAGS[k];
  if (localStorage.getItem(f.ls())) return true;
  try {
    await auth.authStateReady();
    const snap = await getDoc(doc(db, "users", auth.currentUser.uid));
    if (snap.exists() && snap.data()[f.field] === true) { localStorage.setItem(f.ls(), "1"); return true; }
  } catch {}
  return false;
}

function addHelpButton() {
  if ($("#helpBtn") || $("#setBtn")) return;
  const box = $(".top-actions"); if (!box) return;
  const b = document.createElement("button");
  b.id = "helpBtn"; b.className = "icon-btn"; b.type = "button"; b.title = "Bantuan"; b.setAttribute("aria-label", "Bantuan: ulangi tutorial"); b.textContent = "?";
  b.addEventListener("click", () => start(MAIN, "main")); box.prepend(b);
}
const STAFF = [
  { t: "Selamat datang, pengurus", d: "Tur singkat ini menunjukkan menu utama untuk mengelola AbsenIn. Bisa diulang dari foto bulat lalu Bantuan." },
  { sel: "#sesi", t: "Buka sesi absen", d: "Buka sesi QR di sini. Tentukan lokasi dan radius, lalu buka layar QR untuk ditampilkan ke anggota." },
  { sel: "#verifikasi", t: "Verifikasi izin", d: "Setujui atau tolak izin dan koreksi absen. Yang disetujui langsung tercatat di riwayat anggota." },
  { sel: "#manual", t: "Absen manual", d: "Untuk anggota yang HP-nya mati atau GPS bermasalah. Tercatat dengan metode Manual." },
  { sel: "#anggota", t: "Kelola anggota", d: "Ubah nama, peran, dan jabatan, atau nonaktifkan akun. Riwayat absensinya tetap tersimpan." },
  { sel: "#kas", t: "Kas", d: "Catat pembayaran kas per anggota dan lihat ringkasannya bulan ini." },
  { sel: "#bnav", t: "Menu cepat", d: "Navigasi bawah untuk berpindah bagian. Tombol Cari di tengah untuk membuka menu lain: tugas, portofolio, kalender, dan lainnya." }
];

async function init() {
  addHelpButton();
  const s = session(); if (!s) return;
  if (s.role === "siswa") {
    if (await seen("main")) return;
    setTimeout(() => start(MAIN, "main"), 1200);
  } else if (s.role === "pengurus" || s.role === "sekretaris") {
    if (await seen("staff")) return;
    setTimeout(() => start(STAFF, "staff"), 1200);
  }
}
window.startOnboarding = () => start(MAIN, "main");
window.startSettingsTour = () => start(SETTINGS, "settings");
// Dipanggil saat Pengaturan dibuka: tampil otomatis sekali saja
window.maybeSettingsTour = async () => { if (running || await seen("settings")) return; start(SETTINGS, "settings"); };
init();
