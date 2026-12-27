// Menghapus file lampiran obrolan dari Supabase. Pemilik file atau pengurus/sekretaris saja.
const admin = require("firebase-admin");

function getAdminApp() {
  if (admin.apps.length) return admin.app();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON belum diatur.");
  return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
}

const MARKER = "/storage/v1/object/public/obrolan/";

module.exports = async function handler(req, res) {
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
    const auth = app.auth();
    const db = app.firestore();
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return res.status(401).json({ error: "Token login tidak ditemukan." });
    const decoded = await auth.verifyIdToken(header.slice(7));
    const me = await db.collection("users").doc(decoded.uid).get();
    if (!me.exists || String(me.data().status || "") === "NONAKTIF") return res.status(403).json({ error: "Akun tidak aktif." });

    const url = String((req.body || {}).url || "");
    const i = url.indexOf(MARKER);
    if (i < 0) return res.status(400).json({ error: "Link file tidak valid." });
    const path = decodeURIComponent(url.slice(i + MARKER.length)).split("?")[0];
    const role = String(me.data().role || "").toUpperCase();
    const boleh = path.startsWith(decoded.uid + "/") || ["PENGURUS", "SEKRETARIS"].includes(role);
    if (!boleh) return res.status(403).json({ error: "Tidak boleh menghapus file ini." });

    const supabaseUrl = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !key) return res.status(500).json({ error: "Supabase belum diatur di Vercel." });

    const r = await fetch(supabaseUrl + "/storage/v1/object/obrolan/" + path, {
      method: "DELETE",
      headers: { Authorization: "Bearer " + key, apikey: key }
    });
    if (!r.ok && r.status !== 404) return res.status(502).json({ error: "Supabase menolak hapus (" + r.status + ")." });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal menghapus file: " + (error.message || "server error") });
  }
};
