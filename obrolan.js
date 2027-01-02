import { auth, db, API_BASE } from "./firebase.js";
import { STIKER_DATA } from "./stiker.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  collection, doc, getDoc, addDoc, deleteDoc, setDoc, query, orderBy, limit,
  onSnapshot, serverTimestamp, getDocs, where, updateDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = id => document.getElementById(id);
const BATAS = 500;
const MAKS_BYTE = 50 * 1024 * 1024;
const KUNCI_CACHE = "absenin_obrolan_cache";
const KUNCI_TEMA = "absenin_theme_obrolan";
let profil = null, uid = null, pesan = [], diblokir = new Set(), balasKe = null;
let profilPublik = {}, profilDetail = {};
let idTerakhir = null;

const SLASH = [
  { cat: "Absensi", items: [["record","catat kegiatan"],["absen","isi absen hari ini"],["rekap","rekap bulan ini"],["rekapminggu","rekap minggu ini"],["izin","ajukan izin"],["telat","lapor telat"]] },
  { cat: "Anggota", items: [["tambah","tambah pengurus"],["hapus","hapus anggota"],["list","daftar anggota"],["profil","lihat profil anggota"],["jabatan","atur jabatan"]] },
  { cat: "Jadwal & kegiatan", items: [["jadwal","lihat jadwal"],["jadwalbesok","jadwal besok"],["buatkegiatan","buat kegiatan baru"],["ingatkan","pasang pengingat"]] },
  { cat: "Umum", items: [["pengumuman","buat pengumuman"],["poll","buat voting"],["pin","sematkan pesan"],["cari","cari pesan"],["bersihin","bersihkan obrolan"],["help","semua perintah"]] }
];
const SLASH_AKTIF = new Set(["record", "help", "cari", "pin", "profil", "bersihin", "rekap", "rekapminggu", "list", "absen", "izin", "pengumuman", "telat", "jadwal", "jadwalbesok"]);
function semuaSlash() { return SLASH.flatMap(g => g.items.map(([nama, desk]) => ({ cat: g.cat, nama, desk }))); }
function updateSlash() {
  const teks = $("isi").value;
  const box = $("slashBox");
  if (!teks.startsWith("/") || /\s/.test(teks)) { box.hidden = true; return; }
  const q = teks.slice(1).toLowerCase();
  const hasil = semuaSlash().filter(x => !q || x.nama.startsWith(q));
  box.innerHTML = "";
  if (!hasil.length) { box.hidden = true; return; }
  let kategori = "";
  hasil.forEach(x => {
    if (!q && x.cat !== kategori) {
      kategori = x.cat;
      const h = document.createElement("div");
      h.className = "ob-slash-cat";
      h.textContent = x.cat;
      box.append(h);
    }
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ob-slash-item";
    b.innerHTML = "<b>/" + esc(x.nama) + "</b> <span>— " + esc(x.desk) + (SLASH_AKTIF.has(x.nama) ? "" : " (belum aktif)") + "</span>";
    b.onclick = () => {
      $("isi").value = "/" + x.nama + " ";
      $("isi").focus();
      box.hidden = true;
      updateTombolKirim();
    };
    box.append(b);
  });
  box.hidden = false;
}
$("isi").addEventListener("input", updateSlash);

function jalankanSlash(cmd, arg) {
  if (cmd === "help") { $("isi").value = "/"; $("isi").focus(); updateSlash(); return; }
  if (cmd === "cari") { cariPesan(arg); return; }
  if (cmd === "pin") {
    if (!isAdmin()) { toast("Hanya pengurus atau sekretaris"); return; }
    const p = pesan.filter(x => !diblokir.has(x.user_id)).pop();
    if (!p) { toast("Belum ada pesan"); return; }
    sematkan(p);
    return;
  }
  if (cmd === "profil") { bukaProfil(profil.user_id); return; }
  if (cmd === "bersihin") {
    try { localStorage.removeItem(KUNCI_CACHE); } catch (e) { /* abaikan */ }
    toast("Cache obrolan dibersihkan");
    return;
  }
  if (cmd === "rekap" || cmd === "rekapminggu" || cmd === "list") {
    if (!isAdmin()) { toast("Hanya pengurus atau sekretaris"); return; }
    location.href = "rekap.html";
    return;
  }
  if (cmd === "absen") { location.href = dashboardUrl(); return; }
  if (cmd === "izin") { ajukanIzin(arg); return; }
  if (cmd === "telat") { laporTelat(arg); return; }
  if (cmd === "jadwal") { tampilJadwal(false); return; }
  if (cmd === "jadwalbesok") { tampilJadwal(true); return; }
  if (cmd === "pengumuman") {
    if (!isAdmin()) { toast("Hanya pengurus atau sekretaris"); return; }
    location.href = dashboardUrl();
    return;
  }
}

function tanggalWib(tambahHari) {
  const d = new Date(Date.now() + 7 * 3600000);
  if (tambahHari) d.setUTCDate(d.getUTCDate() + tambahHari);
  return d.toISOString().slice(0, 10);
}

async function ajukanIzin(arg) {
  if (!arg) { toast("Tulis alasannya, misal: /izin sakit"); return; }
  try {
    await addDoc(collection(db, "leave_requests"), {
      user_id: profil.user_id,
      nama: profil.nama || profil.user_id,
      date: tanggalWib(0),
      reason: arg.slice(0, 60),
      detail: arg.slice(0, 500),
      status: "Menunggu",
      created_at: serverTimestamp()
    });
    toast("Izin diajukan. Menunggu verifikasi pengurus");
  } catch (e) { toast("Gagal mengajukan izin (" + (e.code || "error") + ")"); }
}

async function laporTelat(arg) {
  const tgl = tanggalWib(0);
  if (arg === "daftar") {
    if (!isAdmin()) { toast("Hanya pengurus atau sekretaris"); return; }
    try {
      const snap = await getDocs(query(collection(db, "laporan_telat"), where("date", "==", tgl), limit(50)));
      const nama = snap.docs.map(d => d.data().nama || "-");
      toast(nama.length ? "Telat hari ini (" + nama.length + "): " + nama.slice(0, 5).join(", ") : "Belum ada laporan telat hari ini");
    } catch (e) { toast("Gagal memuat (" + (e.code || "error") + ")"); }
    return;
  }
  if (!arg) { toast("Tulis alasannya, misal: /telat macet"); return; }
  try {
    await addDoc(collection(db, "laporan_telat"), {
      user_id: profil.user_id,
      nama: profil.nama || profil.user_id,
      date: tgl,
      alasan: arg.slice(0, 120),
      created_at: serverTimestamp()
    });
    toast("Laporan telat tercatat");
  } catch (e) { toast("Gagal melapor (" + (e.code || "error") + ")"); }
}

async function tampilJadwal(besok) {
  try {
    if (besok) {
      const t = tanggalWib(1);
      const ada = (await getDoc(doc(db, "activity_days", t))).exists();
      toast(ada ? "Besok (" + t + ") sudah tercatat sebagai hari kegiatan" : "Besok (" + t + ") belum tercatat sebagai hari kegiatan");
      return;
    }
    const snap = await getDocs(query(collection(db, "activity_days"), orderBy("date", "desc"), limit(7)));
    const tgl = tanggalWib(0);
    const daftar = snap.docs.map(d => d.data().date || d.id);
    if (!daftar.length) { toast("Belum ada hari kegiatan yang tercatat"); return; }
    const hariIni = daftar.includes(tgl) ? "Hari ini ada kegiatan. " : "Hari ini belum tercatat sebagai kegiatan";
    toast(hariIni + "Terakhir: " + daftar.join(", "));
  } catch (e) { toast("Gagal memuat jadwal (" + (e.code || "error") + ")"); }
}

