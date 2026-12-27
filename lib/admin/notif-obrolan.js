// Kirim notifikasi push ke semua perangkat saat ada pesan baru di obrolan. Pengirim tidak dikirimi.
const { getAdminApp, sendPush } = require("../../api/_push.js");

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

    const body = req.body || {};
    const nama = String(body.nama || "Anggota").slice(0, 40);
    const teks = String(body.teks || "").slice(0, 100);

    const snap = await db.collection("push_tokens").limit(1000).get();
    const tokens = snap.docs
      .filter(d => d.data().uid !== decoded.uid)
      .map(d => ({ id: d.id, token: d.data().token, uid: d.data().uid }))
      .filter(t => typeof t.token === "string" && t.token);

    const hasil = await sendPush(app, tokens, {
      title: "Obrolan Umum",
      body: nama + ": " + (teks || "Lampiran"),
      url: "./obrolan.html",
      tag: "obrolan"
    });
    return res.status(200).json(hasil);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal mengirim notifikasi: " + (error.message || "server error") });
  }
};
