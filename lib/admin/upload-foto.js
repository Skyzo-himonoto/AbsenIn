const admin = require("firebase-admin");
const crypto = require("crypto");

function getAdminApp() {
  if (admin.apps.length) return admin.app();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("server belum diperbarui");
  return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
}

const TIPE = {
  "image/jpeg": { ext: "jpg" },
  "image/png": { ext: "png" },
  "image/webp": { ext: "webp" }
};

module.exports = async function handler(req, res) {
  const allowed = [
    "https://skyzo-himonoto.github.io",
    "https://abseninku.biz.id",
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
    if (!me.exists || String(me.data().status || "") === "NONAKTIF") {
      return res.status(403).json({ error: "Akun tidak aktif." });
    }
    const role = String(me.data().role || "").toUpperCase();
    if (!["PENGURUS", "SEKRETARIS"].includes(role)) {
      return res.status(403).json({ error: "Hanya pengurus" });
    }

    const body = req.body || {};
    const meta = TIPE[String(body.tipe || "")];
    if (!meta) return res.status(400).json({ error: "Foto harus berformat JPG, PNG, atau WebP" });

    const base64 = String(body.data || "");
    if (!base64) return res.status(400).json({ error: "Foto kosong" });
    const buf = Buffer.from(base64, "base64");
    if (!buf.length || buf.length > 3 * 1024 * 1024) {
  return res.status(400).json({ error: "maks 3 MB" });
}

    const supabaseUrl = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !key) return res.status(500).json({ error: "Supabase belum diatur di Vercel." });

    const path = "hot/" + decoded.uid + "/" + crypto.randomUUID() + "." + meta.ext;
    const r = await fetch(supabaseUrl + "/storage/v1/object/obrolan/" + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        apikey: key,
        "Content-Type": String(body.tipe),
        "x-upsert": "false"
      },
      body: buf
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      console.error("upload foto gagal:", r.status, JSON.stringify(j));
      return res.status(502).json({ error: "backend menolak (" + r.status + ")" + (j.message ? ": " + j.message : "") });
    }

    return res.status(200).json({ publicUrl: supabaseUrl + "/storage/v1/object/public/obrolan/" + path });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal mengunggah foto: " + (error.message || "server error") });
  }
};