function cariPesan(kata) {
  const q = String(kata || "").trim().toLowerCase();
  if (!q) { toast("Contoh: /cari absen"); return; }
  const hit = pesan.filter(p => !diblokir.has(p.user_id) && String(p.text || "").toLowerCase().includes(q)).pop();
  if (!hit) { toast("Tidak ada pesan dengan kata itu"); return; }
  const row = document.querySelector('#pesan [data-id="' + hit.id + '"]');
  if (row) {
    row.scrollIntoView({ block: "center", behavior: "smooth" });
    row.classList.add("ob-hit");
    setTimeout(() => row.classList.remove("ob-hit"), 1600);
  }
}
const EMOJI = ["👍", "❤️", "😂", "😮", "😢"];
let fileDipilih = null, previewUrl = "";

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function ms(v) {
  if (!v) return 0;
  if (typeof v === "number") return v;
  if (v.toMillis) return v.toMillis();
  return Date.parse(v) || 0;
}
function jam(v) {
  const t = ms(v);
  return t ? new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "";
}
function inisial(nama) {
  const k = String(nama || "?").trim().split(/\s+/);
  return ((k[0] || "?")[0] + (k[1] ? k[1][0] : "")).toUpperCase();
}
function ukuranTeks(b) {
  const n = Number(b || 0);
  if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + " MB";
  if (n >= 1024) return Math.round(n / 1024) + " KB";
  return n + " B";
}
function toast(teks) {
  const t = $("obToast");
  t.textContent = teks;
  t.classList.add("on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("on"), 1600);
}
function bisaHapus(p) {
  return profil && (p.user_id === profil.user_id || ["PENGURUS", "SEKRETARIS"].includes(profil.role));
}

function simpanCache() {
  try {
    const kecil = pesan.slice(-50).map(p => ({
      id: p.id, user_id: p.user_id, nama: p.nama, text: p.text,
      t: ms(p.created_at), balas_ke: p.balas_ke || null, balas_teks: p.balas_teks || "",
      adaFile: !!p.file
    }));
    localStorage.setItem(KUNCI_CACHE, JSON.stringify(kecil));
  } catch (e) { /* penyimpanan penuh: abaikan */ }
}
function muatCache() {
  try {
    const c = JSON.parse(localStorage.getItem(KUNCI_CACHE) || "[]");
    if (c.length) {
      pesan = c.map(p => ({ ...p, created_at: p.t }));
      $("jumlahOnline").textContent = c.length + " pesan";
      tampilPesan();
    }
  } catch (e) { /* cache rusak: abaikan */ }
}

// Isi lampiran di dalam bubble: foto, video, atau kartu berkas.
function bagianFile(f) {
  if (!f || !f.url) return "";
  const tipe = String(f.tipe || "");
  if (tipe.startsWith("image/")) return '<img class="ob-img" alt="Foto" loading="lazy" src="' + esc(f.url) + '">';
  if (tipe.startsWith("video/")) return '<video class="ob-vid" controls playsinline preload="metadata" src="' + esc(f.url) + '"></video>';
  const unduh = f.url + (f.url.includes("?") ? "&" : "?") + "download=" + encodeURIComponent(f.nama || "berkas");
  return '<a class="ob-doc" href="' + esc(unduh) + '" target="_blank" rel="noopener">📄 <span>' + esc(f.nama || "Berkas") + "</span><small>" + ukuranTeks(f.ukuran) + "</small></a>";
}

function reaksiHtml(p) {
  const r = p.reaksi || {};
  const chips = Object.keys(r).filter(e => (r[e] || []).length).map(e =>
    '<button type="button" class="ob-chip' + ((r[e] || []).includes(uid) ? " me" : "") + '" data-emo="' + e + '" data-id="' + esc(p.id) + '">' + e + " " + (r[e] || []).length + "</button>"
  ).join("");
  return chips ? '<div class="ob-reaksi">' + chips + "</div>" : "";
}
async function toggleReaksi(id, emo) {
  const p = pesan.find(x => x.id === id);
  if (!p) return;
  const r = JSON.parse(JSON.stringify(p.reaksi || {}));
  const daftar = r[emo] || [];
  r[emo] = daftar.includes(uid) ? daftar.filter(x => x !== uid) : [...daftar, uid];
  if (!r[emo].length) delete r[emo];
  try { await updateDoc(doc(db, "obrolan", id), { reaksi: r }); }
  catch (e) { toast("Reaksi gagal (" + (e.code || "error") + ")"); }
}
const EMOJI_CEPAT = ["❤️", "😂", "😮", "😢", "😡", "👍","🗿"];
// Daftar emoji per kategori: [emoji, kata kunci untuk pencarian]
const EMOJI_DATA = [
  ["Smiley & orang", "😀", [
    ["😀","senyum wajah bahagia"], ["😃","senyum besar"], ["😄","senyum tertawa"], ["😁","senyum gigi lebar"], ["😆","tertawa lepas"],
    ["😅","keringat tertawa"], ["😂","ketawa nangis"], ["🤣","ngakak guling"], ["🥲","terharu senyum"], ["☺️","senyum"],
    ["😊","senyum malu"], ["😇","malaikat suci"], ["🙂","senyum tipis"], ["🙃","terbalik"], ["😉","kedip"],
    ["😌","lega tenang"], ["😍","jatuh cinta mata hati"], ["🥰","cinta sayang"], ["😘","cium kiss"], ["😗","cium"],
    ["😋","lezat yummy"], ["😛","julur lidah"], ["😜","kedip lidah"], ["🤪","gila lucu"], ["🤨","curiga"],
    ["🧐","penasaran"], ["🤓","pintar kacamata"], ["😎","keren kacamata hitam"], ["🤩","kagum bintang"], ["🥳","pesta ulang tahun"],
    ["😏","menyeringai"], ["😒","kesal"], ["😞","kecewa"], ["😔","sedih"], ["😟","khawatir"],
    ["😕","bingung"], ["🙁","cemberut"], ["😣","menderita"], ["😖","frustrasi"], ["😫","capek"],
    ["😩","lelah"], ["🥺","memohon"], ["😢","nangis"], ["😭","nangis kencang"], ["😤","marah napas"],
    ["😠","marah"], ["😡","marah besar"], ["🤬","sumpah serapah"], ["🤯","kepala meledak"], ["😳","malu kaget"],
    ["😱","kaget takut"], ["😨","takut"], ["😰","cemas keringat"], ["😥","sedih lega"], ["😓","keringat"],
    ["🤗","pelukan"], ["🤔","mikir"], ["🤭","tutup mulut"], ["🤫","diam ssst"], ["🥱","menguap"],
    ["😴","tidur"], ["🤤","ngiler"], ["😪","ngantuk"], ["😵","pusing"], ["🤐","mulut dikunci"],
    ["🥴","mabuk"], ["🤢","mual"], ["🤮","muntah"], ["🤧","bersin"], ["😷","masker sakit"],
    ["🤒","demam"], ["🤕","luka kepala"], ["🤑","uang"], ["🤠","koboi"], ["😈","iblis"],
    ["👻","hantu"], ["💀","tengkorak"], ["👽","alien"], ["🤖","robot"], ["😺","kucing senyum"],
    ["😹","kucing ketawa"], ["😻","kucing cinta"], ["😸","kucing senang"], ["🙈","monyet tutup mata"], ["🙉","monyet tutup telinga"],
    ["🙊","monyet tutup mulut"], ["😐","datar"], ["😑","datar tanpa ekspresi"], ["🙄","putar mata"], ["😬","meringis"],
    ["😶","diam tanpa mulut"], ["😯","terkejut"], ["😲","tercengang"], ["😦","tidak senang"], ["😧","kaget"],
    ["😮","oh terkejut"], ["👋","halo dadah"], ["👍","jempol setuju bagus like"], ["👎","jempol turun tidak setuju"], ["👌","oke"],
    ["✌️","peace dua jari"], ["🤞","semoga"], ["🤟","love"], ["🤘","rock"], ["🤙","telepon"],
    ["👈","kiri"], ["👉","kanan"], ["👆","atas"], ["👇","bawah"], ["☝️","satu telunjuk"],
    ["👏","tepuk tangan"], ["🙌","hore"], ["👐","buka tangan"], ["🤲","menengadah"], ["🤝","jabat tangan deal"],
    ["🙏","doa mohon"], ["✍️","menulis"], ["💪","kuat otot"], ["✋","stop tangan"], ["👊","tinju"],
    ["✊","kepal"], ["🫡","hormat"], ["🫶","love tangan"], ["🫠","meleleh"], ["🥹","terharu nangis"],
    ["🫣","ngintip"], ["🫢","kaget tutup mulut"], ["🫥","datar hantu"], ["🫨","gemeter"], ["🙂‍↕️","angguk"],
    ["🙂‍↔️","geleng"], ["🫩","mata panda"], ["🫤","muka datar miring"], ["🫰","jari hati korea"],["🗿","batu"],["🦾","tangan robot"],
    ["🦿","kaki robot"], ["🦻","telinga alat"], ["🧏","tuli"], ["🧑‍🦰","rambut merah"], ["🧑‍🦱","rambut keriting"],
    ["🧑‍🦳","rambut putih"], ["🧑‍🦲","botak"], ["👶","bayi"], ["🧒","anak"], ["👦","anak cowok"],
    ["👧","anak cewek"], ["🧑","orang"], ["👱","pirang"], ["👨","cowok"], ["👩","cewek"],
    ["🧔","jenggot"], ["👵","nenek"], ["👴","kakek"], ["👲","pria topi"], ["👳","turban"],
    ["🧕","hijab"], ["👮","polisi"], ["👷","tukang"], ["💂","penjaga"], ["🕵️","detektif"],
    ["👩‍⚕️","dokter"], ["👨‍🎓","wisuda"], ["👩‍🏫","guru"], ["👨‍💻","programmer"], ["👩‍🎤","penyanyi"],
    ["🧑‍🚀","astronot"], ["🦸","superhero"], ["🦹","penjahat"], ["🧙","penyihir"], ["🧚","peri"],
    ["🧛","vampir"], ["🧜","duyung"], ["🧝","elf"], ["🧞","jin"], ["🧟","zombie"],
    ["💆","pijat"], ["💇","potong rambut"], ["🚶","jalan"], ["💃","dansa"], ["🕺","dansa cowok"],
    ["🧎","berlutut"], ["🧍","berdiri"], ["🏇","pacuan kuda"], ["🏄","surfing"], ["🚣","dayung"],
    ["🚵","sepeda gunung"], ["🤹","juggling"], ["👿","setan marah"], ["☠️","tengkorak silang"], ["😼","kucing sinis"],
    ["😽","kucing cium"], ["🙀","kucing kaget"], ["😿","kucing nangis"], ["😾","kucing marah"], ["🤚","tangan tegak"],
    ["🖐️","tangan lima"], ["🖖","vulcan"], ["🤌","jari ciut"], ["🤏","jari kecil"], ["🖕","jari tengah"],
    ["🤛","tinju kiri"], ["🤜","tinju kanan"], ["🤳","selfie"], ["🦵","kaki"], ["🦶","telapak kaki"],
    ["👂","telinga"], ["👃","hidung"], ["🧠","otak"], ["🫀","jantung"], ["🫁","paru"],
    ["🦷","gigi"], ["🦴","tulang"], ["👀","mata"], ["👁️","mata"], ["👅","lidah"],
    ["👄","mulut"], ["🫦","gigit bibir"], ["🧔‍♂️","cowok jenggot"], ["🧔‍♀️","cewek jenggot"], ["👨‍🦰","cowok rambut merah"],
    ["👩‍🦰","cewek rambut merah"], ["👨‍🦱","cowok keriting"], ["👩‍🦱","cewek keriting"], ["👨‍🦳","cowok rambut putih"], ["👩‍🦳","cewek rambut putih"],
    ["👨‍🦲","cowok botak"], ["👩‍🦲","cewek botak"], ["👱‍♂️","cowok pirang"], ["👱‍♀️","cewek pirang"], ["🙍","cemberut"],
    ["🙎","manyun"], ["🙅","tidak"], ["🙆","ok"], ["💁","pramugari"], ["🙋","angkat tangan"],
    ["🙇","membungkuk"], ["🤦","tepok jidat"], ["🤷","tidak tahu"], ["👨‍⚕️","dokter cowok"], ["👩‍🎓","wisuda cewek"],
    ["👨‍🏫","guru cowok"], ["👨‍⚖️","hakim cowok"], ["👩‍⚖️","hakim cewek"], ["👨‍🌾","petani cowok"], ["👩‍🌾","petani cewek"],
    ["👨‍🍳","koki cowok"], ["👩‍🍳","koki cewek"], ["👨‍🔧","montir cowok"], ["👩‍🔧","montir cewek"], ["👨‍🏭","pabrik cowok"],
    ["👩‍🏭","pabrik cewek"], ["👨‍💼","kantor cowok"], ["👩‍💼","kantor cewek"], ["👨‍🔬","ilmuwan cowok"], ["👩‍🔬","ilmuwan cewek"],
    ["👩‍💻","programmer cewek"], ["👨‍🎤","penyanyi cowok"], ["👨‍🎨","pelukis cowok"], ["👩‍🎨","pelukis cewek"], ["👨‍✈️","pilot cowok"],
    ["👩‍✈️","pilot cewek"], ["👨‍🚀","astronot cowok"], ["👩‍🚀","astronot cewek"], ["👨‍🚒","pemadam cowok"], ["👩‍🚒","pemadam cewek"],
    ["👮‍♂️","polisi cowok"], ["👮‍♀️","polisi cewek"], ["🕵️‍♂️","detektif cowok"], ["🕵️‍♀️","detektif cewek"], ["💂‍♂️","penjaga cowok"],
    ["💂‍♀️","penjaga cewek"], ["👷‍♂️","tukang cowok"], ["👷‍♀️","tukang cewek"], ["🤴","pangeran"], ["👸","putri"],
    ["👳‍♂️","turban cowok"], ["👳‍♀️","turban cewek"], ["🤵","jas"], ["🤵‍♂️","pengantin cowok"], ["🤵‍♀️","pengantin cewek"],
    ["👰","pengantin"], ["👰‍♂️","pengantin cowok"], ["👰‍♀️","pengantin cewek"], ["🤰","hamil"], ["🫄","hamil"],
    ["🤱","menyusui"], ["👼","bayi malaikat"], ["🎅","santa"], ["🤶","istri santa"], ["🧑‍🎄","santa"],
    ["🦸‍♂️","superhero cowok"], ["🦸‍♀️","superhero cewek"], ["🦹‍♂️","penjahat cowok"], ["🦹‍♀️","penjahat cewek"], ["🧙‍♂️","penyihir cowok"],
    ["🧙‍♀️","penyihir cewek"], ["🧚‍♂️","peri cowok"], ["🧚‍♀️","peri cewek"], ["🧛‍♂️","vampir cowok"], ["🧛‍♀️","vampir cewek"],
    ["🧜‍♂️","duyung cowok"], ["🧜‍♀️","duyung cewek"], ["🧝‍♂️","elf cowok"], ["🧝‍♀️","elf cewek"], ["🧞‍♂️","jin cowok"],
    ["🧞‍♀️","jin cewek"], ["🧟‍♂️","zombie cowok"], ["🧟‍♀️","zombie cewek"], ["💆‍♂️","pijat cowok"], ["💆‍♀️","pijat cewek"],
    ["💇‍♂️","potong cowok"], ["💇‍♀️","potong cewek"], ["🚶‍♂️","jalan cowok"], ["🚶‍♀️","jalan cewek"], ["🧎‍♂️","berlutut cowok"],
    ["🧎‍♀️","berlutut cewek"], ["🏃‍♂️","lari cowok"], ["🏃‍♀️","lari cewek"], ["🕴️","jas melayang"], ["👯‍♂️","dansa kembar cowok"],
    ["👯‍♀️","dansa kembar cewek"], ["🧖‍♂️","sauna cowok"], ["🧖‍♀️","sauna cewek"], ["🧗‍♂️","panjat cowok"], ["🧗‍♀️","panjat cewek"],
    ["🏌️","golf"], ["🏄‍♂️","surfing cowok"], ["🏄‍♀️","surfing cewek"], ["🚣‍♂️","dayung cowok"], ["🚣‍♀️","dayung cewek"],
    ["🚵‍♂️","sepeda gunung cowok"], ["🚵‍♀️","sepeda gunung cewek"], ["🤸‍♂️","senam cowok"], ["🤸‍♀️","senam cewek"], ["🤼‍♂️","gulat cowok"],
    ["🤼‍♀️","gulat cewek"], ["🤽‍♂️","polo air cowok"], ["🤽‍♀️","polo air cewek"], ["🤾‍♂️","handball cowok"], ["🤾‍♀️","handball cewek"],
    ["🤹‍♂️","juggling cowok"], ["🤹‍♀️","juggling cewek"], ["🧘‍♂️","yoga cowok"], ["🧘‍♀️","yoga cewek"]
  ]],
  ["Hewan & alam", "🐶", [
    ["🐵","monyet"], ["🐶","anjing"], ["🐱","kucing"], ["🐭","tikus"], ["🐹","hamster"],
    ["🐰","kelinci"], ["🦊","rubah"], ["🐻","beruang"], ["🐼","panda"], ["🐨","koala"],
    ["🐯","harimau"], ["🦁","singa"], ["🐮","sapi"], ["🐷","babi"], ["🐸","katak"],
    ["🐒","monyet"], ["🦄","unicorn"], ["🐝","lebah"], ["🦋","kupu-kupu"], ["🐌","siput"],
    ["🐞","kepik"], ["🐢","kura-kura"], ["🐍","ular"], ["🐙","gurita"], ["🐬","lumba-lumba"],
    ["🐳","paus"], ["🦖","dinosaurus"], ["🐔","ayam"], ["🐧","pinguin"], ["🦉","burung hantu"],
    ["🐴","kuda"], ["🐘","gajah"], ["🦒","jerapah"], ["🐊","buaya"], ["🦈","hiu"],
    ["🌸","bunga sakura"], ["🌹","mawar"], ["🌻","bunga matahari"], ["🌲","pohon cemara"], ["🌳","pohon"],
    ["🍀","daun keberuntungan"], ["🌵","kaktus"], ["🐺","serigala"], ["🦝","rakun"], ["🦥","kungkang"],
    ["🦦","berang"], ["🦨","sigung"], ["🦘","kanguru"], ["🦡","musang"], ["🦢","angsa"],
    ["🦩","flamingo"], ["🦚","merak"], ["🦜","beo"], ["🦅","elang"], ["🦆","bebek"],
    ["🦇","kelelawar"], ["🐛","ulat"], ["🐜","semut"], ["🪲","kumbang"], ["🪳","kecoa"],
    ["🕷️","laba"], ["🦂","kalajengking"], ["🐚","kerang"], ["🌷","tulip"], ["🌼","bunga"],
    ["🌺","kembang sepatu"], ["🪷","teratai"], ["🥀","layu"], ["🌾","padi"], ["🌿","daun"],
    ["🍁","daun maple"], ["🍂","daun gugur"], ["🍃","daun angin"], ["🌴","palem"], ["🍄","jamur"],
    ["🦍","gorila"], ["🦧","orangutan"], ["🐕","anjing"], ["🦮","anjing pemandu"], ["🐩","pudel"],
    ["🐈","kucing"], ["🐅","harimau"], ["🐆","macan tutul"], ["🐎","kuda balap"], ["🦓","zebra"],
    ["🦌","rusa"], ["🦬","bison"], ["🐂","banteng"], ["🐃","kerbau"], ["🐄","sapi"],
    ["🐖","babi"], ["🐗","babi hutan"], ["🐽","hidung babi"], ["🐏","domba jantan"], ["🐑","domba"],
    ["🐐","kambing"], ["🐪","unta"], ["🐫","unta"], ["🦙","llama"], ["🦣","mammoth"],
    ["🦏","badak"], ["🦛","kuda nil"], ["🐁","tikus"], ["🐀","tikus"], ["🐇","kelinci"],
    ["🐿️","tupai"], ["🦫","berang"], ["🦔","landak"], ["🦃","kalkun"], ["🐓","ayam jago"],
    ["🐣","anak ayam"], ["🐤","anak ayam"], ["🐥","anak ayam"], ["🐦","burung"], ["🕊️","merpati"],
    ["🦤","dodo"], ["🪶","bulu"], ["🦎","cicak"], ["🐲","naga"], ["🐉","naga"],
    ["🦕","dinosaurus"], ["🐋","paus"], ["🦭","anjing laut"], ["🐟","ikan"], ["🐠","ikan tropis"],
    ["🐡","ikan buntal"], ["🪸","karang"], ["🦗","jangkrik"], ["🕸️","jaring laba"], ["🦟","nyamuk"],
    ["🪱","cacing"], ["🦠","virus"], ["💐","buket bunga"], ["💮","bunga putih"], ["🏵️","bunga"],
    ["🪻","lavender"], ["🌱","tunas"], ["🪴","tanaman pot"], ["☘️","semanggi"], ["🪹","sarang"],
    ["🪺","sarang telur"]
  ]],
  ["Makanan & minuman", "🍔", [
    ["🍎","apel"], ["🍊","jeruk"], ["🍋","lemon"], ["🍌","pisang"], ["🍉","semangka"],
    ["🍇","anggur"], ["🍓","stroberi"], ["🍑","persik"], ["🍍","nanas"], ["🥭","mangga"],
    ["🍅","tomat"], ["🥑","alpukat"], ["🍆","terong"], ["🌽","jagung"], ["🥕","wortel"],
    ["🍕","pizza"], ["🍔","burger"], ["🍟","kentang goreng"], ["🌭","hot dog"], ["🍿","popcorn"],
    ["🍩","donat"], ["🍪","kue kuki"], ["🎂","kue ulang tahun"], ["🍰","kue"], ["🍫","cokelat"],
    ["🍬","permen"], ["🍭","lolipop"], ["☕","kopi"], ["🍵","teh"], ["🍺","bir"],
    ["🥤","minuman"], ["🍜","mie"], ["🍣","sushi"], ["🍱","bento"], ["🍚","nasi"],
    ["🥚","telur"], ["🍗","ayam goreng"], ["🥟","pangsit"], ["🍞","roti"], ["🧃","jus kotak"],
    ["🍒","ceri"], ["🍐","pir"], ["🥦","brokoli"], ["🥒","timun"], ["🥔","kentang"],
    ["🥜","kacang"], ["🌶️","cabe"], ["🧄","bawang putih"], ["🧅","bawang"], ["🥐","croissant"],
    ["🥖","baguette"], ["🥨","pretzel"], ["🧀","keju"], ["🍳","telur goreng"], ["🥓","bacon"],
    ["🥞","pancake"], ["🧇","wafel"], ["🧋","boba"], ["🧉","mate"], ["🍷","wine"],
    ["🥂","tos"], ["🥃","whisky"], ["🍸","koktail"], ["🍹","jus tropis"], ["🍾","sampanye"],
    ["🍶","sake"], ["🥛","susu"], ["🍦","es krim"], ["🍧","es serut"], ["🍨","es krim mangkok"],
    ["🍮","puding"], ["🍯","madu"], ["🧂","garam"], ["🍛","kari"], ["🍲","sup"],
    ["🍝","spageti"], ["🌮","taco"], ["🌯","burrito"], ["🥙","kebab"], ["🍤","udang goreng"],
    ["🍡","dango"], ["🍈","melon"], ["🍏","apel hijau"], ["🫐","blueberry"], ["🥝","kiwi"],
    ["🫒","zaitun"], ["🥥","kelapa"], ["🫑","paprika"], ["🥬","selada"], ["🫘","kacang"],
    ["🌰","kacang"], ["🫚","jahe"], ["🫛","kacang polong"], ["🫓","roti pipih"], ["🥯","bagel"],
    ["🍖","daging"], ["🥩","steak"], ["🥪","sandwich"], ["🫔","tamale"], ["🧆","falafel"],
    ["🥘","wajan"], ["🫕","fondue"], ["🥣","mangkok sup"], ["🥗","salad"], ["🧈","mentega"],
    ["🥫","kaleng"], ["🍘","kerupuk"], ["🍙","onigiri"], ["🍠","ubi"], ["🍢","sate"],
    ["🍥","nori"], ["🥮","kue bulan"], ["🥠","kue keberuntungan"], ["🥡","kotak takeout"], ["🦀","kepiting"],
    ["🦞","lobster"], ["🦐","udang"], ["🦑","cumi"], ["🦪","tiram"], ["🧁","cupcake"],
    ["🥧","pie"], ["🍼","botol susu"], ["🫖","teko"], ["🍻","tos bir"], ["🫗","tuang air"],
    ["🧊","es batu"], ["🥢","sumpit"], ["🍽️","piring sendok"], ["🍴","sendok garpu"], ["🥄","sendok"],
    ["🔪","pisau"], ["🫙","toples"], ["🏺","guci"]
  ]],
  ["Aktivitas", "⚽", [
    ["⚽","bola sepak"], ["🏀","basket"], ["🏈","football"], ["🎾","tenis"], ["🏐","voli"],
    ["🏓","pingpong"], ["🏸","bulutangkis"], ["🥊","tinju"], ["🎮","game"], ["🎯","target panah"],
    ["🎲","dadu"], ["🎧","headset musik"], ["🎵","musik"], ["🎶","musik"], ["🎤","mikrofon nyanyi"],
    ["🎸","gitar"], ["🎹","piano"], ["🎨","seni lukis"], ["🎬","film"], ["📚","buku"],
    ["🏆","piala juara"], ["🥇","emas juara satu"], ["🥈","perak juara dua"], ["🥉","perunggu juara tiga"], ["🎉","pesta"],
    ["🎊","konfeti"], ["🎈","balon"], ["🧩","puzzle"], ["🚴","sepeda balap"], ["🏋️","angkat beban gym"],
    ["🤸","senam"], ["🏃","lari"], ["🧘","yoga meditasi"], ["🎳","bowling"], ["♟️","catur"],
    ["🎭","teater"], ["⚾","bisbol"], ["🥎","softball"], ["🏉","rugby"], ["🥏","frisbee"],
    ["🎱","biliar"], ["🏒","hoki"], ["🥅","gawang"], ["🏑","hoki lapangan"], ["🏏","kriket"],
    ["⛳","golf"], ["🏹","panah"], ["🎣","mancing"], ["🤿","selam"], ["🥋","karate"],
    ["🛼","sepatu roda"], ["🛹","skateboard"], ["🎿","ski"], ["⛸️","ice skate"], ["🪂","parasut"],
    ["🤺","anggar"], ["🤾","handball"], ["🤽","polo air"], ["🕹️","joystick"], ["🎼","not balok"],
    ["🥁","drum"], ["🎷","saksofon"], ["🎺","trompet"], ["🎻","biola"], ["🪕","banjo"],
    ["🎰","slot"], ["🧸","boneka"], ["🎀","pita"], ["🪅","pinata"], ["🪩","disco"],
    ["🎃","labu halloween"], ["🎄","pohon natal"], ["🎆","kembang api"], ["🎇","kembang api"], ["🧨","petasan"],
    ["✨","kilau"], ["🎋","tanabata"], ["🎍","pinu natal"], ["🎎","boneka jepang"], ["🎏","bendera ikan"],
    ["🎐","lonceng angin"], ["🎑","bulan"], ["🧧","angpao"], ["🎗️","pita peduli"], ["🎟️","tiket"],
    ["🎫","tiket"], ["🎖️","medali"], ["🏅","medali"], ["🪀","yoyo"], ["🪃","bumerang"],
    ["🪁","layangan"], ["🛷","kereta salju"], ["🥌","curling"], ["⛷️","ski"], ["🏂","snowboard"],
    ["🤼","gulat"], ["⛹️","basket"], ["🛀","mandi"], ["🛌","tidur"], ["🪗","akordeon"],
    ["🪘","drum panjang"], ["🪈","seruling"], ["🪆","boneka rusia"]
  ]],
  ["Perjalanan & tempat", "🚗", [
    ["🚗","mobil"], ["🚕","taksi"], ["🚌","bus"], ["🚓","polisi"], ["🚑","ambulans"],
    ["🚒","damkar"], ["🚲","sepeda"], ["🛵","motor"], ["🚆","kereta"], ["✈️","pesawat"],
    ["🚀","roket"], ["🛸","ufo"], ["⛵","kapal layar"], ["🚢","kapal"], ["🏠","rumah"],
    ["🏫","sekolah"], ["🏥","rumah sakit"], ["🏪","toko"], ["🏢","gedung"], ["🌋","gunung api"],
    ["🏝️","pulau"], ["🏖️","pantai"], ["⛰️","gunung"], ["🗺️","peta"], ["🌍","bumi"],
    ["🌙","bulan sabit"], ["⭐","bintang"], ["🌈","pelangi"], ["☀️","matahari"], ["☁️","awan"],
    ["🌧️","hujan"], ["⚡","petir"], ["❄️","salju"], ["🌊","ombak laut"], ["🏕️","kemah"],
    ["🗼","menara"], ["🕌","masjid"], ["🏞️","pemandangan"], ["🚙","jeep"], ["🚎","trolley"],
    ["🏎️","balap"], ["🚐","van"], ["🛻","pickup"], ["🚚","truk"], ["🚛","truk besar"],
    ["🚜","traktor"], ["🏍️","motor"], ["🛴","skuter"], ["🚏","halte"], ["🛤️","rel"],
    ["🚂","kereta"], ["🚇","mrt"], ["🛫","takeoff"], ["🛬","landing"], ["🚁","helikopter"],
    ["🚤","speedboat"], ["🛳️","kapal pesiar"], ["⛴️","feri"], ["🏬","mall"], ["🏛️","museum"],
    ["⛪","gereja"], ["🛕","kuil"], ["🏯","kastil jepang"], ["🏰","kastil"], ["🗽","patung liberty"],
    ["🌉","jembatan"], ["🎡","bianglala"], ["🎢","roller coaster"], ["🌎","bumi amerika"], ["🌏","bumi asia"],
    ["⛈️","badai"], ["🌩️","petir"], ["🌦️","hujan matahari"], ["🌨️","salju"], ["💧","tetes air"],
    ["🔥","api"], ["💥","ledakan"], ["🖥️","komputer"], ["⌛","jam pasir"], ["⏰","alarm"],
    ["📹","video"], ["📺","tv"], ["📻","radio"], ["🎙️","mic studio"], ["🔦","senter"],
    ["🕯️","lilin"], ["🔓","buka gembok"], ["🔨","palu"], ["🪓","kapak"], ["⛏️","beliung"],
    ["🔧","kunci pas"], ["🪛","obeng"], ["✂️","gunting"], ["📐","penggaris"], ["📏","penggaris"],
    ["🖊️","pulpen"], ["🖍️","krayon"], ["📝","catatan"], ["📖","buku buka"], ["📕","buku merah"],
    ["📗","buku hijau"], ["📘","buku biru"], ["👓","kacamata"], ["🕶️","kacamata hitam"], ["👔","dasi"],
    ["👕","kaos"], ["👖","celana"], ["👗","dress"], ["👘","kimono"], ["👙","bikini"],
    ["👚","baju cewek"], ["👛","dompet"], ["👜","tas tangan"], ["👝","tas kecil"], ["🎩","topi sulap"],
    ["🧢","topi"], ["💍","cincin"], ["💄","lipstik"], ["💅","kuku"], ["🧴","lotion"],
    ["🧻","tisu"], ["🪥","sikat gigi"], ["🧼","sabun"], ["🪒","cukur"], ["🧹","sapu"],
    ["🧺","keranjang"], ["🪣","ember"], ["💳","kartu"], ["🔮","bola kristal"], ["🪄","tongkat sihir"],
    ["🚈","kereta"], ["🚉","stasiun"], ["🚊","trem"], ["🚝","monorel"], ["🚞","kereta gunung"],
    ["🚋","trem"], ["🚃","kereta"], ["🚟","kereta gantung"], ["🚠","gondola"], ["🚡","gondola"],
    ["🛰️","satelit"], ["🛶","kano"], ["🛥️","kapal motor"], ["⚓","jangkar"], ["🛟","pelampung"],
    ["⛽","bensin"], ["🚨","sirine"], ["🚥","lampu lalu lintas"], ["🚦","lampu lalu lintas"], ["🛑","stop"],
    ["🚧","konstruksi"], ["⚠️","peringatan"], ["🚸","penyeberangan"], ["⛔","dilarang masuk"], ["🚫","larang"],
    ["🚳","dilarang sepeda"], ["🚭","dilarang merokok"], ["🚯","dilarang buang sampah"], ["🚰","air minum"], ["♿","kursi roda"],
    ["🚹","toilet cowok"], ["🚺","toilet cewek"], ["🚻","toilet"], ["🚼","bayi"], ["🚾","wc"],
    ["🛂","paspor"], ["🛃","bea cukai"], ["🛄","bagasi"], ["🛅","loker"], ["🏧","atm"],
    ["🚮","tempat sampah"], ["🎠","korsel"], ["🎪","sirkus"], ["🗿","patung moai"], ["🏟️","stadion"],
    ["🏜️","gurun"], ["🏔️","gunung salju"], ["🗻","gunung fuji"], ["⛺","tenda"], ["🏡","rumah taman"],
    ["🏘️","rumah"], ["🏚️","rumah jelek"], ["🏗️","konstruksi"], ["🏭","pabrik"], ["🏣","kantor pos"],
    ["🏤","kantor pos"], ["🏦","bank"], ["🏨","hotel"], ["🏩","hotel cinta"], ["💒","kapel nikah"],
    ["🕍","sinagog"], ["⛩️","kuil jepang"], ["🕋","kaabah"], ["⛲","air mancur"], ["🌁","kabut"],
    ["🌃","kota malam"], ["🏙️","kota"], ["🌄","matahari terbit gunung"], ["🌅","matahari terbit laut"], ["🌆","kota senja"],
    ["🌇","matahari terbenam"], ["♨️","onsen"], ["💈","barber"], ["🌐","globe"], ["🗾","peta jepang"],
    ["🧭","kompas"], ["🌚","bulan wajah"], ["🌛","bulan senyum"], ["🌜","bulan senyum"], ["🌝","bulan wajah"],
    ["🌞","matahari wajah"], ["🌟","bintang kilau"], ["🌠","bintang jatuh"], ["🌌","galaksi"], ["⛅","awan matahari"],
    ["🌤️","cerah berawan"], ["🌥️","berawan"], ["🌪️","tornado"], ["🌫️","kabut"], ["🌬️","angin"],
    ["🌀","puting beliung"], ["🌂","payung tertutup"], ["☂️","payung"], ["☔","payung hujan"], ["☃️","manusia salju"],
    ["⛄","manusia salju"], ["☄️","komet"]
  ]],
  ["Objek", "💡", [
    ["💻","laptop"], ["📱","hp ponsel"], ["⌚","jam tangan"], ["📷","kamera foto"], ["💡","lampu ide"],
    ["🔑","kunci"], ["🔒","gembok kunci"], ["🔔","lonceng"], ["📌","pin"], ["📎","klip"],
    ["✏️","pensil"], ["📅","kalender"], ["📢","pengeras suara"], ["📣","megafon"], ["💬","chat"],
    ["💰","uang"], ["💎","berlian"], ["👑","mahkota"], ["💊","obat"], ["🧲","magnet"],
    ["🔋","baterai"], ["🔌","colokan"], ["🛒","keranjang belanja"], ["🎒","tas sekolah"], ["🧮","sempoa hitung"],
    ["🧪","tabung reaksi"], ["🎁","kado"], ["🧾","struk"], ["📦","paket kotak"], ["📲","hp panah"],
    ["⌨️","keyboard"], ["🖨️","printer"], ["🖱️","mouse"], ["🖲️","trackball"], ["🗜️","kompres"],
    ["💽","disk"], ["💾","floppy"], ["💿","cd"], ["📀","dvd"], ["📼","kaset"],
    ["📸","kamera flash"], ["🎥","kamera film"], ["📽️","proyektor"], ["🎞️","film"], ["📞","telepon"],
    ["☎️","telepon"], ["📟","pager"], ["📠","fax"], ["🎚️","slider"], ["🎛️","knob"],
    ["⏱️","stopwatch"], ["⏲️","timer"], ["🕰️","jam mantel"], ["⏳","jam pasir"], ["📡","satelit"],
    ["🪫","baterai lemah"], ["🪔","lampu diya"], ["🧯","pemadam api"], ["🛢️","drum minyak"], ["💸","uang terbang"],
    ["💵","dolar"], ["💴","yen"], ["💶","euro"], ["💷","pound"], ["🪙","koin"],
    ["⚖️","timbangan"], ["🪜","tangga"], ["🧰","kotak alat"], ["⚒️","palu kapak"], ["🛠️","alat"],
    ["🪚","gergaji"], ["🔩","baut"], ["⚙️","gigi"], ["🪤","perangkap tikus"], ["🧱","bata"],
    ["⛓️","rantai"], ["🔫","pistol air"], ["💣","bom"], ["🛡️","perisai"], ["🩹","plester"],
    ["🩼","kruk"], ["🩺","stetoskop"], ["🩻","rontgen"], ["💉","suntik"], ["🩸","darah"],
    ["🧬","dna"], ["🧫","petri"], ["🌡️","termometer"], ["🪠","plunger"], ["🫧","gelembung"],
    ["🧽","spons"], ["🚬","rokok"], ["⚰️","peti mati"], ["🪦","nisan"], ["⚱️","guci abu"],
    ["🪧","papan"], ["🪪","kartu id"], ["🔭","teleskop"], ["🔬","mikroskop"], ["🕳️","lubang"],
    ["🪟","jendela"], ["🛏️","kasur"], ["🛋️","sofa"], ["🪑","kursi"], ["🚪","pintu"],
    ["🪞","cermin"], ["🛁","bak mandi"], ["🚿","shower"], ["🧷","peniti"], ["📫","kotak surat"],
    ["📪","kotak surat"], ["📬","kotak surat"], ["📭","kotak surat"], ["📮","kotak pos"], ["🗳️","kotak suara"],
    ["✒️","pena"], ["🖋️","pena"], ["💼","tas kerja"], ["📁","folder"], ["📂","folder buka"],
    ["🗂️","pembatas"], ["📆","kalender"], ["🗒️","catatan"], ["🗓️","kalender spiral"], ["📇","kartu nama"],
    ["📈","grafik naik"], ["📉","grafik turun"], ["📊","grafik batang"], ["📋","papan klip"], ["📍","pin bulat"],
    ["🖇️","klip ganda"], ["🗃️","kotak file"], ["🗄️","lemari file"], ["🗑️","tempat sampah"], ["🔏","gembok pena"],
    ["🔐","gembok kunci"], ["🗝️","kunci kuno"], ["🗡️","pedang"], ["⚔️","pedang silang"], ["🧳","koper"],
    ["🥽","kacamata renang"], ["🥼","jas lab"], ["🦺","rompi"], ["🧣","syal"], ["🧤","sarung tangan"],
    ["🧥","jaket"], ["🧦","kaos kaki"], ["🥻","sari"], ["🩱","baju renang"], ["🩲","celana dalam"],
    ["🩳","celana pendek"], ["🛍️","tas belanja"], ["👞","sepatu"], ["👟","sepatu sport"], ["🥾","sepatu boot"],
    ["🥿","sepatu datar"], ["👠","sepatu hak"], ["👡","sandal"], ["🩴","sandal jepit"], ["👢","boot"],
    ["👒","topi cewek"], ["🎓","topi wisuda"], ["🪖","helm perang"], ["⛑️","helm rescue"], ["📿","tasbih"],
    ["🔇","senyap"], ["🔈","suara kecil"], ["🔉","suara sedang"], ["🔊","suara keras"], ["📯","terompet pos"],
    ["🔕","lonceng mati"]
  ]],
  ["Simbol", "✅", [
    ["✅","centang benar"], ["❌","silang salah"], ["❓","tanya"], ["❗","seru"], ["💯","seratus"],
    ["🆗","ok"], ["🆕","baru"], ["🔴","merah"], ["🟢","hijau"], ["🔵","biru"],
    ["➕","tambah"], ["➖","kurang"], ["♻️","daur ulang"], ["💤","tidur zzz"], ["🔞","dewasa"],
    ["🔁","ulang"], ["▶️","putar"], ["⏸️","jeda"], ["🔝","atas"], ["🆒","keren"],
    ["⭕","lingkaran"], ["❤️","hati merah"], ["🧡","hati oranye"], ["💛","hati kuning"], ["💚","hati hijau"],
    ["💙","hati biru"], ["💜","hati ungu"], ["🖤","hati hitam"], ["🤍","hati putih"], ["🤎","hati coklat"],
    ["💔","hati patah"], ["💕","hati dua"], ["💖","hati kilau"], ["💘","hati panah"], ["💢","marah"],
    ["💫","pusing bintang"], ["💦","keringat"], ["💨","angin"], ["👁️‍🗨️","mata chat"], ["🗨️","balon chat"],
    ["🗯️","balon marah"], ["✔️","centang"], ["‼️","seru dua"], ["⁉️","seru tanya"], ["☢️","radioaktif"],
    ["☣️","biohazard"], ["⬆️","atas"], ["⬇️","bawah"], ["⬅️","kiri"], ["➡️","kanan"],
    ["↗️","kanan atas"], ["↘️","kanan bawah"], ["↙️","kiri bawah"], ["↖️","kiri atas"], ["🔄","ulang"],
    ["🔂","ulang satu"], ["⏹️","stop"], ["⏭️","next"], ["⏮️","prev"], ["🔀","acak"],
    ["📶","sinyal"], ["📳","getar"], ["📴","hp mati"], ["1️⃣","satu"], ["2️⃣","dua"],
    ["3️⃣","tiga"], ["4️⃣","empat"], ["5️⃣","lima"], ["6️⃣","enam"], ["7️⃣","tujuh"],
    ["8️⃣","delapan"], ["9️⃣","sembilan"], ["🔟","sepuluh"], ["#️⃣","pagar"], ["*️⃣","bintang"],
    ["☮️","damai"], ["✝️","salib"], ["☪️","bulan bintang"], ["🕉️","om"], ["☸️","dharma"],
    ["✡️","bintang david"], ["🔯","bintang david"], ["🕎","menorah"], ["☯️","yin yang"], ["☦️","salib ortodoks"],
    ["🛐","tempat ibadah"], ["⛎","ophiuchus"], ["♈","aries"], ["♉","taurus"], ["♊","gemini"],
    ["♋","cancer"], ["♌","leo"], ["♍","virgo"], ["♎","libra"], ["♏","scorpio"],
    ["♐","sagitarius"], ["♑","capricorn"], ["♒","aquarius"], ["♓","pisces"], ["🆔","id"],
    ["⚛️","atom"], ["🉑","diterima"], ["🈶","ada"], ["🈚","tidak ada"], ["🈸","aplikasi"],
    ["🈺","buka"], ["🈷️","bulanan"], ["✴️","bintang"], ["🆚","vs"], ["🉐","murah"],
    ["㊙️","rahasia"], ["㊗️","selamat"], ["🈴","lulus"], ["🈵","penuh"], ["🈹","diskon"],
    ["🈲","dilarang"], ["🅰️","a darah"], ["🅱️","b darah"], ["🆎","ab darah"], ["🅾️","o darah"],
    ["🅿️","parkir"], ["🔰","pemula"], ["☑️","centang kotak"], ["➰","lingkaran ganda"], ["➿","lingkaran ganda"],
    ["〰️","gelombang"], ["✳️","bintang"], ["❇️","kilau"], ["❔","tanya putih"], ["❕","seru putih"],
    ["©️","copyright"], ["®️","registered"], ["™️","trademark"], ["0️⃣","nol"], ["🔠","huruf besar"],
    ["🔡","huruf kecil"], ["🔢","angka"], ["🔣","simbol"], ["🔤","huruf"], ["🆑","clear"],
    ["ℹ️","info"], ["Ⓜ️","m"], ["🆖","ng"], ["🆘","sos"], ["🆙","up"],
    ["🈁","di sini"], ["🈂️","layanan"], ["🈯","kursi"], ["🟠","oranye"], ["🟡","kuning"],
    ["🟣","ungu"], ["⚫","hitam"], ["⚪","putih"], ["🟤","coklat"], ["🔺","segitiga merah"],
    ["🔻","segitiga bawah"], ["🔸","belah ketupat kecil"], ["🔹","belah ketupat biru"], ["🔶","belah ketupat oranye"], ["🔷","belah ketupat biru"],
    ["🔳","kotak putih"], ["🔲","kotak hitam"], ["▪️","kotak kecil hitam"], ["▫️","kotak kecil putih"], ["◼️","kotak hitam"],
    ["◻️","kotak putih"], ["◾","kotak sedang"], ["◽","kotak sedang putih"], ["⬛","kotak besar hitam"], ["⬜","kotak besar putih"],
    ["🛜","wifi wireless"], ["🪯","khanda sikh"], ["🔱","trisula"], ["📛","lencana"]
  ]],
  ["Bendera", "🏁", [
    ["🏁","finish balap"], ["🚩","bendera merah"], ["🎌","bendera silang"], ["🏳️","bendera putih"], ["🏴","bendera hitam"],
    ["🇮🇩","indonesia"], ["🇺🇸","amerika"], ["🇯🇵","jepang"], ["🇰🇷","korea"], ["🇲🇾","malaysia"],
    ["🇸🇬","singapura"], ["🇬🇧","inggris"], ["🇫🇷","prancis"], ["🇩🇪","jerman"], ["🇧🇷","brasil"],
    ["🇸🇦","arab saudi"], ["🇹🇭","thailand"], ["🇻🇳","vietnam"], ["🇵🇭","filipina"], ["🇦🇺","australia"],
    ["🇨🇦","kanada"], ["🇮🇳","india"], ["🇹🇷","turki"], ["🇳🇱","belanda"], ["🇮🇹","italia"],
    ["🇪🇸","spanyol"], ["🇵🇹","portugal"], ["🇨🇭","swiss"], ["🇸🇪","swedia"], ["🇳🇴","norwegia"],
    ["🇩🇰","denmark"], ["🇫🇮","finlandia"], ["🇷🇺","rusia"], ["🇺🇦","ukraina"], ["🇵🇱","polandia"],
    ["🇬🇷","yunani"], ["🇪🇬","mesir"], ["🇿🇦","afrika selatan"], ["🇳🇬","nigeria"], ["🇰🇪","kenya"],
    ["🇲🇦","maroko"], ["🇦🇪","uni emirat"], ["🇶🇦","qatar"], ["🇰🇼","kuwait"], ["🇮🇶","irak"],
    ["🇮🇷","iran"], ["🇵🇰","pakistan"], ["🇧🇩","bangladesh"], ["🇳🇵","nepal"], ["🇱🇰","sri lanka"],
    ["🇲🇲","myanmar"], ["🇰🇭","kamboja"], ["🇱🇦","laos"], ["🇧🇳","brunei"], ["🇹🇼","taiwan"],
    ["🇭🇰","hongkong"], ["🇲🇴","makau"], ["🇲🇳","mongolia"], ["🇳🇿","selandia baru"], ["🇲🇽","meksiko"],
    ["🇦🇷","argentina"], ["🇨🇱","chile"], ["🇨🇴","kolombia"], ["🇵🇪","peru"], ["🇻🇪","venezuela"],
    ["🇺🇾","uruguay"], ["🇵🇾","paraguay"], ["🇧🇴","bolivia"], ["🇪🇨","ekuador"], ["🇦🇨","ascension"],
    ["🇦🇩","andorra"], ["🇦🇫","afganistan"], ["🇦🇬","antigua"], ["🇦🇮","anguilla"], ["🇦🇱","albania"],
    ["🇦🇲","armenia"], ["🇦🇴","angola"], ["🇦🇶","antartika"], ["🇦🇸","samoa amerika"], ["🇦🇹","austria"],
    ["🇦🇼","aruba"], ["🇦🇽","aland"], ["🇦🇿","azerbaijan"], ["🇧🇦","bosnia"], ["🇧🇧","barbados"],
    ["🇧🇪","belgia"], ["🇧🇫","burkina faso"], ["🇧🇬","bulgaria"], ["🇧🇭","bahrain"], ["🇧🇮","burundi"],
    ["🇧🇯","benin"], ["🇧🇱","saint barthelemy"], ["🇧🇲","bermuda"], ["🇧🇶","belanda karibia"], ["🇧🇸","bahama"],
    ["🇧🇹","bhutan"], ["🇧🇻","bouvet"], ["🇧🇼","botswana"], ["🇧🇾","belarus"], ["🇧🇿","belize"],
    ["🇨🇨","kepulauan cocos"], ["🇨🇩","kongo"], ["🇨🇫","afrika tengah"], ["🇨🇬","kongo"], ["🇨🇮","pantai gading"],
    ["🇨🇰","kepulauan cook"], ["🇨🇲","kamerun"], ["🇨🇳","china"], ["🇨🇷","kosta rika"], ["🇨🇺","kuba"],
    ["🇨🇻","tanjung verde"], ["🇨🇼","curacao"], ["🇨🇽","pulau christmas"], ["🇨🇾","siprus"], ["🇨🇿","ceko"],
    ["🇩🇯","djibouti"], ["🇩🇲","dominika"], ["🇩🇴","dominika"], ["🇩🇿","aljazair"], ["🇪🇦","ceuta melilla"],
    ["🇪🇪","estonia"], ["🇪🇭","sahara barat"], ["🇪🇷","eritrea"], ["🇪🇹","etiopia"], ["🇪🇺","uni eropa"],
    ["🇫🇯","fiji"], ["🇫🇰","falkland"], ["🇫🇲","mikronesia"], ["🇫🇴","faroe"], ["🇬🇦","gabon"],
    ["🇬🇩","grenada"], ["🇬🇪","georgia"], ["🇬🇫","guyana prancis"], ["🇬🇬","guernsey"], ["🇬🇭","ghana"],
    ["🇬🇮","gibraltar"], ["🇬🇱","greenland"], ["🇬🇲","gambia"], ["🇬🇳","guinea"], ["🇬🇵","guadeloupe"],
    ["🇬🇶","guinea khatulistiwa"], ["🇬🇸","georgia selatan"], ["🇬🇹","guatemala"], ["🇬🇺","guam"], ["🇬🇼","guinea bissau"],
    ["🇬🇾","guyana"], ["🇭🇲","heard mcdonald"], ["🇭🇳","honduras"], ["🇭🇷","kroasia"], ["🇭🇹","haiti"],
    ["🇭🇺","hungaria"], ["🇮🇨","canary"], ["🇮🇪","irlandia"], ["🇮🇱","israel"], ["🇮🇲","isle of man"],
    ["🇮🇴","teritori samudra hindia"], ["🇮🇸","islandia"], ["🇯🇪","jersey"], ["🇯🇲","jamaika"], ["🇯🇴","yordania"],
    ["🇰🇬","kirgistan"], ["🇰🇮","kiribati"], ["🇰🇲","komoro"], ["🇰🇳","saint kitts"], ["🇰🇵","korea utara"],
    ["🇰🇾","cayman"], ["🇰🇿","kazakhstan"], ["🇱🇧","lebanon"], ["🇱🇨","saint lucia"], ["🇱🇮","liechtenstein"],
    ["🇱🇷","liberia"], ["🇱🇸","lesotho"], ["🇱🇹","lituania"], ["🇱🇺","luksemburg"], ["🇱🇻","latvia"],
    ["🇱🇾","libya"], ["🇲🇨","monako"], ["🇲🇩","moldova"], ["🇲🇪","montenegro"], ["🇲🇫","saint martin"],
    ["🇲🇬","madagaskar"], ["🇲🇭","marshall"], ["🇲🇰","makedonia"], ["🇲🇱","mali"], ["🇲🇵","mariana utara"],
    ["🇲🇶","martinik"], ["🇲🇷","mauritania"], ["🇲🇸","montserrat"], ["🇲🇹","malta"], ["🇲🇺","mauritius"],
    ["🇲🇻","maladewa"], ["🇲🇼","malawi"], ["🇲🇿","mozambik"], ["🇳🇦","namibia"], ["🇳🇨","kaledonia baru"],
    ["🇳🇪","niger"], ["🇳🇫","pulau norfolk"], ["🇳🇮","nikaragua"], ["🇳🇷","nauru"], ["🇳🇺","niue"],
    ["🇴🇲","oman"], ["🇵🇦","panama"], ["🇵🇫","polinesia prancis"], ["🇵🇬","papua nugini"], ["🇵🇲","saint pierre"],
    ["🇵🇳","pitcairn"], ["🇵🇷","puerto rico"], ["🇵🇸","palestina"], ["🇵🇼","palau"], ["🇷🇪","reunion"],
    ["🇷🇴","rumania"], ["🇷🇸","serbia"], ["🇷🇼","rwanda"], ["🇸🇧","solomon"], ["🇸🇨","seychelles"],
    ["🇸🇩","sudan"], ["🇸🇭","saint helena"], ["🇸🇮","slovenia"], ["🇸🇯","svalbard"], ["🇸🇰","slowakia"],
    ["🇸🇱","sierra leone"], ["🇸🇲","san marino"], ["🇸🇳","senegal"], ["🇸🇴","somalia"], ["🇸🇷","suriname"],
    ["🇸🇸","sudan selatan"], ["🇸🇹","sao tome"], ["🇸🇻","el salvador"], ["🇸🇽","sint maarten"], ["🇸🇾","suriah"],
    ["🇸🇿","eswatini"], ["🇹🇨","turks caicos"], ["🇹🇩","chad"], ["🇹🇫","teritori prancis selatan"], ["🇹🇬","togo"],
    ["🇹🇯","tajikistan"], ["🇹🇰","tokelau"], ["🇹🇱","timor leste"], ["🇹🇲","turkmenistan"], ["🇹🇳","tunisia"],
    ["🇹🇴","tonga"], ["🇹🇹","trinidad"], ["🇹🇻","tuvalu"], ["🇹🇿","tanzania"], ["🇺🇬","uganda"],
    ["🇺🇲","kepulauan minor"], ["🇺🇳","pbb"], ["🇺🇿","uzbekistan"], ["🇻🇦","vatikan"], ["🇻🇨","saint vincent"],
    ["🇻🇬","virgin inggris"], ["🇻🇮","virgin amerika"], ["🇻🇺","vanuatu"], ["🇼🇫","wallis futuna"], ["🇼🇸","samoa"],
    ["🇽🇰","kosovo"], ["🇾🇪","yaman"], ["🇾🇹","mayotte"], ["🇿🇲","zambia"], ["🇿🇼","zimbabwe"]
  ]]
];

function avatarHtml(p) {
  const pr = profilPublik[p.user_id];
  if (pr && pr.avatar_url) return '<div class="ob-av ob-av-foto"><img alt="" src="' + esc(pr.avatar_url) + '"></div>';
  return '<div class="ob-av">' + esc(inisial((pr && (pr.display_name || pr.nama)) || p.nama || p.user_id)) + "</div>";
}

async function muatRiwayat(userId) {
  const box = $("pfRiwayat");
  const boleh = !!profil && (profil.user_id === userId || ["PENGURUS", "SEKRETARIS"].includes(profil.role));
  box.hidden = !boleh;
  if (!boleh) return;
  box.textContent = "Memuat riwayat…";
  try {
    const ym = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 7);
    const s = await getDocs(query(collection(db, "attendances"), where("user_id", "==", userId), limit(400)));
    let hadir = 0, telat = 0;
    s.docs.forEach(d => {
      const a = d.data();
      if (String(a.date || "").startsWith(ym)) {
        if (a.status === "Hadir") hadir++;
        else if (a.status === "Telat") telat++;
      }
    });
    box.innerHTML = "<b>Bulan ini</b>: " + hadir + " hadir · " + telat + " telat";
    tampilLencana(hadir, telat);
  } catch (e) {
    box.textContent = "Riwayat belum bisa dimuat.";
  }
}

