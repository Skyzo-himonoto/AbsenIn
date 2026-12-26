import { auth, db, createMemberAccount } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = s => document.querySelector(s);
const ID_RE = /^[A-Z0-9_-]{2,50}$/;
const say = (el, t) => { el.textContent = t; };

function tempPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, x => chars[x % chars.length]).join("");
}

// Hanya pengurus yang boleh membuka halaman ini
onAuthStateChanged(auth, async user => {
  if (!user) { location.href = "index.html"; return; }
  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    const role = String(snap.data()?.role || "").toUpperCase();
    if (role !== "PENGURUS" && role !== "SEKRETARIS") location.href = "dashboard-siswa.html";
  } catch (e) {
    say($("#msg"), "Gagal memeriksa akun: " + (e.message || e));
  }
});

function errText(e) {
  return e.code === "gate/wrong-password" ? "Kode akses salah."
    : (e.message || "Gagal") + (e.code ? ` (${e.code})` : "");
}

$("#addForm").addEventListener("submit", async e => {
  e.preventDefault();
  const msg = $("#msg"), btn = $("#saveBtn");
  const userId = $("#uid").value.trim().toUpperCase();
  const name = $("#nama").value.trim();
  const peran = $("#peran").value;
  const kelas = $("#kelas").value.trim() || (peran === "SISWA" ? "Anggota Robotik" : "Pengurus");
  const jabatan = $("#jabatan").value.trim();
  const password = $("#pw").value;
  if (!ID_RE.test(userId) || !name || password.length < 8) {
    say(msg, "ID hanya huruf/angka/_/-, nama wajib, password min. 8 karakter.");
    return;
  }
  btn.disabled = true;
  say(msg, "Membuat akun...");
  try {
    await createMemberAccount({ userId, name, kelas, password, role: peran, jabatan, gatePassword: $("#gate").value });
    say(msg, `Berhasil: ${name} (${userId}) sudah bisa login.`);
    $("#addForm").reset();
  } catch (err) {
    console.error(err);
    say(msg, "Gagal: " + errText(err));
  } finally {
    btn.disabled = false;
  }
});

$("#pwRand")?.addEventListener("click", () => { $("#pw").value = tempPassword(); });

// Satu baris daftar: ID,NAMA,KELAS[,PERAN[,JABATAN]]. PERAN: SISWA (default) / PENGURUS / SEKRETARIS.
const ROLES = ["SISWA", "PENGURUS", "SEKRETARIS"];
function parseBulkRow(line) {
  const [idRaw = "", name = "", kelasRaw = "", peranRaw = "", jabatan = "", pwRaw = ""] = line.split(",").map(x => x.trim());
  const peran = (peranRaw || "SISWA").toUpperCase();
  const kelas = kelasRaw || (peran === "SISWA" ? "Anggota Robotik" : "Pengurus");
  return { idRaw, userId: idRaw.toUpperCase(), name, kelas, peran, jabatan, pwRaw };
}

