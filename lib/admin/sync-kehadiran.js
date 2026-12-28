// Kirim satu catatan kehadiran (QR atau manual) ke Google Sheets, tab kehadiran.
// Idempotent: kalau dokumen sudah punya sheet_row, tidak dikirim lagi.
const admin = require("firebase-admin");
const { getAdminApp } = require("../../api/_push.js");
const { appendRowGetRow, safeText, tabKehadiran } = require("../../api/_sheets.js");

// Urutan kolom harus sama dengan header tab kehadiran di spreadsheet.
function buildRow(d) {
  return [
    String(d.date || ""),
    String(d.time || ""),
    safeText(d.user_id || ""),
    safeText(d.nama || ""),
    String(d.status || ""),
    String(d.method || ""),
    safeText(d.note || "")
  ];
}

async function syncKehadiranDoc(db, docId) {
  const ref = db.collection("attendances").doc(docId);
  const snap = await ref.get();
  if (!snap.exists) return { ok: false, reason: "tidak ada" };
  const d = snap.data();
  if (d.sheet_row) return { ok: true, already: true, row: d.sheet_row };
  const r = await appendRowGetRow(tabKehadiran(), buildRow(d));
  if (r.ok) await ref.update({ sheet_row: r.row });
  return r;
}

// Dipanggil dari api/admin/reset-password.js dengan action "sync-kehadiran" (absen manual).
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
    const app = getAdminApp();
    const db = app.firestore();
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return res.status(401).json({ error: "Token login tidak ditemukan." });
    const decoded = await app.auth().verifyIdToken(header.slice(7));
    const me = await db.collection("users").doc(decoded.uid).get();
    if (!me.exists || !["PENGURUS", "SEKRETARIS"].includes(String(me.data().role || ""))) {
      return res.status(403).json({ error: "Hanya pengurus atau sekretaris." });
    }
    const docId = String((req.body || {}).docId || "");
    if (!/^[A-Za-z0-9_-]{3,160}$/.test(docId)) return res.status(400).json({ error: "docId tidak valid." });
    const r = await syncKehadiranDoc(db, docId);
    return res.status(r.ok ? 200 : 502).json(r);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal sinkron kehadiran: " + (error.message || "server error") });
  }
}

module.exports = handler;
module.exports.syncKehadiranDoc = syncKehadiranDoc;