let editFoto = null, editCover = null;
function kecilkanKe(file, maks, batas, kualitas) {
  return createImageBitmap(file, { imageOrientation: "from-image" }).then(bmp => {
    const s = Math.min(1, maks / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    let q = kualitas;
    let url = c.toDataURL("image/jpeg", q);
    while (url.length > batas && q > 0.4) { q -= 0.1; url = c.toDataURL("image/jpeg", q); }
    if (url.length > batas) throw new Error("terlalu besar");
    return url;
  });
}
async function bukaEditor() {
  const d = ((await getDoc(doc(db, "users", uid))).data()) || {};
  $("pfEditNama").value = d.display_name || "";
  $("pfEditBio").value = d.bio || "";
  $("pfEditPrivat").checked = !!(profilPublik[profil.user_id] || {}).privat;
  editFoto = null;
  editCover = null;
  $("pfView").hidden = true;
  $("pfEdit").hidden = false;
}
function tutupEditor() {
  $("pfEdit").hidden = true;
  $("pfView").hidden = false;
}
$("btnEditFoto").onclick = () => $("pfEditFoto").click();
$("btnEditCover").onclick = () => $("pfEditCover").click();
$("pfEditFoto").addEventListener("change", async e => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  try { editFoto = await kecilkanKe(f, 256, 79000, 0.8); toast("Foto dipilih, tekan Simpan"); }
  catch (err) { toast("Foto tidak bisa dipakai"); }
});
$("pfEditCover").addEventListener("change", async e => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  try { editCover = await kecilkanKe(f, 640, 119000, 0.7); toast("Sampul dipilih, tekan Simpan"); }
  catch (err) { toast("Sampul tidak bisa dipakai"); }
});
$("pfEditBatal").onclick = tutupEditor;
$("pfEditSimpan").onclick = simpanEditor;
async function simpanEditor() {
  const nama = $("pfEditNama").value.trim().slice(0, 40);
  const bio = $("pfEditBio").value.trim().slice(0, 80);
  const privat = $("pfEditPrivat").checked;
  const cur = ((await getDoc(doc(db, "users", uid))).data()) || {};
  const avatar = editFoto || cur.avatar_url || "";
  const cover = editCover || cur.cover_url || "";
  const id = profil.user_id;
  try {
    await updateDoc(doc(db, "users", uid), { display_name: nama, bio, avatar_url: avatar, cover_url: cover });
    await setDoc(doc(db, "profil_publik", id), {
      user_id: id, nama: profil.nama || "", display_name: nama, avatar_url: avatar,
      cover_url: privat ? "" : cover, bio: privat ? "" : bio, privat, updated_at: Date.now()
    });
    await setDoc(doc(db, "profil_detail", id), { user_id: id, cover_url: cover, bio, updated_at: Date.now() });
    profil.display_name = nama;
    toast("Profil tersimpan");
    tutupEditor();
  } catch (e) { toast("Gagal menyimpan (" + (e.code || "error") + ")"); }
}

