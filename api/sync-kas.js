// POST /api/sync-kas — rekap pembayaran kas ke tab `kas` di Google Sheets. Body: { id } = ID dokumen kas_payments (`<user_id>_<YYYY-MM>`).
// Hanya PENGURUS (satu-satunya yang boleh menulis kas di Firestore). Satu baris per anggota per bulan:
// baris yang sudah ada (User_ID + bulan di kolom Minggu_Ke) diperbarui, bukan ditambah.
// Kolom: Timestamp (WIB, waktu pertama dicatat), User_ID, NAMA, Minggu_Ke (berisi nama bulan), Jumlah, Status (lunas/nunggak).
// Best effort: gagal di Sheets tidak mengubah data di Firestore.
const admin = require("firebase-admin");
const { applyCors } = require("./_cors");
const { getAdminApp } = require("./_push");
const { appendRowGetRow, readRange, writeRange, tabKas, safeText } = require("./_sheets");
const fail = (res, code, error) => res.status(code).json({ ok: false, error });
const pad = n => String(n).padStart(2, "0");
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const monthLabel = ym => { const [y, m] = ym.split("-").map(Number); return `${BULAN[m - 1]} ${y}`; };
const statusSheet = st => (String(st || "") === "Lunas" ? "lunas" : "nunggak");
const wibStamp = ts => {
  const d = new Date((ts && ts.toDate ? ts.toDate() : new Date()).getTime() + 7 * 3600000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
};
const logFail = (db, userId, detail) => db.collection("system_logs").add({ user_id: userId, timestamp: admin.firestore.FieldValue.serverTimestamp(), action_type: "SHEETS_SYNC_FAIL", detail: "kas: " + detail }).catch(() => {});

module.exports = async function handler(req, res) {
  applyCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return fail(res, 405, "Method tidak diizinkan.");
  try {
    const app = getAdminApp(), db = app.firestore();
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return fail(res, 401, "Token login tidak ditemukan.");
    const decoded = await app.auth().verifyIdToken(header.slice(7));
    const me = await db.collection("users").doc(decoded.uid).get();
    if (!me.exists || String(me.data().role || "").toUpperCase() !== "PENGURUS") return fail(res, 403, "Hanya pengurus yang bisa merekap kas.");

    const id = String((req.body || {}).id || "");
    if (!/^[A-Za-z0-9_-]{4,60}_\d{4}-\d{2}$/.test(id)) return fail(res, 400, "ID kas tidak valid.");
    const snap = await db.collection("kas_payments").doc(id).get();
    if (!snap.exists) return fail(res, 404, "Data kas tidak ditemukan.");
    const d = snap.data(), ym = String(d.month || "");
    const userId = String(d.user_id || "");
    if (!/^\d{4}-\d{2}$/.test(ym) || id !== `${userId}_${ym}`) return fail(res, 400, "Data kas tidak konsisten.");

    const label = monthLabel(ym);
    const tab = tabKas();
    const amount = Number(d.amount) || 0, status = statusSheet(d.status);

    const cur = await readRange(tab, "A1:F");
    if (!cur.ok) { if (!cur.skipped) await logFail(db, userId, cur.error); return res.status(200).json({ ok: false, skipped: Boolean(cur.skipped) }); }
    // Baris 1 adalah judul. Cocokkan User_ID (kolom B) dan bulan (kolom D).
    // Apostrof pembuka (penanda teks) kadang ikut terbaca; buang saat mencocokkan.
    const norm = v => String(v || "").trim().replace(/^'/, "").trim();
    const idx = cur.values.findIndex((r, i) => i > 0 && norm(r && r[1]) === userId && norm(r && r[3]) === label);

    if (idx > 0) {
      const row = idx + 1;
      // Perbarui Jumlah dan Status saja; waktu pertama pencatatan tetap.
      const w = await writeRange(tab, `E${row}:F${row}`, [[amount, status]]);
      if (!w.ok && !w.skipped) await logFail(db, userId, w.error);
      return res.status(200).json({ ok: w.ok, row, mode: "update" });
    }

    const stamp = wibStamp(d.updated_at);
    const r = await appendRowGetRow(tab, [stamp, safeText(userId), safeText(d.nama), "'" + label, amount, status]);
    if (!r.ok && !r.skipped) await logFail(db, userId, r.error);
    return res.status(200).json({ ok: r.ok, row: r.row || null, mode: "append", skipped: r.skipped || undefined });
  } catch (err) {
    console.error("sync-kas", err);
    const code = err && String(err.code || "").startsWith("auth/") ? 401 : 500;
    return fail(res, code, code === 401 ? "Sesi login tidak valid. Silakan login ulang." : "Server gagal menyinkronkan kas.");
  }
};
