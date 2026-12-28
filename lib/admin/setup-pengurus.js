// Wizard pengurus pertama. Hanya bisa membuat pengurus kalau belum ada satu pun pengurus,
// dan wajib memakai token rahasia SETUP_TOKEN dari Vercel.
const crypto = require("crypto");
const admin = require("firebase-admin");
const { getAdminApp } = require("../../api/_push.js");

function sameToken(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method tidak diizinkan." });
  try {
    const app = getAdminApp();
    const db = app.firestore();
    const body = req.body || {};
    const cek = await db.collection("users").where("role", "==", "PENGURUS").limit(1).get();
    const perlu = cek.empty;

    if (body.action === "setup-status") return res.status(200).json({ perlu });

    const secret = process.env.SETUP_TOKEN;
    if (!secret) return res.status(500).json({ error: "SETUP_TOKEN belum diatur di Vercel." });
    if (!sameToken(body.token || "", secret)) return res.status(403).json({ error: "Token setup salah." });
    if (!perlu) return res.status(409).json({ error: "Sudah ada pengurus. Halaman setup tidak dipakai lagi." });

    const userId = String(body.userId || "").trim();
    const nama = String(body.nama || "").trim().slice(0, 60);
    const password = String(body.password || "");
    if (!/^[A-Za-z0-9_-]{3,30}$/.test(userId)) return res.status(400).json({ error: "ID hanya huruf, angka, _ atau -, 3 sampai 30 karakter." });
    if (!nama) return res.status(400).json({ error: "Nama wajib diisi." });
    if (password.length < 8) return res.status(400).json({ error: "Password minimal 8 karakter." });

    const email = `${userId.toLowerCase()}@absenin.local`;
    let created = null;
    try {
      created = await app.auth().createUser({ email, password, displayName: nama, disabled: false });
      await db.collection("users").doc(created.uid).set({
        user_id: userId,
        nama,
        role: "PENGURUS",
        kelas: "",
        created_at: admin.firestore.FieldValue.serverTimestamp(),
        status: "AKTIF"
      });
    } catch (e) {
      if (created) await app.auth().deleteUser(created.uid).catch(() => {});
      return res.status(400).json({ error: "Gagal membuat pengurus: " + (e.message || "error") });
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal setup: " + (error.message || "server error") });
  }
}

module.exports = handler;
