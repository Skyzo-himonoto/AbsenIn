// POST /api/sync-izin — rekap izin ke tab `leavesizin` di Google Sheets. Body: { id } = ID dokumen di koleksi leave_requests.
// Dipanggil browser setelah siswa mengajukan izin (baris baru) dan setelah pengurus/sekretaris menyetujui/menolak (status diperbarui).
// Isi baris selalu dibaca dari Firestore, bukan dari browser. Idempotent: panggilan ganda tidak membuat baris ganda.
// Pemanggil harus pemilik izin itu sendiri atau PENGURUS/SEKRETARIS. Best effort: gagal di Sheets tidak mengubah data di Firestore.
const admin = require("firebase-admin");
const { applyCors } = require("./_cors");
const { getAdminApp } = require("./_push");
const { appendRowGetRow, readRange, writeRange, tabIzin, safeText } = require("./_sheets");
const fail = (res, code, error) => res.status(code).json({ ok: false, error });
const pad = n => String(n).padStart(2, "0");

const wibStamp = ts => {
  const d = new Date((ts && ts.toDate ? ts.toDate() : new Date()).getTime() + 7 * 3600000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
};
// Kolom: Timestamp, User_ID, NAMA, Jenis (Izin / Sakit), Alasan, Bukti_URL, Status_Approval
function buildRow(d) {
  const reason = String(d.reason || ""), detail = String(d.detail || "");
  const jenis = reason === "Sakit" ? "Sakit" : "Izin";
  const alasan = `Untuk ${d.date}: ${reason}${detail ? " - " + detail : ""}`;
  return [wibStamp(d.created_at), safeText(d.user_id), safeText(d.nama), jenis, safeText(alasan), "", String(d.status || "Menunggu")];
}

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
    const id = String((req.body || {}).id || "");
    if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return fail(res, 400, "ID izin tidak valid.");

    const me = await db.collection("users").doc(decoded.uid).get();
    if (!me.exists) return fail(res, 403, "Profil tidak ditemukan.");
    const role = String(me.data().role || "").toUpperCase(), myId = String(me.data().user_id || "");

    // Klaim dalam transaksi supaya dua panggilan bersamaan tidak membuat baris ganda.
    const ref = db.collection("leave_requests").doc(id);
    const claim = await db.runTransaction(async t => {
      const s = await t.get(ref);
      if (!s.exists) return { code: 404 };
      const d = s.data();
      if (!(role === "PENGURUS" || role === "SEKRETARIS" || d.user_id === myId)) return { code: 403 };
      if (d.sheet_row === undefined) { t.update(ref, { sheet_row: -1 }); return { mode: "append", d }; }
      return { mode: d.sheet_row > 0 ? "update" : "busy", d, row: d.sheet_row };
    });
    if (claim.code === 404) return fail(res, 404, "Izin tidak ditemukan.");
    if (claim.code === 403) return fail(res, 403, "Bukan izin milikmu.");
    if (claim.mode === "busy") return res.status(200).json({ ok: true, skipped: "sedang diproses" });

    const tab = tabIzin();
    if (claim.mode === "append") {
      const r = await appendRowGetRow(tab, buildRow(claim.d));
      if (r.ok) { await ref.update({ sheet_row: r.row }); return res.status(200).json({ ok: true, row: r.row }); }
      await ref.update({ sheet_row: admin.firestore.FieldValue.delete() }).catch(() => {}); // lepas klaim agar bisa dicoba lagi
      if (!r.skipped) await db.collection("system_logs").add({ user_id: String(claim.d.user_id || ""), timestamp: admin.firestore.FieldValue.serverTimestamp(), action_type: "SHEETS_SYNC_FAIL", detail: "izin: " + r.error }).catch(() => {});
      return res.status(200).json({ ok: false, skipped: Boolean(r.skipped) });
    }

    // Sudah ada barisnya: perbarui kolom Status_Approval (G), hanya jika baris itu memang milik izin ini.
    const row = claim.row, cur = await readRange(tab, `B${row}`);
    if (!cur.ok) { if (!cur.skipped) await db.collection("system_logs").add({ user_id: String(claim.d.user_id || ""), timestamp: admin.firestore.FieldValue.serverTimestamp(), action_type: "SHEETS_SYNC_FAIL", detail: "izin: " + cur.error }).catch(() => {}); return res.status(200).json({ ok: false }); }
    const idCell = cur.values[0] && cur.values[0][0];
    if (idCell !== claim.d.user_id) return res.status(200).json({ ok: false, skipped: "baris di sheet tidak cocok (sudah digeser atau diubah)" });
    const w = await writeRange(tab, `G${row}`, [[String(claim.d.status || "Menunggu")]]);
    if (!w.ok && !w.skipped) await db.collection("system_logs").add({ user_id: String(claim.d.user_id || ""), timestamp: admin.firestore.FieldValue.serverTimestamp(), action_type: "SHEETS_SYNC_FAIL", detail: "izin: " + w.error }).catch(() => {});
    return res.status(200).json({ ok: w.ok, row });
  } catch (err) {
    console.error("sync-izin", err);
    const code = err && String(err.code || "").startsWith("auth/") ? 401 : 500;
    return fail(res, code, code === 401 ? "Sesi login tidak valid. Silakan login ulang." : "Server gagal menyinkronkan izin.");
  }
};