function dashboardUrl() {
  const r = profil && profil.role;
  if (r === "PENGURUS") return "dashboard-pengurus.html";
  if (r === "SEKRETARIS") return "dashboard-sekretaris.html";
  return "dashboard-siswa.html";
}
function aksiUntuk(userId, nama) {
  const sendiri = !!profil && profil.user_id === userId;
  $("aksiEdit").hidden = !sendiri;
  $("aksiPengaturan").hidden = !sendiri;
  $("aksiEdit").onclick = bukaEditor;
  $("aksiPengaturan").onclick = bukaEditor;
  $("aksiBagikan").onclick = () => bagikan(userId, nama);
}
async function bagikan(userId, nama) {
  const teks = nama + " (@" + userId + ") di AbsenIn";
  try {
    if (navigator.share) await navigator.share({ title: "Profil AbsenIn", text: teks, url: location.origin + "/obrolan.html" });
    else { await navigator.clipboard.writeText(teks); toast("Tersalin"); }
  } catch (e) { /* dibatalkan atau gagal: abaikan */ }
}

function notifObrolan(nama, teks) {
  auth.currentUser.getIdToken().then(token => fetch(API_BASE + "/api/admin/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ action: "notif-obrolan", nama, teks: String(teks).slice(0, 100) })
  })).catch(() => {});
}
function isAdmin() { return !!profil && ["PENGURUS", "SEKRETARIS"].includes(profil.role); }

