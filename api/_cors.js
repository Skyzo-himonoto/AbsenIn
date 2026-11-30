// CORS terpusat (awalan _ = bukan endpoint). Domain frontend yang diizinkan:
// daftar bawaan di bawah + env ALLOWED_ORIGINS di Vercel (pisahkan dengan koma), jadi ganti domain tidak perlu mengubah kode.
const DEFAULT = ["https://skyzo-himonoto.github.io", "https://abseninku.biz.id", "https://www.abseninku.biz.id", "https://absenin-one.vercel.app"];

function allowedOrigins() {
  const extra = String(process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim().replace(/\/+$/, ""))
    .filter(s => /^https:\/\/[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{2,5})?$/i.test(s)); // hanya https dan nama host yang valid, tanpa wildcard
  return [...new Set([...DEFAULT, ...extra])];
}
function applyCors(req, res, headers = "Content-Type, Authorization") {
  const allowed = allowedOrigins(), origin = req.headers.origin;
  res.setHeader("Access-Control-Allow-Origin", allowed.includes(origin) ? origin : allowed[0]);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", headers);
  res.setHeader("Vary", "Origin");
}
module.exports = { applyCors, allowedOrigins };
