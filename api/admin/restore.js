// POST /api/admin/restore — pulihkan cadangan dengan aman.
// Hanya PENGURUS. Mode aman: hanya MEMBUAT dokumen yang belum ada, tidak pernah menimpa/menghapus.
// `dryRun:true` hanya menghitung. Daftar koleksi dibatasi (tanpa users, sessions, session_secrets, audit_logs).
const admin = require("firebase-admin");

const ALLOWED = ["attendances", "leave_requests", "kas_payments", "kas_config", "activity_days", "announcements", "projects", "logbook", "team_roster", "inventory", "loans"];
const MAX_DOCS = 400, MAX_DOC_BYTES = 20000;
const ID_RE = /^[A-Za-z0-9_-]{1,120}$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

function getAdminApp() {
  if (admin.apps.length) return admin.app();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON belum diatur di Vercel Environment Variables.");
  return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
}
// Cadangan menyimpan Timestamp sebagai teks ISO; kembalikan ke Timestamp.
function revive(v, depth = 0) {
  if (depth > 6) return null;
  if (typeof v === "string" && ISO_RE.test(v)) return admin.firestore.Timestamp.fromDate(new Date(v));
  if (Array.isArray(v)) return v.slice(0, 200).map(x => revive(x, depth + 1));
  if (v && typeof v === "object") {
    const o = {};
    for (const k of Object.keys(v)) { if (k.startsWith("__") || k.length > 80) continue; o[k] = revive(v[k], depth + 1); }
    return o;
  }
  return v;
}
const fail = (res, code, error) => res.status(code).json({ ok: false, error });

module.exports = async function handler(req, res) {
  const allowed = ["https://skyzo-himonoto.github.io", "https://absenin-one.vercel.app"];
  const origin = req.headers.origin;
  res.setHeader("Access-Control-Allow-Origin", allowed.includes(origin) ? origin : allowed[0]);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Vary", "Origin");
  if (req.method === "OPTIONS") return res.status(204).end();
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return fail(res, 405, "Method tidak diizinkan.");

  try {
    const app = getAdminApp(), db = app.firestore();
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return fail(res, 401, "Token login tidak ditemukan.");
    const decoded = await app.auth().verifyIdToken(header.slice(7));
    const me = await db.collection("users").doc(decoded.uid).get();
    if (!me.exists || String(me.data().role || "").toUpperCase() !== "PENGURUS") return fail(res, 403, "Hanya pengurus yang boleh memulihkan cadangan.");

    const b = req.body || {};
    const cols = b.collections && typeof b.collections === "object" && !Array.isArray(b.collections) ? b.collections : null;
    if (!cols) return fail(res, 400, "Format cadangan tidak valid.");
    const dryRun = b.dryRun !== false; // default: hanya periksa

    const items = [], per = {};
    let total = 0, invalid = 0, ignored = 0;
    for (const name of Object.keys(cols)) {
      const list = cols[name];
      if (!ALLOWED.includes(name) || !Array.isArray(list)) { ignored += Array.isArray(list) ? list.length : 0; continue; }
      per[name] = { created: 0, skipped: 0, invalid: 0 };
      for (const raw of list) {
        total++;
        if (total > MAX_DOCS) return fail(res, 413, `Terlalu banyak dokumen dalam satu permintaan (maks ${MAX_DOCS}).`);
        const id = raw && typeof raw === "object" ? raw.docId : null;
        if (typeof id !== "string" || !ID_RE.test(id)) { per[name].invalid++; invalid++; continue; }
        const { docId, ...rest } = raw;
        if (JSON.stringify(rest).length > MAX_DOC_BYTES) { per[name].invalid++; invalid++; continue; }
        items.push({ name, id, data: revive(rest) });
      }
    }

    const refs = items.map(i => db.collection(i.name).doc(i.id));
    const snaps = refs.length ? await db.getAll(...refs) : [];
    const toCreate = [];
    snaps.forEach((s, k) => {
      if (s.exists) per[items[k].name].skipped++;
      else { per[items[k].name].created++; toCreate.push(k); }
    });
    const summary = { created: toCreate.length, skipped: items.length - toCreate.length, invalid, ignored };

    if (!dryRun && toCreate.length) {
      const batch = db.batch();
      toCreate.forEach(k => batch.create(refs[k], items[k].data));
      await batch.commit();
      await db.collection("audit_logs").add({
        actor_uid: decoded.uid, actor_id: String(me.data().user_id || ""), actor_role: "PENGURUS", action: "RESTORE",
        target: "cadangan", detail: `dibuat ${summary.created}, dilewati ${summary.skipped}, tidak valid ${invalid}`.slice(0, 300),
        created_at: admin.firestore.FieldValue.serverTimestamp()
      }).catch(() => {});
    }
    return res.status(200).json({ ok: true, dryRun, summary, per });
  } catch (err) {
    console.error("restore", err);
    const code = err && String(err.code || "").startsWith("auth/") ? 401 : 500;
    return fail(res, code, code === 401 ? "Sesi login tidak valid. Silakan login ulang." : "Server gagal memulihkan cadangan.");
  }
};
