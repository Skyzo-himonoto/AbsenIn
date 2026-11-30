// POST /api/admin/set-status — aktifkan / nonaktifkan akun (hanya PENGURUS). Menonaktifkan juga mematikan login Firebase Auth
// dan mencabut sesi yang masih berjalan. Tidak bisa menonaktifkan akun sendiri atau pengurus aktif yang terakhir.
const admin = require("firebase-admin");
const { applyCors } = require("../_cors");
const { getAdminApp } = require("../_push");
const fail = (res, code, error) => res.status(code).json({ ok: false, error });

module.exports = async function handler(req, res) {
  applyCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return fail(res, 405, "Method tidak diizinkan.");
  try {
    const app = getAdminApp(), db = app.firestore(), auth = app.auth();
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return fail(res, 401, "Token login tidak ditemukan.");
    const decoded = await auth.verifyIdToken(header.slice(7));
    const me = await db.collection("users").doc(decoded.uid).get();
    if (!me.exists || String(me.data().role || "").toUpperCase() !== "PENGURUS") return fail(res, 403, "Hanya pengurus yang boleh mengubah status akun.");

    const b = req.body || {};
    const userId = String(b.userId || "").trim().toUpperCase(), status = String(b.status || "").toUpperCase();
    if (!/^[A-Z0-9_-]{2,50}$/.test(userId)) return fail(res, 400, "ID akun tidak valid.");
    if (!["AKTIF", "NONAKTIF"].includes(status)) return fail(res, 400, "Status harus AKTIF atau NONAKTIF.");

    const q = await db.collection("users").where("user_id", "==", userId).limit(1).get();
    if (q.empty) return fail(res, 404, "Akun tidak ditemukan.");
    const target = q.docs[0], t = target.data(), off = status === "NONAKTIF";
    if (off && target.id === decoded.uid) return fail(res, 400, "Kamu tidak bisa menonaktifkan akunmu sendiri.");
    if (off && String(t.role || "").toUpperCase() === "PENGURUS") {
      const chiefs = await db.collection("users").where("role", "==", "PENGURUS").get();
      if (!chiefs.docs.some(d => d.id !== target.id && String(d.data().status || "AKTIF").toUpperCase() !== "NONAKTIF"))
        return fail(res, 409, "Tidak bisa menonaktifkan pengurus aktif yang terakhir.");
    }

    await auth.updateUser(target.id, { disabled: off });
    try { await target.ref.update({ status }); }
    catch (e) { await auth.updateUser(target.id, { disabled: String(t.status || "AKTIF").toUpperCase() === "NONAKTIF" }).catch(() => {}); throw e; }
    if (off) await auth.revokeRefreshTokens(target.id).catch(() => {});

    await db.collection("audit_logs").add({
      actor_uid: decoded.uid, actor_id: String(me.data().user_id || ""), actor_role: "PENGURUS", action: "STATUS_AKUN",
      target: userId, detail: status, created_at: admin.firestore.FieldValue.serverTimestamp()
    }).catch(() => {});
    return res.status(200).json({ ok: true, userId, status });
  } catch (err) {
    console.error("set-status", err);
    const code = err && String(err.code || "").startsWith("auth/") ? 401 : 500;
    return fail(res, code, code === 401 ? "Sesi login tidak valid. Silakan login ulang." : "Server gagal mengubah status akun.");
  }
};
