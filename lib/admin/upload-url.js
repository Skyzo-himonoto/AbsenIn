// Membuat link unggah sekali pakai ke Supabase Storage (bucket "obrolan").
// Hanya akun aktif yang bisa meminta link. File diunggah langsung dari browser ke Supabase.
const admin = require("firebase-admin");
const crypto = require("crypto");

function getAdminApp() {
  if (admin.apps.length) return admin.app();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON belum diatur di Vercel Environment Variables.");
  return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
}

// Jenis file yang diizinkan dan batas ukurannya (MB).
const TIPE = {
  "image/jpeg": { batas: 10, ext: "jpg" },
  "image/png": { batas: 10, ext: "png" },
  "image/webp": { batas: 10, ext: "webp" },
  "image/gif": { batas: 10, ext: "gif" },
  "video/mp4": { batas: 50, ext: "mp4" },
  "video/webm": { batas: 50, ext: "webm" },
  "video/quicktime": { batas: 50, ext: "mov" },
  "application/pdf": { batas: 20, ext: "pdf" },
  "application/msword": { batas: 20, ext: "doc" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { batas: 20, ext: "docx" },
  "application/vnd.ms-excel": { batas: 20, ext: "xls" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { batas: 20, ext: "xlsx" },
  "application/vnd.ms-powerpoint": { batas: 20, ext: "ppt" },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": { batas: 20, ext: "pptx" },
  "text/plain": { batas: 20, ext: "txt" },
  "application/zip": { batas: 20, ext: "zip" }
};

function namaAman(nama, ext) {
  let n = String(nama || "berkas").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 60);
  if (!n.toLowerCase().endsWith("." + ext)) n = n.replace(/\.[^.]*$/, "") + "." + ext;
  return n;
}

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

    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return res.status(401).json({ error: "Token login tidak ditemukan." });
    const decoded = await auth.verifyIdToken(header.slice(7));
    const me = await db.collection("users").doc(decoded.uid).get();
    if (!me.exists || String(me.data().status || "") === "NONAKTIF") {
      return res.status(403).json({ error: "Akun tidak aktif." });
    }

    const body = req.body || {};
    const tipe = String(body.tipe || "");
    const meta = TIPE[tipe];
    if (!meta) return res.status(400).json({ error: "Jenis file ini belum didukung." });

    const ukuran = Number(body.ukuran || 0);
    if (!ukuran || ukuran > meta.batas * 1024 * 1024) {
      return res.status(400).json({ error: "File terlalu besar (maks " + meta.batas + " MB untuk jenis ini)." });
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !key) return res.status(500).json({ error: "Supabase belum diatur di Vercel." });

    const path = decoded.uid + "/" + crypto.randomUUID() + "-" + namaAman(body.nama, meta.ext);
    const r = await fetch(supabaseUrl + "/storage/v1/object/upload/sign/obrolan/" + path, {
      method: "POST",
      headers: { Authorization: "Bearer " + key, apikey: key }
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.url) {
      const pesan = j.message || j.error || j.msg || "";
      console.error("Supabase sign gagal:", r.status, JSON.stringify(j));
      return res.status(502).json({ error: "Supabase menolak (" + r.status + ")" + (pesan ? ": " + pesan : "") });
    }

    return res.status(200).json({
      uploadUrl: supabaseUrl + "/storage/v1" + j.url,
      publicUrl: supabaseUrl + "/storage/v1/object/public/obrolan/" + path,
      tipe
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal menyiapkan unggahan: " + (error.message || "server error") });
  }
};
