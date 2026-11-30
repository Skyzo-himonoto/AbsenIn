// POST /api/izin-notify — dipanggil setelah siswa mengajukan izin/koreksi.
// Mengirim notifikasi ke semua pengurus dan sekretaris. Aman: hanya pemilik izin yang boleh memicu, dan sekali per izin.
const admin = require("firebase-admin");
const { getAdminApp, collectTokens, sendPush } = require("../_push");

module.exports = async function handler(req, res) {
  const allowed = ["https://skyzo-himonoto.github.io", "https://absenin-one.vercel.app"];
  const origin = req.headers.origin;
  res.setHeader("Access-Control-Allow-Origin", allowed.includes(origin) ? origin : allowed[0]);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Vary", "Origin");
  if (req.method === "OPTIONS") return res.status(204).end();
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method tidak diizinkan." });

  try {
    const app = getAdminApp(), db = app.firestore();
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return res.status(401).json({ ok: false, error: "Token tidak ditemukan." });
    const decoded = await app.auth().verifyIdToken(header.slice(7));

    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const izinId = String(body.izinId || "").slice(0, 100);
    if (!izinId) return res.status(400).json({ ok: false, error: "izinId kosong." });

    // Pastikan izin ini milik si pemanggil dan masih Menunggu
    const meSnap = await db.collection("users").doc(decoded.uid).get();
    if (!meSnap.exists) return res.status(403).json({ ok: false, error: "Akun tidak terdaftar." });
    const me = meSnap.data();
    const izin = await db.collection("leave_requests").doc(izinId).get();
    if (!izin.exists) return res.status(404).json({ ok: false, error: "Izin tidak ditemukan." });
    const d = izin.data();
    if (d.user_id !== me.user_id || d.status !== "Menunggu") return res.status(403).json({ ok: false, error: "Tidak diizinkan." });

    // Sekali per izin
    try { await db.collection("rate_limits").doc("izin_notif_" + izinId).create({ expire_at: admin.firestore.Timestamp.fromMillis(Date.now() + 7 * 86400000) }); }
    catch (e) { return res.status(200).json({ ok: true, sent: 0, reason: "Sudah dikirim." }); }

    // Kumpulkan token semua pengurus dan sekretaris
    const staff = await db.collection("users").where("role", "in", ["PENGURUS", "SEKRETARIS"]).get();
    let tokens = [];
    for (const s of staff.docs) tokens = tokens.concat(await collectTokens(db, s.id));
    if (!tokens.length) return res.status(200).json({ ok: true, sent: 0, reason: "Belum ada perangkat pengurus terdaftar." });

    const r = await sendPush(app, tokens, {
      title: "Izin baru: " + String(d.nama || me.nama || "Anggota").slice(0, 40),
      body: String(d.reason || "Pengajuan") + " · " + String(d.date || "").slice(0, 10),
      url: "./dashboard-pengurus.html#izin", tag: "absenin-izin-" + izinId
    });
    return res.status(200).json({ ok: true, sent: r.sent || 0, devices: tokens.length });
  } catch (err) {
    console.error("izin-notify:", err.message);
    return res.status(500).json({ ok: false, error: "Gagal mengirim notifikasi." });
  }
};