// Lencana dari kehadiran bulan ini
function tampilLencana(hadir, telat) {
  const box = $("pfLencana");
  const b = [];
  if (hadir >= 10) b.push("🏅 Rajin");
  if (hadir >= 5 && telat === 0) b.push("⏱ Tepat waktu");
  if (hadir >= 20) b.push("🔥 Konsisten");
  box.innerHTML = b.map(x => '<span class="ob-badge">' + x + "</span>").join("");
  box.hidden = !b.length;
}

// Pesan disematkan: hanya satu. Pengurus/sekretaris yang bisa menyematkan atau melepas
function renderPin() {
  const p = pesan.filter(x => x.pinned && !diblokir.has(x.user_id)).pop();
  const bar = $("pinBar");
  if (!p) { bar.hidden = true; return; }
  bar.hidden = false;
  $("pinTeks").textContent = "📌 " + (p.nama || p.user_id) + ": " + String(p.text || (p.file ? "Lampiran" : "")).slice(0, 80);
  $("pinLepas").hidden = !isAdmin();
}
async function sematkan(p) {
  try {
    if (p.pinned) {
      await updateDoc(doc(db, "obrolan", p.id), { pinned: false });
      toast("Sematan dilepas");
      return;
    }
    for (const x of pesan.filter(y => y.pinned)) await updateDoc(doc(db, "obrolan", x.id), { pinned: false });
    await updateDoc(doc(db, "obrolan", p.id), { pinned: true });
    toast("Pesan disematkan");
  } catch (e) { toast("Gagal menyematkan (" + (e.code || "error") + ")"); }
}
$("pinLepas").onclick = () => { const p = pesan.filter(x => x.pinned).pop(); if (p) sematkan(p); };

