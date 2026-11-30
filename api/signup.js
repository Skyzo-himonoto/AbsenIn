// POST /api/signup — permintaan akun dari calon anggota (publik, tanpa login).
// Ditulis lewat server supaya bisa divalidasi dan dibatasi (rate limit). Klien tidak boleh menulis `signup_requests` langsung.
const admin = require("firebase-admin");
const crypto = require("crypto");

function getAdminApp() {
  if (admin.apps.length) return admin.app();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON belum diatur di Vercel Environment Variables.");
  return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
}
const fail = (res, code, error) => res.status(code).json({ ok: false, error });
const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
function normWA(v) {
  let d = String(v || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return /^62\d{8,13}$/.test(d) ? d : "";
}
const PER_IP_HOUR = 5, ALL_HOUR = 100;

module.exports = async function handler(req, res) {
  const allowed = ["https://skyzo-himonoto.github.io", "https://absenin-one.vercel.app"];
  const origin = req.headers.origin;
  res.setHeader("Access-Control-Allow-Origin", allowed.includes(origin) ? origin : allowed[0]);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Vary", "Origin");
  if (req.method === "OPTIONS") return res.status(204).end();
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return fail(res, 405, "Method tidak diizinkan.");

  try {
    const b = req.body || {};
    if (b.website) return res.status(200).json({ ok: true }); // honeypot: bot mengisi kolom tersembunyi, diam-diam dibuang
    const nama = clean(b.nama, 60), kelas = clean(b.kelas, 30), wa = normWA(b.whatsapp);
    if (nama.length < 2 || !/^[\p{L}][\p{L}\s.'-]*$/u.test(nama)) return fail(res, 400, "Nama lengkap belum valid.");
    if (!kelas) return fail(res, 400, "Kelas atau jurusan wajib diisi.");
    if (!wa) return fail(res, 400, "Nomor WhatsApp belum valid. Contoh: 08123456789.");
    if (b.agree !== true) return fail(res, 400, "Centang persetujuan penggunaan data dulu.");

    const db = getAdminApp().firestore();
    const now = Date.now(), hour = new Date(now + 7 * 3600000).toISOString().slice(0, 13).replace(/\D/g, "");
    const ip = String(req.headers["x-forwarded-for"] || (req.socket && req.socket.remoteAddress) || "").split(",")[0].trim();
    const ipHash = crypto.createHash("sha256").update(ip + (process.env.IP_SALT || "absenin")).digest("hex").slice(0, 16);
    const expire = admin.firestore.Timestamp.fromMillis(now + 2 * 3600000);

    const bump = (ref, cap) => db.runTransaction(async tx => {
      const s = await tx.get(ref), n = s.exists ? (s.data().count || 0) : 0;
      if (n >= cap) return false;
      tx.set(ref, { count: n + 1, expire_at: expire });
      return true;
    });
    if (!(await bump(db.collection("rate_limits").doc(`signup_${ipHash}_${hour}`), PER_IP_HOUR))) return fail(res, 429, "Terlalu banyak permintaan dari jaringan ini. Coba lagi nanti.");
    if (!(await bump(db.collection("rate_limits").doc(`signup_all_${hour}`), ALL_HOUR))) return fail(res, 429, "Permintaan sedang ramai. Coba lagi nanti atau hubungi pengurus.");

    const dup = await db.collection("signup_requests").where("whatsapp", "==", wa).where("status", "==", "MENUNGGU").limit(1).get();
    if (!dup.empty) return res.status(200).json({ ok: true, already: true });

    await db.collection("signup_requests").add({
      nama, kelas, whatsapp: wa, status: "MENUNGGU", ip_hash: ipHash,
      created_at: admin.firestore.FieldValue.serverTimestamp()
    });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("signup", err);
    return fail(res, 500, "Server gagal menyimpan permintaan. Coba lagi nanti.");
  }
};
