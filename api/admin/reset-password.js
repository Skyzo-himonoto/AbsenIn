const admin = require("firebase-admin");

function getAdminApp() {
  if (admin.apps.length) return admin.app();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON belum diatur di Vercel Environment Variables.");
  }
  return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
}

module.exports = async function handler(req, res) {
  const allowed = [
    "https://skyzo-himonoto.github.io",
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
    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Token login tidak ditemukan." });
    }
    const decoded = await auth.verifyIdToken(header.slice(7));
    const adminDoc = await db.collection("users").doc(decoded.uid).get();
    const callerRole = adminDoc.exists ? String(adminDoc.data().role || "").toUpperCase() : "";
    if (!["PENGURUS", "SEKRETARIS"].includes(callerRole)) {
      return res.status(403).json({ error: "Hanya pengurus atau sekretaris yang boleh mereset password." });
    }

    const body = req.body || {};
    const userId = String(body.userId || "").trim().toUpperCase();
    const password = String(body.password || "");
    if (!/^[A-Z0-9_-]{2,50}$/.test(userId) || password.length < 8) {
      return res.status(400).json({ error: "ID tidak valid atau password kurang dari 8 karakter." });
    }

    const found = await db.collection("users").where("user_id", "==", userId).limit(1).get();
    if (found.empty) return res.status(404).json({ error: "Anggota tidak ditemukan." });
    const target = found.docs[0];
    const targetRole = String(target.data().role || "").toUpperCase();
    if (targetRole !== "SISWA" && !(targetRole === "SEKRETARIS" && callerRole === "PENGURUS")) {
      return res.status(403).json({ error: "Password akun ini tidak bisa direset di sini." });
    }

    await auth.updateUser(target.id, { password });
    await target.ref.update({ must_change_password: true }); // anggota wajib membuat password sendiri saat masuk berikutnya
    await auth.revokeRefreshTokens(target.id); // paksa keluar dari perangkat lama

    await db.collection("audit_logs").add({ actor_uid: decoded.uid, actor_id: String(adminDoc.data().user_id || ""), actor_role: callerRole, action: "RESET_PASSWORD", target: userId, detail: "", created_at: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
    return res.status(200).json({ ok: true, userId, message: "Password berhasil diganti." });
  } catch (error) {
    console.error("reset-password:", error);
    return res.status(500).json({ error: error.message || "Terjadi kesalahan backend.", code: error.code || "backend/error" });
  }
};