const kartuProfil = document.querySelector("#sheetProfil .ob-prof-card");
let geser = null;
function letakKartu(dy, p) {
  kartuProfil.style.transform = "translateY(" + dy + "px) scale(" + (1 - 0.08 * p) + ")";
  kartuProfil.style.borderRadius = (20 + 8 * p) + "px";
  $("sheetProfil").style.background = "rgba(0,0,0," + (0.4 + 0.35 * p) + ")";
}
function resetKartu() {
  kartuProfil.style.transform = "";
  kartuProfil.style.borderRadius = "";
  kartuProfil.style.transition = "";
  $("sheetProfil").style.background = "";
}

function pegasKartu(dyAwal, targetDy, selesai) {
  let x = dyAwal, v = 0, last = performance.now();
  const k = 320, c = 28;
  const langkah = now => {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    const a = -k * (x - targetDy) - c * v;
    v += a * dt;
    x += v * dt;
    const p = Math.min(1, Math.max(0, x / (kartuProfil.offsetHeight * 0.6)));
    letakKartu(x, p);
    if (Math.abs(x - targetDy) < 0.5 && Math.abs(v) < 0.5) {
      letakKartu(targetDy, targetDy > 0 ? 1 : 0);
      if (selesai) selesai();
      return;
    }
    requestAnimationFrame(langkah);
  };
  requestAnimationFrame(langkah);
}
kartuProfil.addEventListener("pointerdown", e => {
  if (e.target.closest("input, textarea, button, label, select")) return;
  geser = { x0: e.clientX, y0: e.clientY, dy: 0, aktif: false, id: e.pointerId };
});
kartuProfil.addEventListener("pointermove", e => {
  if (!geser) return;
  const mentah = e.clientY - geser.y0;
  if (!geser.aktif) {
    if (Math.abs(e.clientX - geser.x0) > 8 && Math.abs(e.clientX - geser.x0) > mentah) { geser = null; return; }
    if (mentah < 8) return;
    geser.aktif = true;
    kartuProfil.setPointerCapture(e.pointerId);
    kartuProfil.style.transition = "none";
  }
  geser.dy = Math.max(0, mentah);
  letakKartu(geser.dy, Math.min(1, geser.dy / (kartuProfil.offsetHeight * 0.6)));
});
function lepasKartu() {
  if (!geser) return;
  const g = geser;
  geser = null;
  if (!g.aktif) return;
  const tinggi = kartuProfil.offsetHeight;
  if (g.dy > tinggi * 0.5) {
    pegasKartu(g.dy, tinggi + 60, () => { tutupEditor(); tutupSheet("sheetProfil"); });
  } else {
    pegasKartu(g.dy, 0, () => { kartuProfil.style.transition = ""; });
  }
}
kartuProfil.addEventListener("pointerup", lepasKartu);
kartuProfil.addEventListener("pointercancel", lepasKartu);

function bukaProfil(userId) {
  const pr = profilPublik[userId] || {};
  const dt = profilDetail[userId] || {};
  const admin = !!profil && ["PENGURUS", "SEKRETARIS"].includes(profil.role);
  const nama = pr.display_name || pr.nama || userId;
  const foto = $("pfFoto");
  foto.innerHTML = pr.avatar_url ? '<img alt="" src="' + esc(pr.avatar_url) + '">' : esc(inisial(nama));
  $("pfNama").textContent = nama;
  $("pfId").textContent = "@" + userId;
  const bolehDetail = !pr.privat || admin || (profil && profil.user_id === userId);
  const cover = bolehDetail ? (dt.cover_url || pr.cover_url || "") : "";
  const bio = bolehDetail ? (dt.bio || pr.bio || "") : "";
  $("pfCover").style.backgroundImage = cover ? "url(" + JSON.stringify(cover) + ")" : "none";
  $("pfBioTxt").textContent = bolehDetail ? (bio || "Belum ada bio.") : "Profil ini privat.";
  muatRiwayat(userId);
  aksiUntuk(userId, nama);
  bukaSheet("sheetProfil");
}

function dekatBawah() {
  const b = $("pesan");
  return b.scrollHeight - b.scrollTop - b.clientHeight < 80;
}
function tutupTurun() { $("btnTurun").classList.remove("on"); }
function tampilTurun() { $("btnTurun").classList.add("on"); }
$("pesan").addEventListener("click", e => {
  const b = e.target.closest(".ob-chip");
  if (b) toggleReaksi(b.dataset.id, b.dataset.emo);
});
$("btnTurun").onclick = () => { const b = $("pesan"); b.scrollTop = b.scrollHeight; tutupTurun(); };
$("pesan").addEventListener("scroll", () => { if (dekatBawah()) tutupTurun(); }, { passive: true });

const FOTO_PLACEHOLDER = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" rx="16" fill="#FFF3E0"/><text x="80" y="100" font-size="60" text-anchor="middle">🏆</text></svg>');
function kartuPrestasiHtml(k) {
  const foto = esc(k.foto || FOTO_PLACEHOLDER);
  const nama = esc(k.nama || "");
  const prestasi = esc(k.prestasi || "");
  const link = esc(k.link || "#");
  return '<div style="background:#fff;border-radius:16px;box-shadow:0 4px 14px rgba(0,0,0,.08);padding:10px;max-width:280px;color:#111827">' +
    '<div style="display:flex;gap:10px;align-items:center">' +
      '<img src="' + foto + '" alt="" style="width:80px;height:80px;border-radius:12px;object-fit:cover;flex:0 0 80px;background:#FFF3E0">' +
      '<div style="font-size:14px;font-weight:700;line-height:1.4;color:#0A2A5E">KEREN ABIS! ' + nama + ' berhasil raih ' + prestasi + '!</div>' +
    '</div>' +
    '<a href="' + link + '" target="_blank" rel="noopener noreferrer" style="display:block;margin-top:10px;text-align:center;background:#FF7A00;color:#fff;text-decoration:none;border-radius:999px;padding:10px 14px;font-weight:700;font-size:13px">Lihat Bukti di Instagram</a>' +
  '</div>';
}

function tampilPesan() {
  const box = $("pesan");
  const saya = profil ? profil.user_id : null;
  const daftar = pesan.filter(p => !diblokir.has(p.user_id));
  const wasDekat = dekatBawah();
  box.innerHTML = "";
  if (!daftar.length) {
    box.innerHTML = '<div class="ob-empty">Belum ada pesan. Mulai obrolan</div>';
    return;
  }
  const akhir = daftar[daftar.length - 1];
  for (const p of daftar) {
    const mine = p.user_id === saya;
    const row = document.createElement("div");
    row.className = "ob-row" + (mine ? " saya" : "");
    row.dataset.id = p.id;
    const lampiran = p.file ? bagianFile(p.file) : (p.fotoAda ? '<div class="ob-quote">Lampiran</div>' : "");
    row.innerHTML =
      (mine ? "" : avatarHtml(p)) +
      '<div class="ob-col">' +
        (mine ? "" : '<div class="ob-nm">' + esc(p.nama || p.user_id) + "</div>") +
        '<div class="ob-bub' + (p.stiker ? ' ob-bub-stiker' : '') + '">' +
          (p.balas_ke ? '<div class="ob-quote">' + esc(p.balas_teks || "") + "</div>" : "") +
          lampiran +
          (p.stiker ? '<div class="stiker-pesan">' + esc(p.text) + "</div>" : (p.kartu ? kartuPrestasiHtml(p.kartu) : (p.text ? esc(p.text) : ""))) +
        "</div>" + reaksiHtml(p) +
      "</div>";
    pasangTekan(row.querySelector(".ob-bub"), p);
    const av = row.querySelector(".ob-av"); if (av) av.onclick = () => bukaProfil(p.user_id);
    box.appendChild(row);
  }

  const idAkhir = akhir.id;
  const adaBaru = idTerakhir !== null && idAkhir !== idTerakhir;
  if (idTerakhir === null || wasDekat || akhir.user_id === saya) {
    box.scrollTop = box.scrollHeight;
    tutupTurun();
  } else if (adaBaru) {
    tampilTurun();
  }
  idTerakhir = idAkhir;
  renderPin();
}