$("#bulkBtn").addEventListener("click", async () => {
  const btn = $("#bulkBtn"), out = $("#bulkMsg");
  let rows = $("#bulk").value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (rows.length && rows[0].split(",")[0].trim().toUpperCase() === "ID") rows = rows.slice(1); // lewati baris judul
  if (!rows.length) { say(out, "Tempel daftar dulu."); return; }
  btn.disabled = true;
  const results = [];
  for (let i = 0; i < rows.length; i++) {
    const { idRaw, userId, name, kelas, peran, jabatan, pwRaw } = parseBulkRow(rows[i]);
    say(out, `Memproses ${i + 1}/${rows.length}...`);
    if (!ID_RE.test(userId) || !name) { results.push([idRaw, name, "", "FORMAT SALAH", peran]); continue; }
    if (!ROLES.includes(peran)) { results.push([userId, name, "", "PERAN HARUS SISWA/PENGURUS/SEKRETARIS", peran]); continue; }
    // Password dari spreadsheet (kolom ke-6) dipakai jika diisi; kalau kosong, dibuat acak.
    if (pwRaw && pwRaw.length < 6) { results.push([userId, name, "", "PASSWORD MIN 6 KARAKTER", peran]); continue; }
    const password = pwRaw || tempPassword();
    try {
      await createMemberAccount({ userId, name, kelas, password, role: peran, jabatan, gatePassword: $("#gate").value });
      results.push([userId, name, password, "BERHASIL", peran]);
    } catch (err) {
      results.push([userId, name, "", errText(err), peran]);
      if (err.code === "gate/wrong-password") break;
    }
  }
  const q = v => '"' + String(v ?? "").replaceAll('"', '""') + '"';
  const csv = ["ID,NAMA,PASSWORD_AWAL,STATUS,PERAN", ...results.map(r => r.map(q).join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = "absenin-akun-anggota.csv";
  a.click();
  say(out, `Selesai: ${results.filter(r => r[3] === "BERHASIL").length} dari ${results.length} berhasil. CSV password sudah diunduh. Bagikan ke anggota lewat jalur pribadi lalu HAPUS file-nya. Password awal hanya berlaku sampai anggota masuk pertama kali.`);
  btn.disabled = false;
});

// Isi otomatis dari tombol "Buat akun" pada daftar permintaan akun.
try {
  const q = new URLSearchParams(location.search);
  if (q.get("nama") && $("#nama")) $("#nama").value = q.get("nama").slice(0, 60);
  if (q.get("kelas") && $("#kelas")) $("#kelas").value = q.get("kelas").slice(0, 30);
} catch {}

// Upload file daftar anggota: CSV / TXT / Excel (.xlsx, .xls). Isinya dimasukkan ke kotak impor, lalu tekan "Buat akun dari daftar".
(function uploadDaftar(){
  const kotak = document.getElementById("bulk");
  if (!kotak || document.getElementById("bulkFile")) return;
  const wrap = document.createElement("div");
  wrap.style.margin = "8px 0";
  const label = document.createElement("label");
  label.className = "btn ghost small";
  label.style.display = "inline-block";
  label.style.cursor = "pointer";
  label.textContent = "Pilih file (CSV, Excel, ODS, Word)";
  const input = document.createElement("input");
  input.type = "file";
  input.id = "bulkFile";
  input.accept = ".csv,.txt,.tsv,.xlsx,.xls,.xlsb,.ods,.html,.htm,.docx";
  input.style.display = "none";
  label.append(input);
  const info = document.createElement("div");
  info.className = "muted";
  info.style.fontSize = "12px";
  info.style.marginTop = "6px";
  wrap.append(label, info);
  kotak.before(wrap);

  const muatXlsx = () => new Promise((ok, gagal) => {
    if (window.XLSX) return ok(window.XLSX);
    const sc = document.createElement("script");
    sc.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    sc.onload = () => ok(window.XLSX);
    sc.onerror = () => gagal(new Error("Gagal memuat pembaca Excel."));
    document.head.append(sc);
  });

  input.addEventListener("change", async () => {
    const f = input.files && input.files[0];
    if (!f) return;
    info.textContent = "Membaca file...";
    try {
      const nama = f.name.toLowerCase();
      let teks = "";
      if (/\.(xlsx|xls|xlsb|ods|html?)$/.test(nama)) {
        const XLSX = await muatXlsx();
        const buf = await f.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        const lembar = wb.Sheets[wb.SheetNames[0]];
        teks = XLSX.utils.sheet_to_csv(lembar, { FS: ",", RS: "\n" });
      } else if (nama.endsWith(".docx")) {
        teks = await docxKeCsv(await f.arrayBuffer());
      } else if (nama.endsWith(".pdf") || nama.endsWith(".doc")) {
        throw new Error("Format ini belum didukung. Simpan sebagai Word (.docx), Excel (.xlsx), atau CSV.");
      } else {
        teks = await f.text();
        if (nama.endsWith(".tsv")) teks = teks.replace(/\t/g, ",");
      }
      kotak.value = teks.trim();
      const jumlah = teks.split(/\r?\n/).filter(x => x.trim()).length;
      info.textContent = `${f.name} dibaca: ${jumlah} baris. Periksa lalu tekan "Buat akun dari daftar".`;
    } catch (e) {
      info.textContent = e && e.message ? e.message : "File tidak bisa dibaca. Coba simpan ulang sebagai CSV.";
    }
    input.value = "";
  });
})();


// Membaca tabel dan paragraf dari file Word (.docx) langsung di browser, tanpa library tambahan.
// Setiap baris tabel jadi satu baris CSV; paragraf biasa juga dipakai (format ID,NAMA,KELAS).
async function docxKeCsv(buf) {
  const bytes = new Uint8Array(buf);
  const dv = new DataView(buf);
  const dec = new TextDecoder();
  let eocd = -1;
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("File Word tidak valid.");
  const jumlah = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  let entry = null;
  for (let k = 0; k < jumlah; k++) {
    const metode = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true);
    const elen = dv.getUint16(p + 30, true);
    const clen = dv.getUint16(p + 32, true);
    const loc = dv.getUint32(p + 42, true);
    const nama = dec.decode(bytes.subarray(p + 46, p + 46 + nlen));
    if (nama === "word/document.xml") { entry = { metode, csize, loc }; break; }
    p += 46 + nlen + elen + clen;
  }
  if (!entry) throw new Error("Isi dokumen Word tidak ditemukan.");
  const lnlen = dv.getUint16(entry.loc + 26, true);
  const lelen = dv.getUint16(entry.loc + 28, true);
  const mulai = entry.loc + 30 + lnlen + lelen;
  const data = bytes.subarray(mulai, mulai + entry.csize);
  let xml;
  if (entry.metode === 0) {
    xml = dec.decode(data);
  } else if (entry.metode === 8) {
    if (typeof DecompressionStream === "undefined") throw new Error("Browser ini belum mendukung membaca Word. Simpan sebagai Excel atau CSV.");
    const aliran = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    xml = await new Response(aliran).text();
  } else {
    throw new Error("Format Word ini belum didukung. Simpan sebagai Excel atau CSV.");
  }
  const dok = new DOMParser().parseFromString(xml, "application/xml");
  const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const teksDari = el => [...el.getElementsByTagNameNS(W, "t")].map(t => t.textContent).join("");
  const baris = [];
  for (const tr of dok.getElementsByTagNameNS(W, "tr")) {
    const sel = [...tr.childNodes].filter(n => n.localName === "tc")
      .map(tc => teksDari(tc).replace(/[,\r\n]+/g, " ").trim());
    if (sel.some(Boolean)) baris.push(sel.join(","));
  }
  const body = dok.getElementsByTagNameNS(W, "body")[0];
  if (body) {
    for (const para of [...body.childNodes].filter(n => n.localName === "p")) {
      const t = teksDari(para).trim();
      if (t && t.includes(",")) baris.push(t);
    }
  }
  return baris.join("\n");
}
