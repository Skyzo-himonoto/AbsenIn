// Backup isi koleksi penting ke spreadsheet terpisah (BACKUP_SPREADSHEET_ID).
// Tiap koleksi jadi satu tab; tiap dokumen jadi satu baris berisi ID dan data JSON.
// Field foto/sampul base64 dibuang supaya tidak melewati batas sel Google Sheets.
const { getAdminApp } = require("../../api/_push.js");
const { getToken } = require("../../api/_sheets.js");

const KOLEKSI = ["users", "attendances", "leave_requests", "kas_payments", "announcements", "activity_days", "obrolan"];
const BUANG = ["avatar_url", "cover_url", "image"];
const MAKS_SEL = 45000;
const MAKS_DOC = 3000;

async function sheetsReq(method, path, body) {
  const sid = process.env.BACKUP_SPREADSHEET_ID;
  const token = await getToken(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  const r = await fetch("https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(sid) + path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("Sheets " + r.status + ": " + ((j.error && j.error.message) || "gagal"));
  return j;
}

async function pastikanTab(nama) {
  const meta = await sheetsReq("GET", "?fields=sheets.properties.title");
  const ada = (meta.sheets || []).some(s => s.properties.title === nama);
  if (!ada) await sheetsReq("POST", ":batchUpdate", { requests: [{ addSheet: { properties: { title: nama } } }] });
}

function bersih(data) {
  const out = {};
  for (const [k, v] of Object.entries(data || {})) if (!BUANG.includes(k)) out[k] = v;
  return out;
}

// Timestamp Firestore dibaca sebagai teks tanggal ISO, bukan objek _seconds.
function keJson(d) {
  return JSON.stringify(d, (k, v) => (v && typeof v === "object" && v._seconds !== undefined)
    ? new Date(v._seconds * 1000).toISOString()
    : v);
}

async function backupKoleksi(db, nama, stamp) {
  const snap = await db.collection(nama).limit(MAKS_DOC).get();
  const baris = [["doc_id", "data (JSON)", "dicadangkan", "catatan"]];
  snap.docs.forEach(d => {
    const j = keJson(bersih(d.data()));
    baris.push([d.id, j.slice(0, MAKS_SEL), stamp, j.length > MAKS_SEL ? "TERPOTONG" : ""]);
  });
  await pastikanTab(nama);
  await sheetsReq("POST", "/values/" + encodeURIComponent("'" + nama + "'") + ":clear", {});
  await sheetsReq("PUT", "/values/" + encodeURIComponent("'" + nama + "'!A1") + "?valueInputOption=RAW", { values: baris });
  return baris.length - 1;
}

async function handler(req, res) {
  const allowed = [
    "https://skyzo-himonoto.github.io",
    "https://abseninku.biz.id",
    "https://www.abseninku.biz.id",
    "https://absenin-one.vercel.app"
  ];
  const origin = req.headers.origin;
  res.setHeader("Access-Control-Allow-Origin", allowed.includes(origin) ? origin : allowed[0]);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Vary", "Origin");
  if (req.method === "OPTIONS") return res.status(204).end();
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method tidak diizinkan." });

  try {
    if (!process.env.BACKUP_SPREADSHEET_ID) return res.status(500).json({ error: "BACKUP_SPREADSHEET_ID belum diatur di Vercel." });
    const app = getAdminApp();
    const db = app.firestore();
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return res.status(401).json({ error: "Token login tidak ditemukan." });
    const decoded = await app.auth().verifyIdToken(header.slice(7));
    const me = await db.collection("users").doc(decoded.uid).get();
    if (!me.exists || !["PENGURUS", "SEKRETARIS"].includes(String(me.data().role || ""))) {
      return res.status(403).json({ error: "Hanya pengurus atau sekretaris." });
    }

    const stamp = new Date().toISOString();
    const hasil = [];
    for (const nama of KOLEKSI) {
      try {
        const jumlah = await backupKoleksi(db, nama, stamp);
        hasil.push({ koleksi: nama, jumlah, ok: true });
      } catch (e) {
        console.error("backup", nama, e);
        hasil.push({ koleksi: nama, ok: false, error: e.message || "gagal" });
      }
    }
    return res.status(200).json({ ok: hasil.every(h => h.ok), waktu: stamp, hasil });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal backup: " + (error.message || "server error") });
  }
}

module.exports = handler;
