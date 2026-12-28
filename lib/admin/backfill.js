// Backfill: memasukkan data lama (izin, kas, kehadiran) ke Google Sheets secara bertahap.
// Memakai ulang endpoint sync yang sudah ada, jadi format barisnya sama. Tiap pemanggilan memproses BATCH data.
const { getAdminApp } = require("../../api/_push.js");
const { syncKehadiranDoc } = require("./sync-kehadiran.js");

const BATCH = 8;

async function post(url, authz, body) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: authz },
    body: JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok && j.ok !== false, ...j };
}

async function handler(req, res) {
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
    const db = app.firestore();
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return res.status(401).json({ error: "Token login tidak ditemukan." });
    const decoded = await app.auth().verifyIdToken(header.slice(7));
    const me = await db.collection("users").doc(decoded.uid).get();
    if (!me.exists || !["PENGURUS", "SEKRETARIS"].includes(String(me.data().role || ""))) {
      return res.status(403).json({ error: "Hanya pengurus atau sekretaris." });
    }

    // Kumpulkan yang belum masuk Sheets.
    const pending = [];
    (await db.collection("leave_requests").limit(500).get()).docs.forEach(d => {
      if (!d.data().sheet_row) pending.push({ tipe: "izin", id: d.id });
    });
    (await db.collection("kas_payments").limit(500).get()).docs.forEach(d => {
      if (!d.data().sheet_backfill) pending.push({ tipe: "kas", id: d.id });
    });
    (await db.collection("attendances").limit(500).get()).docs.forEach(d => {
      if (!d.data().sheet_row) pending.push({ tipe: "kehadiran", id: d.id });
    });

    const base = "https://" + req.headers.host;
    const batch = pending.slice(0, BATCH);
    let berhasil = 0, gagal = 0;
    for (const p of batch) {
      try {
        if (p.tipe === "izin") {
          const r = await post(base + "/api/sync-izin", header, { id: p.id });
          r.ok ? berhasil++ : gagal++;
        } else if (p.tipe === "kas") {
          const r = await post(base + "/api/sync-kas", header, { id: p.id });
          if (r.ok) {
            await db.collection("kas_payments").doc(p.id).update({ sheet_backfill: true });
            berhasil++;
          } else gagal++;
        } else {
          const r = await syncKehadiranDoc(db, p.id);
          r.ok ? berhasil++ : gagal++;
        }
      } catch (e) {
        console.error("backfill", p, e);
        gagal++;
      }
    }
    return res.status(200).json({
      ok: true,
      diproses: batch.length,
      berhasil,
      gagal,
      sisa: pending.length - batch.length
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal backfill: " + (error.message || "server error") });
  }
}

module.exports = handler;