function pasangTekan(el, p) {
  let timer = null, x0 = 0, y0 = 0;
  el.addEventListener("pointerdown", e => {
    x0 = e.clientX; y0 = e.clientY;
    timer = setTimeout(() => { timer = null; bukaMenuPesan(p, el); }, 450);
  });
  el.addEventListener("pointermove", e => {
    if (timer && Math.hypot(e.clientX - x0, e.clientY - y0) > 8) { clearTimeout(timer); timer = null; }
  });
  const batal = () => { if (timer) { clearTimeout(timer); timer = null; } };
  el.addEventListener("pointerup", batal);
  el.addEventListener("pointerleave", batal);
  el.addEventListener("pointercancel", batal);
  el.addEventListener("contextmenu", e => { e.preventDefault(); bukaMenuPesan(p, el); });
}

function barReaksi(p) {
  const bar = document.createElement("div");
  bar.className = "ig-react";
  const geser = document.createElement("div");
  geser.className = "ig-react-geser";
  EMOJI_CEPAT.forEach(e => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = e;
    b.onclick = () => { tutupCtx(); toggleReaksi(p.id, e); };
    geser.appendChild(b);
  });
  bar.appendChild(geser);
  const plus = document.createElement("button");
  plus.type = "button";
  plus.className = "ig-plus";
  plus.textContent = "+";
  plus.onclick = (ev) => { ev.stopPropagation(); bukaPickerEmoji(p); };
  bar.appendChild(plus);
  return bar;
}

function itemMenu(a) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "ob-item" + (a.bahaya ? " danger" : "");
  b.textContent = a.label;
  b.onclick = () => { if (a.tutup === false) return a.fn(); tutupCtx(); a.fn(); };
  return b;
}

const ICON_TAB = [
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".8" fill="currentColor"/><circle cx="15" cy="10" r=".8" fill="currentColor"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.2"/><path d="M12 9.8C10.5 7 10.5 4.5 12 3.5s1.5 3.5 0 6.3zM12 14.2c1.5 2.8 1.5 5.3 0 6.3s-1.5-3.5 0-6.3zM9.8 12c-2.8-1.5-5.3-1.5-6.3 0s3.5 1.5 6.3 0zM14.2 12c2.8 1.5 5.3 1.5 6.3 0s-3.5-1.5-6.3 0z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 6.4c2.6 2.2 2.6 8.9 0 11.2M18.4 6.4c-2.6 2.2-2.6 8.9 0 11.2"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15v-3l2-4.5h12l2 4.5v3z"/><path d="M4 12h16"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.5.4.8 1 .8 1.6V16h5.4v-.5c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L19 5"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/></svg>'
];

function bukaPickerEmoji(p) {
  tutupPicker();
  const wrap = document.createElement("div");
  wrap.className = "ig-sheet-wrap";
  wrap.id = "igPicker";
  const sheet = document.createElement("div");
  sheet.className = "ig-sheet";
  sheet.addEventListener("click", e => e.stopPropagation());
  const kepala = document.createElement("div");
  kepala.className = "ig-kepala";
  const handle = document.createElement("div");
  handle.className = "ig-handle";
  const cari = document.createElement("input");
  cari.className = "ig-search";
  cari.placeholder = "Cari emoji (cth: senyum)";
  kepala.append(handle, cari);
  const tabs = document.createElement("div");
  tabs.className = "ig-tabs";
  const grid = document.createElement("div");
  grid.className = "ig-grid";

  function pilih(em) { tutupPicker(); tutupCtx(); toggleReaksi(p.id, em); }
  function tambahSection(judul, list, id) {
    const j = document.createElement("div");
    j.className = "ig-kat";
    j.textContent = judul;
    if (id) j.id = id;
    grid.appendChild(j);
    list.forEach(([em]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = em;
      b.onclick = () => pilih(em);
      grid.appendChild(b);
    });
  }
  function render(filter) {
    grid.innerHTML = "";
    const f = String(filter || "").trim().toLowerCase();
    grid.classList.toggle("ig-cari", !!f);
    if (f) {
      const hasil = [];
      EMOJI_DATA.forEach(([, , list]) => list.forEach(([em, kata]) => {
        if (kata.includes(f)) hasil.push([em]);
      }));
      if (!hasil.length) {
        const kosong = document.createElement("div");
        kosong.className = "ig-kat";
        kosong.textContent = "Tidak ada emoji untuk \"" + f + "\"";
        grid.appendChild(kosong);
      } else {
        tambahSection("Hasil pencarian", hasil);
      }
      return;
    }
    tambahSection("Tanggapan Anda", EMOJI_CEPAT.map(e => [e]), "kat-0");
    EMOJI_DATA.forEach(([nama, , list], i) => tambahSection(nama, list, "kat-" + (i + 1)));
  }

  EMOJI_DATA.forEach(([nama, ikon], i) => {
    const t = document.createElement("button");
    t.type = "button";
    t.className = "ig-tab";
    t.innerHTML = ICON_TAB[i] || ikon;
    t.title = nama;
    t.onclick = () => {
      tabs.querySelectorAll(".ig-tab").forEach(x => x.classList.toggle("aktif", x === t));
      cari.value = "";
      render("");
      const target = document.getElementById("kat-" + (i + 1));
      if (target) grid.scrollTop = target.offsetTop - grid.offsetTop;
    };
    tabs.appendChild(t);
  });

  if (tabs.firstChild) tabs.firstChild.classList.add("aktif");
  let modeStiker = false;
  function renderStiker(filter) {
    grid.innerHTML = "";
    grid.classList.remove("ig-cari");
    const f = String(filter || "").trim().toLowerCase();
    let jumlah = 0;
    STIKER_DATA.forEach(([nama, , list]) => {
      const items = list.filter(([em, kata]) => !f || kata.includes(f));
      if (!items.length) return;
      jumlah += items.length;
      const j = document.createElement("div");
      j.className = "ig-kat";
      j.textContent = nama;
      grid.appendChild(j);
      items.forEach(([em]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "stiker-item";
        b.textContent = em;
        b.onclick = () => { tutupPicker(); tutupCtx(); kirimStiker(em); };
        grid.appendChild(b);
      });
    });
    if (!jumlah) {
      const k = document.createElement("div");
      k.className = "ig-kat";
      k.textContent = "Tidak ada stiker untuk \"" + f + "\"";
      grid.appendChild(k);
    }
  }
  const stikerTab = document.createElement("button");
  stikerTab.type = "button";
  stikerTab.className = "ig-tab ig-tab-stiker";
  stikerTab.title = "Stiker";
  stikerTab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v10l-6 6H4z"/><path d="M14 20v-6h6"/></svg>';
  stikerTab.onclick = () => {
    modeStiker = true;
    tabs.querySelectorAll(".ig-tab").forEach(x => x.classList.toggle("aktif", x === stikerTab));
    cari.value = "";
    renderStiker("");
  };
  tabs.insertBefore(stikerTab, tabs.firstChild);
  tabs.addEventListener("click", e => {
    const t = e.target.closest(".ig-tab");
    if (t && t !== stikerTab) modeStiker = false;
  });
  cari.addEventListener("input", () => { if (modeStiker) renderStiker(cari.value); });

  cari.addEventListener("input", () => render(cari.value));
  render("");
  let mulaiY = 0, dy = 0, menarik = false, mulaiWaktu = 0;
  const bisaTarik = (target) => kepala.contains(target) || tabs.contains(target) || grid.scrollTop <= 0;
  sheet.addEventListener("touchstart", e => {
    if (!bisaTarik(e.target)) return;
    menarik = true;
    mulaiY = e.touches[0].clientY;
    mulaiWaktu = Date.now();
    dy = 0;
    sheet.style.transition = "none";
  }, { passive: true });
  sheet.addEventListener("touchmove", e => {
    if (!menarik) return;
    dy = e.touches[0].clientY - mulaiY;
    if (dy <= 0) {
      sheet.style.transform = "";
      wrap.style.background = "";
      return;
    }
    if (e.cancelable) e.preventDefault();
    sheet.style.transform = "translateY(" + dy + "px)";
    const sisaLatar = Math.max(0, 0.35 * (1 - dy / sheet.offsetHeight));
    wrap.style.background = "rgba(0,0,0," + sisaLatar.toFixed(3) + ")";
  }, { passive: false });
  sheet.addEventListener("touchend", () => {
    if (!menarik) return;
    menarik = false;
    const cepat = dy / Math.max(1, Date.now() - mulaiWaktu) > 0.6;
    sheet.style.transition = "transform .2s ease";
    wrap.style.transition = "background .2s ease";
    if (dy > sheet.offsetHeight * 0.25 || (cepat && dy > 40)) {
      sheet.style.transform = "translateY(100%)";
      wrap.style.background = "rgba(0,0,0,0)";
      setTimeout(tutupPicker, 200);
    } else {
      sheet.style.transform = "";
      wrap.style.background = "";
    }
    dy = 0;
  });

  sheet.append(kepala, grid, tabs);
  wrap.appendChild(sheet);
  wrap.addEventListener("click", tutupPicker);
  document.body.appendChild(wrap);
  pakaiHistoryPicker = true;
  history.pushState({ igPicker: 1 }, "");
  window.addEventListener("popstate", onPopPicker);
}

let pakaiHistoryPicker = false;
function onPopPicker() {
  pakaiHistoryPicker = false;
  tutupPicker();
}
function tutupPicker() {
  const el = document.getElementById("igPicker");
  if (el) el.remove();
  window.removeEventListener("popstate", onPopPicker);
  if (pakaiHistoryPicker) {
    pakaiHistoryPicker = false;
    history.back();
  }
}

function bukaMenuPesan(p, bubbleEl) {
  const menu = $("ctxMenu");
  const prev = $("ctxPrev");
  const mine = p.user_id === (profil && profil.user_id);
  prev.style.display = "none";
  prev.innerHTML = "";
  bubbleEl.classList.add("ctx-asli");
  bubbleEl.style.position = "relative";
  bubbleEl.style.zIndex = "1001";
  $("ctx").style.zIndex = "1000";
  $("ctx").classList.add("on");
  menu.style.zIndex = "1002";
  if (menu.parentNode !== document.body) document.body.appendChild(menu);
  menu.style.setProperty("display", "flex", "important");
  
  function posisikan() {
    requestAnimationFrame(() => {
      bubbleEl.style.transform = "";
      const w = menu.offsetWidth;
      const h = menu.offsetHeight;
      const r0 = bubbleEl.getBoundingClientRect();
      const perluDy = Math.max(0, (h + 10 + 8) - r0.top);
      if (perluDy) bubbleEl.style.transform = "translateY(" + perluDy + "px)";
      const pr = bubbleEl.getBoundingClientRect();
      let atas = pr.top - h - 10;
      atas = Math.max(8, atas);
      menu.style.top = atas + "px";
      let kiri = mine ? pr.right - w : pr.left;
      kiri = Math.min(Math.max(12, kiri), innerWidth - w - 12);
      menu.style.left = kiri + "px";
      menu.style.right = "auto";
    });
  }

  function tampilUtama() {
    menu.innerHTML = "";
    menu.appendChild(barReaksi(p));
    const kartu = document.createElement("div");
    kartu.className = "ig-card";
    const aksi = [{ label: "Balas", fn: () => setBalas(p) }];
    if (p.text) aksi.push({ label: "Salin", fn: () => salin(p.text) });
    if (bisaHapus(p)) aksi.push({ label: "Hapus pesan", fn: () => hapusPesan(p), bahaya: true });
    aksi.forEach(a => kartu.appendChild(itemMenu(a)));
    kartu.appendChild(itemMenu({ label: "Lainnya ›", fn: tampilLainnya, tutup: false }));
    menu.appendChild(kartu);
    posisikan();
  }

  function tampilLainnya() {
    menu.innerHTML = "";
    const kartu = document.createElement("div");
    kartu.className = "ig-card";
    const aksi = [];
    if (isAdmin()) aksi.push({ label: p.pinned ? "Lepas sematan" : "Sematkan", fn: () => sematkan(p) });
    if (!mine) {
      aksi.push({ label: "Laporkan", fn: () => lapor(p) });
      aksi.push({ label: "Blokir @" + p.user_id, fn: () => blokir(p.user_id), bahaya: true });
    }
    aksi.forEach(a => kartu.appendChild(itemMenu(a)));
    kartu.appendChild(itemMenu({ label: "‹ Kembali", fn: tampilUtama, tutup: false }));
    menu.appendChild(kartu);
    posisikan();
  }
  tampilUtama();
}

