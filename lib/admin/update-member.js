// Edit data anggota: nama, kelas, dan (opsional) password baru. Aturan peran sama dengan reset password.
const admin = require("firebase-admin");

function getAdminApp() {
  if (admin.apps.length) return admin.app();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON belum diatur di Vercel Environment Variables.");
  return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
}

async function callerRole(auth, db, req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return { error: 401, msg: "Token login tidak ditemukan." };
  const decoded = await auth.verifyIdToken(header.slice(7));
  const me = await db.collection("users").doc(decoded.uid).get();
  const role = me.exists ? String(me.data().role || "").toUpperCase() : "";
  if (!["PENGURUS", "SEKRETARIS"].includes(role)) return { error: 403, msg: "Hanya pengurus atau sekretaris yang boleh melakukan ini." };
  return { uid: decoded.uid, role, me: me.data() };
}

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
    const caller = await callerRole(auth, db, req);
    if (caller.error) return res.status(caller.error).json({ error: caller.msg });

    const body = req.body || {};
    const userId = String(body.userId || "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{2,50}$/.test(userId)) return res.status(400).json({ error: "ID tidak valid." });

    const updates = {};
    if (body.nama !== undefined) {
      const nama = String(body.nama).trim();
      if (!nama || nama.length > 100) return res.status(400).json({ error: "Nama wajib diisi (maks 100 karakter)." });
      updates.nama = nama;
    }
    if (body.kelas !== undefined) {
      const kelas = String(body.kelas).trim();
      if (kelas.length > 50) return res.status(400).json({ error: "Kelas/divisi maks 50 karakter." });
      updates.kelas = kelas;
    }
    const password = body.password ? String(body.password) : "";
    if (password && password.length < 8) return res.status(400).json({ error: "Password minimal 8 karakter." });
    if (!Object.keys(updates).length && !password) return res.status(400).json({ error: "Tidak ada perubahan yang diisi." });

    const found = await db.collection("users").where("user_id", "==", userId).limit(1).get();
    if (found.empty) return res.status(404).json({ error: "Anggota tidak ditemukan." });
    const target = found.docs[0];
    const targetRole = String(target.data().role || "").toUpperCase();
    if (targetRole !== "SISWA" && !(targetRole === "SEKRETARIS" && caller.role === "PENGURUS")) {
      return res.status(403).json({ error: "Data akun ini tidak bisa diubah di sini." });
    }

    if (updates.nama) await auth.updateUser(target.id, { displayName: updates.nama });
    if (password) {
      await auth.updateUser(target.id, { password });
      updates.must_change_password = true; // anggota wajib membuat password sendiri saat masuk berikutnya
      await auth.revokeRefreshTokens(target.id);
    }
    await target.ref.update(updates);

    await db.collection("audit_logs").add({
      actor_uid: caller.uid, actor_id: String(caller.me.user_id || ""), actor_role: caller.role,
      action: "UPDATE_MEMBER", target: userId,
      detail: Object.keys(updates).filter(k => k !== "must_change_password").concat(password ? ["password"] : []).join(","),
      created_at: admin.firestore.FieldValue.serverTimestamp()
    }).catch(() => {});

    return res.status(200).json({ ok: true, userId, message: "Data anggota berhasil diperbarui." });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal memperbarui data anggota: " + (error.message || "server error") });
  }
};
