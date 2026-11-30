// Pembantu Google Sheets (awalan _ = bukan endpoint). Dipakai api/attend.js (rekap absen) dan api/sync-izin.js (rekap izin).
// Tanpa dependensi tambahan: token akun layanan dibuat sendiri (JWT RS256) dari FIREBASE_SERVICE_ACCOUNT_JSON yang sudah ada.
// Syarat: Google Sheets API aktif di project, spreadsheet dibagikan ke client_email akun layanan (Editor), env SPREADSHEET_ID terisi.
// Sinkronisasi bersifat "best effort": kalau gagal, data tetap tersimpan di Firestore.
const crypto = require("crypto");

const SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const TIMEOUT_MS = 4000;
let cached = { token: "", exp: 0 };

const b64url = v => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");

async function getToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  if (cached.token && cached.exp - 60 > now) return cached.token;
  const uri = sa.token_uri || "https://oauth2.googleapis.com/token";
  const unsigned = b64url({ alg: "RS256", typ: "JWT" }) + "." + b64url({ iss: sa.client_email, scope: SCOPE, aud: uri, iat: now, exp: now + 3600 });
  const sig = crypto.createSign("RSA-SHA256").update(unsigned).sign(sa.private_key).toString("base64url");
  const res = await fetch(uri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: unsigned + "." + sig }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new Error("Token Google gagal: " + (j.error_description || j.error || res.status));
  cached = { token: j.access_token, exp: now + (Number(j.expires_in) || 3600) };
  return cached.token;
}

const enabled = () => Boolean(process.env.SPREADSHEET_ID && process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
const rangeOf = (tab, a1) => encodeURIComponent(`'${tab.replace(/'/g, "''")}'!${a1}`);

// Satu panggilan ke Sheets API v4. Melempar Error("Sheets <kode>: <pesan>") bila ditolak.
async function call(method, pathAndQuery, body) {
  const token = await getToken(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(process.env.SPREADSHEET_ID)}/values/${pathAndQuery}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Sheets ${res.status}: ${(j.error && j.error.message) || "gagal"}`);
  return j;
}
const errText = err => String((err && err.message) || err).slice(0, 200);

// Teks dari pengguna tidak boleh dibaca Sheets sebagai rumus (=, +, -, @ di awal): beri apostrof di depan.
const safeText = v => { const s = String(v ?? ""); return /^[=+\-@]/.test(s) ? "'" + s : s; };

// Menambah satu baris di bawah data terakhir pada tab `tab`. Mengembalikan { ok } atau { skipped } atau { ok:false, error }.
async function appendRow(tab, values) {
  if (!enabled()) return { ok: false, skipped: true };
  try {
    await call("POST", `${rangeOf(tab, "A:Z")}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, { values: [values] });
    return { ok: true };
  } catch (err) { return { ok: false, error: errText(err) }; }
}

// Seperti appendRow, tetapi mengembalikan juga nomor baris yang terisi: { ok, row }.
async function appendRowGetRow(tab, values) {
  if (!enabled()) return { ok: false, skipped: true };
  try {
    const j = await call("POST", `${rangeOf(tab, "A:Z")}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, { values: [values] });
    const m = /!(?:[A-Z]+)(\d+)(?::[A-Z]+\d+)?$/.exec(String(j.updates && j.updates.updatedRange || ""));
    if (!m) throw new Error("Nomor baris hasil tambah tidak terbaca.");
    return { ok: true, row: Number(m[1]) };
  } catch (err) { return { ok: false, error: errText(err) }; }
}

// Membaca nilai (teks) satu rentang, mis. readRange(tab, "B60"). Mengembalikan { ok, values } (array baris).
async function readRange(tab, a1) {
  if (!enabled()) return { ok: false, skipped: true };
  try {
    const j = await call("GET", rangeOf(tab, a1));
    return { ok: true, values: j.values || [] };
  } catch (err) { return { ok: false, error: errText(err) }; }
}

// Menulis nilai ke satu rentang, mis. writeRange(tab, "G60", [["Disetujui"]]).
async function writeRange(tab, a1, values) {
  if (!enabled()) return { ok: false, skipped: true };
  try {
    await call("PUT", `${rangeOf(tab, a1)}?valueInputOption=USER_ENTERED`, { values });
    return { ok: true };
  } catch (err) { return { ok: false, error: errText(err) }; }
}

// Nama tab bisa diganti lewat env. Bawaan memakai nama persis di spreadsheet (tab kehadiran ada spasi di akhir).
const tabKehadiran = () => process.env.SHEET_TAB_KEHADIRAN || "status kehadiran ";
const tabIzin = () => process.env.SHEET_TAB_IZIN || "leavesizin";
const tabKas = () => process.env.SHEET_TAB_KAS || "kas";
// Kolom kehadiran: Timestamp, User_ID, NAMA, Status (HADIR / TERLAMBAT), Distance_Meters, Status_GPS, Metode
const appendAttendanceRow = row => appendRow(tabKehadiran(), row);

module.exports = { appendRow, appendRowGetRow, readRange, writeRange, appendAttendanceRow, tabIzin, tabKas, tabKehadiran, safeText };
