// POST /api/admin/notify — kirim notifikasi push ke semua anggota atau satu anggota. Pengurus/sekretaris.
const admin = require("firebase-admin");
const { getAdminApp, collectTokens, sendPush } = require("../_push");

const URL_RE = /^(\.\/)?[a-z-]+\.html(#[a-z]+)?$/;
const PER_HOUR = { all: 10, user: 60 };
const fail = (res, code, error) => res.status(code).json({ ok: false, error });
const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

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
    const role = me.exists ? String(me.data().role || "").toUpperCase() : "";
    if (role !== "PENGURUS" && role !== "SEKRETARIS") return fail(res, 403, "Hanya pengurus atau sekretaris yang boleh mengirim notifikasi.");

    const b = req.body || {};
    const title = clean(b.title, 80), body = clean(b.body, 200), url = b.url ? String(b.url) : "./dashboard-siswa.html";
    if (title.length < 2) return fail(res, 400, "Judul notifikasi minimal 2 huruf.");
    if (!URL_RE.test(url)) return fail(res, 400, "Tujuan tautan tidak valid.");
    const audience = b.audience === "user" ? "user" : "all";

    const hour = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 13).replace(/\D/g, "");
    const cap = PER_HOUR[audience], rl = db.collection("rate_limits").doc(`notify_${audience}_${decoded.uid}_${hour}`);
    const okRate = await db.runTransaction(async tx => {
      const s = await tx.get(rl), n = s.exists ? (s.data().count || 0) : 0;
      if (n >= cap) return false;
      tx.set(rl, { count: n + 1, expire_at: admin.firestore.Timestamp.fromMillis(Date.now() + 2 * 3600000) });
      return true;
    });
    if (!okRate) return fail(res, 429, `Batas ${cap} notifikasi per jam tercapai.`);

    let uid = null;
    if (audience === "user") {
      const userId = clean(b.userId, 50);
      if (!userId) return fail(res, 400, "ID anggota wajib diisi.");
      const q = await db.collection("users").where("user_id", "==", userId).limit(1).get();
      if (q.empty) return fail(res, 404, "Anggota tidak ditemukan.");
      uid = q.docs[0].id;
    }
    const tokens = await collectTokens(db, uid);
    const result = tokens.length ? await sendPush(app, tokens, { title, body, url, tag: "absenin-info" }) : { sent: 0, failed: 0, removed: 0 };

    await db.collection("audit_logs").add({
      actor_uid: decoded.uid, actor_id: String(me.data().user_id || ""), actor_role: role, action: "NOTIF_KIRIM",
      target: audience === "user" ? clean(b.userId, 50) : "semua", detail: `${title} · terkirim ${result.sent}`.slice(0, 300),
      created_at: admin.firestore.FieldValue.serverTimestamp()
    }).catch(() => {});
    return res.status(200).json({ ok: true, ...result, devices: tokens.length });
  } catch (err) {
    console.error("notify", err);
    const code = err && String(err.code || "").startsWith("auth/") ? 401 : 500;
    return fail(res, code, code === 401 ? "Sesi login tidak valid. Silakan login ulang." : "Server gagal mengirim notifikasi.");
  }
};
