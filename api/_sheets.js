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
const safeText = v => { const s = String(v ?? ""); return /^[=+\-@]/.test(s) ? "'" + s : s; };
async function appendRow(tab, values) {
  if (!enabled()) return { ok: false, skipped: true };
  try {
    await call("POST", `${rangeOf(tab, "A:Z")}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, { values: [values] });
    return { ok: true };
  } catch (err) { return { ok: false, error: errText(err) }; }
}

async function appendRowGetRow(tab, values) {
  if (!enabled()) return { ok: false, skipped: true };
  try {
    const j = await call("POST", `${rangeOf(tab, "A:Z")}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, { values: [values] });
    const m = /!(?:[A-Z]+)(\d+)(?::[A-Z]+\d+)?$/.exec(String(j.updates && j.updates.updatedRange || ""));
    if (!m) throw new Error("Nomor baris hasil tambah tidak terbaca.");
    return { ok: true, row: Number(m[1]) };
  } catch (err) { return { ok: false, error: errText(err) }; }
}

async function readRange(tab, a1) {
  if (!enabled()) return { ok: false, skipped: true };
  try {
    const j = await call("GET", rangeOf(tab, a1));
    return { ok: true, values: j.values || [] };
  } catch (err) { return { ok: false, error: errText(err) }; }
}

async function writeRange(tab, a1, values) {
  if (!enabled()) return { ok: false, skipped: true };
  try {
    await call("PUT", `${rangeOf(tab, a1)}?valueInputOption=USER_ENTERED`, { values });
    return { ok: true };
  } catch (err) { return { ok: false, error: errText(err) }; }
}

const tabKehadiran = () => process.env.SHEET_TAB_KEHADIRAN || "status kehadiran ";
const tabIzin = () => process.env.SHEET_TAB_IZIN || "leavesizin";
const tabKas = () => process.env.SHEET_TAB_KAS || "kas";
const appendAttendanceRow = row => appendRow(tabKehadiran(), row);
module.exports = { appendRow, appendRowGetRow, readRange, writeRange, appendAttendanceRow, tabIzin, tabKas, tabKehadiran, safeText };

// Diekspor untuk backup ke spreadsheet kedua (BACKUP_SPREADSHEET_ID), memakai token akun layanan yang sama.
module.exports.getToken = getToken;
