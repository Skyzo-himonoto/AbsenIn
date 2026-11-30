// Pembantu notifikasi push (awalan _ = bukan endpoint). Dipakai api/admin/notify.js dan api/cron/reminder.js.
const admin = require("firebase-admin");
const DEAD = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token"]);

function getAdminApp() {
  if (admin.apps.length) return admin.app();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON belum diatur di Vercel Environment Variables.");
  return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
}
async function collectTokens(db, uid) {
  const col = db.collection("push_tokens");
  const snap = uid ? await col.where("uid", "==", uid).get() : await col.limit(1000).get();
  return snap.docs.map(d => ({ id: d.id, token: d.data().token })).filter(t => typeof t.token === "string" && t.token);
}
// Pesan data-only: tampilan notifikasi diatur sw.js. Token mati dibersihkan otomatis.
async function sendPush(app, tokenDocs, { title, body, url, tag }) {
  const db = app.firestore(), messaging = app.messaging();
  let sent = 0, failed = 0; const dead = [];
  for (let i = 0; i < tokenDocs.length; i += 500) {
    const part = tokenDocs.slice(i, i + 500);
    const r = await messaging.sendEachForMulticast({
      tokens: part.map(t => t.token),
      data: { title, body, url, tag: tag || "absenin" },
      webpush: { headers: { Urgency: "high", TTL: "86400" } }
    });
    r.responses.forEach((x, k) => { if (x.success) sent++; else { failed++; if (x.error && DEAD.has(x.error.code)) dead.push(part[k].id); } });
  }
  await Promise.all(dead.map(id => db.collection("push_tokens").doc(id).delete().catch(() => {})));
  return { sent, failed, removed: dead.length };
}
module.exports = { getAdminApp, collectTokens, sendPush };
