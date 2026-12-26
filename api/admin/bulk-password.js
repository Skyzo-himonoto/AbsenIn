// Password baru untuk banyak anggota sekaligus. Siswa: pengurus & sekretaris. Sekretaris: hanya siswa.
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

const ALFABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
function buatPassword() {
  const c = require("crypto");
  let s = "";
  for (let i = 0; i < 10; i++) s += ALFABET[c.randomInt(ALFABET.length)];
  return s;
}
const BATAS = 150;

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

    const scope = String((req.body || {}).scope || "siswa");
    if (!["siswa", "siswa-sekretaris"].includes(scope)) return res.status(400).json({ error: "Pilihan tidak dikenal." });
    if (scope === "siswa-sekretaris" && caller.role !== "PENGURUS") {
      return res.status(403).json({ error: "Hanya pengurus yang boleh mengubah password sekretaris." });
    }
    const roles = scope === "siswa-sekretaris" ? ["SISWA", "SEKRETARIS"] : ["SISWA"];

    const snap = await db.collection("users").where("role", "in", roles).get();
    const kandidat = snap.docs.filter(d => d.id !== caller.uid && String(d.data().status || "") !== "NONAKTIF");
    if (kandidat.length > BATAS) {
      return res.status(400).json({ error: `Maksimal ${BATAS} akun sekali proses. Jumlah sekarang ${kandidat.length}.` });
    }

    const results = [];
    let gagal = 0;
    for (const d of kandidat) {
      const data = d.data();
      const row = { user_id: data.user_id || "", nama: data.nama || "", kelas: data.kelas || "", role: data.role || "" };
      try {
        const pw = buatPassword();
        await auth.updateUser(d.id, { password: pw });
        await d.ref.update({ must_change_password: true });
        await auth.revokeRefreshTokens(d.id);
        results.push({ ...row, password: pw, status: "BERHASIL" });
      } catch (e) {
        gagal++;
        results.push({ ...row, password: "", status: "GAGAL: " + (e.message || "") });
      }
    }

    await db.collection("audit_logs").add({
      actor_uid: caller.uid, actor_id: String(caller.me.user_id || ""), actor_role: caller.role,
      action: "BULK_RESET_PASSWORD", target: scope,
      detail: `berhasil ${results.length - gagal}, gagal ${gagal}`,
      created_at: admin.firestore.FieldValue.serverTimestamp()
    }).catch(() => {});

    return res.status(200).json({ ok: true, count: results.length, gagal, results });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal memproses password: " + (error.message || "server error") });
  }
};
