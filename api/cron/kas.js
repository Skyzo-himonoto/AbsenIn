// GET /api/cron/kas — pengingat kas menunggak (Vercel Cron, tiap Senin 08.00 WIB). Pesan PRIBADI per anggota.
// Aturan: cek bulan ini dan 2 bulan sebelumnya (mulai bulan akun dibuat). Diingatkan jika ada bulan lalu yang belum Lunas,
// atau bulan ini belum Lunas dan tanggal sudah >= 15. Wajib header Authorization: Bearer $CRON_SECRET.
const admin = require("firebase-admin");
const { getAdminApp, sendPush } = require("../_push");

const ym = d => d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(500).json({ ok: false, error: "CRON_SECRET belum diatur di Vercel." });
  if ((req.headers.authorization || "") !== `Bearer ${secret}`) return res.status(401).json({ ok: false, error: "Tidak diizinkan." });
  try {
    const app = getAdminApp(), db = app.firestore();
    const wib = new Date(Date.now() + 7 * 3600000), today = wib.toISOString().slice(0, 10), day = wib.getUTCDate();
    try { await db.collection("rate_limits").doc(`kasremind_${today}`).create({ expire_at: admin.firestore.Timestamp.fromMillis(Date.now() + 3 * 86400000) }); }
    catch (e) { return res.status(200).json({ ok: true, reminded: 0, reason: "Pengingat kas hari ini sudah dikirim." }); }

    const months = [0, 1, 2].map(i => ym(new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth() - i, 1)))); // [bulan ini, -1, -2]
    const snap = await db.collection("push_tokens").limit(1000).get();
    const byUid = {};
    snap.docs.forEach(d => { const t = d.data(); if (t.uid && typeof t.token === "string") (byUid[t.uid] = byUid[t.uid] || []).push({ id: d.id, token: t.token }); });
    const uids = Object.keys(byUid).slice(0, 500);
    if (!uids.length) return res.status(200).json({ ok: true, reminded: 0, checked: 0 });

    const userSnaps = await db.getAll(...uids.map(u => db.collection("users").doc(u)));
    const students = [];
    userSnaps.forEach((s, i) => {
      if (!s.exists) return;
      const u = s.data();
      if (String(u.role || "").toUpperCase() !== "SISWA" || String(u.status || "AKTIF").toUpperCase() === "NONAKTIF" || !u.user_id) return;
      const created = u.created_at && u.created_at.toDate ? ym(u.created_at.toDate()) : "0000-00";
      students.push({ uid: uids[i], userId: u.user_id, from: created });
    });

    let reminded = 0;
    for (const s of students) {
      const need = months.filter(m => m >= s.from);
      if (!need.length) continue;
      const snaps = await db.getAll(...need.map(m => db.collection("kas_payments").doc(`${s.userId}_${m}`)));
      const paid = {}; snaps.forEach((k, i) => { paid[need[i]] = k.exists && k.data().status === "Lunas"; });
      const unpaidPrev = need.filter(m => m !== months[0] && !paid[m]).length;
      const unpaidCur = need.includes(months[0]) && !paid[months[0]] && day >= 15 ? 1 : 0;
      const n = unpaidPrev + unpaidCur;
      if (n < 1) continue;
      const r = await sendPush(app, byUid[s.uid], { title: "Pengingat kas", body: `Kamu menunggak kas ${n} bulan ❤️ Yuk dilunasi ke bendahara.`, url: "./dashboard-siswa.html", tag: "absenin-kas" });
      if (r.sent > 0) reminded++;
    }
    return res.status(200).json({ ok: true, reminded, checked: students.length });
  } catch (err) {
    console.error("kas-reminder", err);
    return res.status(500).json({ ok: false, error: "Gagal mengirim pengingat kas." });
  }
};
