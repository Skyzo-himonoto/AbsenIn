// GET /api/cron/reminder — dipanggil Vercel Cron tiap hari. Mengingatkan semua anggota soal pengumuman/kegiatan BESOK.
// Aman: wajib header Authorization: Bearer $CRON_SECRET (Vercel mengirimnya otomatis bila env CRON_SECRET diatur).
const admin = require("firebase-admin");
const { getAdminApp, collectTokens, sendPush } = require("../_push");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(500).json({ ok: false, error: "CRON_SECRET belum diatur di Vercel." });
  if ((req.headers.authorization || "") !== `Bearer ${secret}`) return res.status(401).json({ ok: false, error: "Tidak diizinkan." });
  try {
    const app = getAdminApp(), db = app.firestore();
    const tomorrow = new Date(Date.now() + 7 * 3600000 + 86400000).toISOString().slice(0, 10);
    const snap = await db.collection("announcements").where("date", "==", tomorrow).limit(3).get();
    if (snap.empty) return res.status(200).json({ ok: true, sent: 0, reason: "Tidak ada kegiatan besok." });
    try { await db.collection("rate_limits").doc(`reminder_${tomorrow}`).create({ expire_at: admin.firestore.Timestamp.fromMillis(Date.now() + 3 * 86400000) }); }
    catch (e) { return res.status(200).json({ ok: true, sent: 0, reason: "Pengingat hari ini sudah dikirim." }); }
    const tokens = await collectTokens(db, null);
    let sent = 0;
    for (const d of snap.docs) {
      const a = d.data();
      const r = tokens.length ? await sendPush(app, tokens, {
        title: ("Besok: " + String(a.title || "Kegiatan Robotik")).slice(0, 80),
        body: String(a.body || "Jangan lupa hadir dan absen ya.").slice(0, 120),
        url: "./dashboard-siswa.html", tag: "absenin-reminder"
      }) : { sent: 0 };
      sent += r.sent;
    }
    return res.status(200).json({ ok: true, sent, announcements: snap.size, devices: tokens.length });
  } catch (err) {
    console.error("reminder", err);
    return res.status(500).json({ ok: false, error: "Gagal mengirim pengingat." });
  }
};