function tutupCtx() {
  $("ctx").classList.remove("on");
  $("ctxMenu").style.setProperty("display", "none", "important");
  tutupPicker();
  document.querySelectorAll(".ctx-asli").forEach(el => {
    el.classList.remove("ctx-asli");
    el.style.position = "";
    el.style.zIndex = "";
    el.style.transform = "";
  });
}

async function salin(teks) {
  let ok = false;
  try { await navigator.clipboard.writeText(teks); ok = true; }
  catch (e) {
    const t = document.createElement("textarea");
    t.value = teks; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    t.remove();
  }
  toast(ok ? "Tersalin" : "Gagal menyalin");
}

function setBalas(p) {
  balasKe = p;
  const cuplikan = String(p.text || (p.file ? "Lampiran" : "")).slice(0, 40);
  $("infoBalas").textContent = "Membalas " + (p.nama || p.user_id) + ": " + cuplikan;
  $("balasBar").classList.add("on");
  $("isi").focus();
}
function batalBalas() {
  balasKe = null;
  $("balasBar").classList.remove("on");
}
$("batalBalas").onclick = batalBalas;

async function lapor(p) {
  try {
    await addDoc(collection(db, "laporan"), {
      pelapor: profil.user_id, pesan_id: p.id, pengirim: p.user_id,
      isi: String(p.text || "").slice(0, 300), created_at: serverTimestamp()
    });
    toast("Pesan dilaporkan. Terima kasih");
  } catch (e) { toast("Gagal melapor. Coba lagi"); }
}

async function blokir(targetId) {
  if (!confirm("Blokir @" + targetId + "? Pesannya tidak akan terlihat lagi di perangkatmu")) return;
  try { await setDoc(doc(db, "blokir", uid, "daftar", targetId), { dibuat: serverTimestamp() }); toast("Akun diblokir"); }
  catch (e) { toast("Gagal memblokir"); }
}

async function hapusPesan(p) {
  if (!confirm("Hapus pesan ini?")) return;
  try {
    if (p.file && p.file.url) {
      const token = await auth.currentUser.getIdToken();
      await fetch(API_BASE + "/api/admin/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ action: "delete-file", url: p.file.url })
      }).catch(() => {});
    }
    await deleteDoc(doc(db, "obrolan", p.id));
    toast("Pesan dihapus");
  }
  catch (e) { toast("Pesan tidak bisa dihapus"); }
}

function tampilBlokir() {
  const box = $("daftarBlokir");
  if (!diblokir.size) { box.innerHTML = '<p style="color:var(--mut);margin:8px 4px">Belum ada akun yang kamu blokir</p>'; return; }
  box.innerHTML = "";
  for (const id of diblokir) {
    const row = document.createElement("div");
    row.className = "ob-blok-row";
    row.innerHTML = "<span>@" + esc(id) + "</span>";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Buka blokir";
    btn.onclick = () => deleteDoc(doc(db, "blokir", uid, "daftar", id)).then(() => toast("Blokir dibuka"));
    row.appendChild(btn);
    box.appendChild(row);
  }
}

function tutupSheet(id) { $(id).classList.remove("on"); if (id === "sheetProfil") resetKartu(); }
function bukaSheet(id) { if (id === "sheetProfil") resetKartu(); $(id).classList.add("on"); }

function temaSekarang() { return document.body.classList.contains("dark") ? "dark" : "light"; }
function gantiTema() {
  document.body.classList.toggle("dark");
  localStorage.setItem(KUNCI_TEMA, temaSekarang());
}

function bukaMenu() {
  const daftar = $("daftarMenu");
  daftar.innerHTML = "";
  const item = [
    { label: "Profil saya", fn: () => bukaProfil(profil.user_id) },
    { label: "Aturan obrolan", fn: () => bukaSheet("sheetAturan") },
    { label: "Akun yang diblokir", fn: () => { tampilBlokir(); bukaSheet("sheetBlokir"); } },
    { label: temaSekarang() === "dark" ? "Tema terang" : "Tema gelap", fn: gantiTema }
  ];
  for (const it of item) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ob-item";
    b.textContent = it.label;
    b.onclick = () => { tutupSheet("sheetMenu"); it.fn(); };
    daftar.appendChild(b);
  }
  bukaSheet("sheetMenu");
}

$("btnFoto").onclick = () => $("fileFoto").click();
$("batalFoto").onclick = batalFile;
function batalFile() {
  fileDipilih = null;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = "";
  $("prevBox").classList.remove("on");
  $("fileFoto").value = "";
  updateTombolKirim();
}
$("fileFoto").addEventListener("change", e => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  if (f.size > MAKS_BYTE) { toast("File maksimal 50 MB"); e.target.value = ""; return; }
  fileDipilih = f;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = f.type.startsWith("image/") ? URL.createObjectURL(f) : "";
  $("prevImg").style.display = previewUrl ? "block" : "none";
  $("prevImg").src = previewUrl;
  $("prevNama").textContent = f.name + " · " + ukuranTeks(f.size);
  $("prevBox").classList.add("on");
  updateTombolKirim();
  $("isi").focus();
});

const BATAS_TANPA_KOMPRES = 700 * 1024;
const BATAS_HASIL = 900 * 1024;
function namaJpg(nama) {
  return String(nama || "foto").replace(/\.[^.]+$/, "") + ".jpg";
}
function blobJpg(canvas, q) {
  return new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", q));
}
async function kompresGambar(file) {
  if (file.type === "image/gif" || file.size <= BATAS_TANPA_KOMPRES) return file;
  let bitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch (e) { return file; }
  const skala = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * skala), h = Math.round(bitmap.height * skala);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  if (bitmap.close) bitmap.close();
  let hasil = null;
  for (const q of [0.88, 0.82, 0.76]) {
    const blob = await blobJpg(canvas, q);
    if (blob && blob.size <= BATAS_HASIL) { hasil = blob; break; }
  }
  if (!hasil) hasil = await blobJpg(canvas, 0.72);
  if (!hasil || hasil.size >= file.size) return file;
  return new File([hasil], namaJpg(file.name), { type: "image/jpeg" });
}

async function unggahFile(f0) {
  const f = await kompresGambar(f0);
  const token = await auth.currentUser.getIdToken();
  const r = await fetch(API_BASE + "/api/admin/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ action: "upload-url", nama: f.name, tipe: f.type, ukuran: f.size })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Gagal menyiapkan unggahan");
  const up = await fetch(j.uploadUrl, { method: "PUT", headers: { "Content-Type": f.type }, body: f });
  if (!up.ok) throw new Error("Unggah gagal (" + up.status + ")");
  return { url: j.publicUrl, tipe: f.type, nama: f.name, ukuran: f.size };
}

function updateTombolKirim() {
  const ada = $("isi").value.trim().length > 0 || !!fileDipilih;
  $("btnKirim").classList.toggle("ready", ada);
}

$("isi").addEventListener("input", () => {
  const isi = $("isi");
  isi.style.height = "auto";
  isi.style.height = Math.min(isi.scrollHeight, 120) + "px";
  updateTombolKirim();
});
$("isi").addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("kirimForm").requestSubmit(); }
});

$("kirimForm").addEventListener("submit", async e => {
  e.preventDefault();
  const teks = $("isi").value.trim();
  if (teks.startsWith("/")) {
    const cmd = teks.slice(1).split(/\s+/)[0].toLowerCase();
    const ada = semuaSlash().find(x => x.nama === cmd);
    $("slashBox").hidden = true;
    if (!ada) { toast("Perintah tidak dikenal. Ketik / untuk daftar"); return; }
    if (cmd !== "record") {
      $("isi").value = "";
      updateTombolKirim();
      if (!SLASH_AKTIF.has(cmd)) { toast("Fitur /" + cmd + " belum aktif"); return; }
      jalankanSlash(cmd, teks.slice(1 + cmd.length).trim());
      return;
    }
  }
  if ((!teks && !fileDipilih) || teks.length > BATAS || !profil) return;
  const btn = $("btnKirim");
  btn.disabled = true;
  try {
    const data = { user_id: profil.user_id, nama: profil.nama || profil.user_id, text: teks, created_at: serverTimestamp() };
    if (fileDipilih) data.file = await unggahFile(fileDipilih);
    if (balasKe) {
      data.balas_ke = balasKe.id;
      data.balas_teks = (balasKe.nama || balasKe.user_id) + ": " + String(balasKe.text || (balasKe.file ? "Lampiran" : "")).slice(0, 80);
    }
    await addDoc(collection(db, "obrolan"), data);
    notifObrolan(data.nama, teks || (data.file ? "Lampiran" : ""));
    $("isi").value = "";
    $("isi").style.height = "auto";
    batalFile();
    batalBalas();
  } catch (err) {
    const kode = err && err.code ? err.code : (err && err.message ? err.message : "error");
    toast("Gagal mengirim (" + kode + ")");
    console.error("Kirim obrolan gagal:", err);
  } finally {
    btn.disabled = false;
    updateTombolKirim();
  }
});

$("btnKembali").onclick = () => { if (history.length > 1) history.back(); else location.href = "index.html"; };
$("btnMenu").onclick = bukaMenu;
$("tutupMenu").onclick = () => tutupSheet("sheetMenu");
$("tutupAturan").onclick = () => tutupSheet("sheetAturan");
$("tutupBlokir").onclick = () => tutupSheet("sheetBlokir");
document.querySelectorAll(".ob-sheet").forEach(s => s.addEventListener("click", e => { if (e.target === s) s.classList.remove("on"); }));
$("ctx").addEventListener("click", e => { if (e.target === $("ctx")) tutupCtx(); });

if (localStorage.getItem(KUNCI_TEMA) === "dark" || (!localStorage.getItem(KUNCI_TEMA) && matchMedia("(prefers-color-scheme: dark)").matches)) {
  document.body.classList.add("dark");
}
muatCache();
if (!localStorage.getItem("absenin_obrolan_hint")) {
  $("hint").classList.add("on");
  setTimeout(() => $("hint").classList.remove("on"), 3500);
  localStorage.setItem("absenin_obrolan_hint", "1");
}

function tampilGagal(teks) {
  $("jumlahOnline").textContent = "Gagal memuat";
  const box = $("errBox");
  box.hidden = false;
  box.textContent = teks + " Coba muat ulang";
}
setTimeout(() => { if (!profil) tampilGagal("Obrolan belum tersambung"); }, 8000);

onAuthStateChanged(auth, async user => {
  if (!user) { location.href = "index.html"; return; }
  uid = user.uid;
  let snap;
  try { snap = await getDoc(doc(db, "users", uid)); }
  catch (err) { tampilGagal("Gagal membaca akun (" + (err && (err.code || err.message) || "error") + ")."); return; }
  if (!snap.exists() || snap.data().status === "NONAKTIF") { location.href = "index.html"; return; }
  profil = { ...snap.data(), user_id: snap.data().user_id || "" };
  tampilPesan();

  onSnapshot(query(collection(db, "obrolan"), orderBy("created_at", "asc"), limit(200)), s => {
    pesan = s.docs.map(d => ({ id: d.id, ...d.data() }));
    $("jumlahOnline").textContent = pesan.length + " pesan";
    $("errBox").hidden = true;
    simpanCache();
    tampilPesan();
  }, err => {
    $("jumlahOnline").textContent = "Pesan belum bisa dimuat";
    const box = $("errBox");
    box.hidden = false;
    box.textContent = "Pesan belum bisa dimuat (" + (err && err.code ? err.code : "error");
  });

  onSnapshot(collection(db, "profil_publik"), s => {
    profilPublik = {};
    s.docs.forEach(d => { profilPublik[d.id] = d.data(); });
    tampilPesan();
  }, () => {});

  if (["PENGURUS", "SEKRETARIS"].includes(profil.role)) {
    onSnapshot(collection(db, "profil_detail"), s => {
      profilDetail = {};
      s.docs.forEach(d => { profilDetail[d.id] = d.data(); });
    }, () => {});
  }
  
  onSnapshot(collection(db, "blokir", uid, "daftar"), s => {
    diblokir = new Set(s.docs.map(d => d.id));
    tampilPesan();
    if ($("sheetBlokir").classList.contains("on")) tampilBlokir();
  });
});

async function kirimStiker(emo) {
  if (!profil || !emo) return;
  try {
    await addDoc(collection(db, "obrolan"), {
      user_id: profil.user_id,
      nama: profil.nama || profil.user_id,
      text: emo,
      stiker: true,
      created_at: serverTimestamp()
    });
  } catch (e) {
    toast("Stiker gagal dikirim (" + (e.code || "error") + ")");
  }
}
