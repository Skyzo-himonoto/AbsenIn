const admin = require("firebase-admin");
function getAdminApp() {
  if (admin.apps.length) return admin.app();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FIREBASE EROR.");
  return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
}
const pad = n => String(n).padStart(2, "0");
function meters(a, b, c, d) {
  const r = x => x * Math.PI / 180, x = r(c - a), y = r(d - b);
  const z = Math.sin(x / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(y / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(z), Math.sqrt(1 - z));
}
const fail = (res, code, error) => res.status(code).json({ ok: false, error });

const { syncKehadiranDoc } = require("../lib/admin/sync-kehadiran.js");

module.exports = async function handler(req, res) {
  const allowed = ["https://skyzo-himonoto.github.io", "https://absenin-one.vercel.app", "https://abseninku.biz.id", "https://www.abseninku.biz.id"];
  const origin = req.headers.origin;
  res.setHeader("Access-Control-Allow-Origin", allowed.includes(origin) ? origin : allowed[0]);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Vary", "Origin");
  if (req.method === "OPTIONS") return res.status(204).end();
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return fail(res, 405, "Method tidak diizinkan.");

  try {
    const app = getAdminApp(), db = app.firestore();
        if (req.body && req.body.action === "tanya") {
      const tok = String(req.headers.authorization || "").replace(/^Bearer /, "");
      if (!tok) return fail(res, 401, "Login dulu.");
      let decodedTanya;
      try { decodedTanya = await app.auth().verifyIdToken(tok); } catch (e) { return fail(res, 401, "Sesi tidak valid, silakan login ulang."); }

      const pertanyaan = String(req.body.pertanyaan || "").trim().slice(0, 1000);
      if (!pertanyaan) return fail(res, 400, "Pertanyaan kosong.");
      if (!process.env.GEMINI_API_KEY) return fail(res, 500, "GEMINI_API_KEY belum diatur di Vercel.");

      // Batas 30 tanya per akun per hari (WIB)
      const BATAS_TANYA_HARIAN = 30;
      const hariTanya = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
      const refKuotaTanya = db.collection("rate_limit_tanya").doc(decodedTanya.uid + "_" + hariTanya);
      const bolehTanya = await db.runTransaction(async (t) => {
        const s = await t.get(refKuotaTanya);
        const n = s.exists ? Number(s.data().count || 0) : 0;
        if (n >= BATAS_TANYA_HARIAN) return false;
        t.set(refKuotaTanya, { count: n + 1, uid: decodedTanya.uid, hari: hariTanya, diubah: new Date() }, { merge: true });
        return true;
      });
      if (!bolehTanya) return fail(res, 429, "Batas tanya hari ini sudah tercapai (" + BATAS_TANYA_HARIAN + "x). Coba lagi besok ya.");

      try {
        const { GoogleGenAI } = require("@google/genai");
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: "Pertanyaan: " + pertanyaan,
          config: {
            systemInstruction: "Kamu adalah Tanya AbsenIn, asisten absen eskul. Jawab bahasa Indonesia santai, selengkap yang dibutuhkan pertanyaan, jelas dan tidak bertele-tele. Kamu tidak punya akses data pribadi; untuk cek jadwal, status hadir, izin, atau kas, arahkan pengguna ke halamannya.",
            maxOutputTokens: 2048,
           temperature: 0.7,
           thinkingConfig: { thinkingLevel: "low" }
          }
        });
        return res.status(200).json({ ok: true, jawaban: response.text });
      } catch (err) {
        console.error("gemini-error", err);
        return fail(res, 500, "Gemini: " + (err && err.message ? err.message : "error tidak diketahui"));
      }
    }
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return fail(res, 401, "Token login tidak ditemukan.");
    const decoded = await app.auth().verifyIdToken(header.slice(7));

    const b = req.body || {};
    const token = typeof b.token === "string" ? b.token : "";
    const lat = Number(b.lat), lng = Number(b.lng), acc = Number(b.accuracy);
    const deviceId = typeof b.deviceId === "string" ? b.deviceId.slice(0, 64) : "";
    if (!token || token.length > 64) return fail(res, 400, "QR tidak valid.");
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return fail(res, 400, "Lokasi tidak valid.");
    if (!Number.isFinite(acc) || acc < 0 || acc > 150) return fail(res, 400, "Sinyal GPS lemah. Pindah ke tempat terbuka lalu pindai ulang.");

    const [uSnap, sSnap, kSnap] = await Promise.all([
      db.collection("users").doc(decoded.uid).get(),
      db.collection("sessions").doc("current").get(),
      db.collection("session_secrets").doc("current").get()
    ]);
    if (!uSnap.exists) return fail(res, 403, "Profil belum terdaftar. Hubungi pengurus");
    const u = uSnap.data();
    if (String(u.status || "AKTIF").toUpperCase() === "NONAKTIF") return fail(res, 403, "Akun dinonaktifkan. Hubungi pengurus.");
    const userId = u.user_id || u.userId || "", nama = u.nama || u.nama_lengkap || u.name || "";
    if (!userId) return fail(res, 403, "Profil tidak lengkap. Hubungi pengurus.");

    const wib = new Date(Date.now() + 7 * 3600000);
    const date = wib.toISOString().slice(0, 10), nowMin = wib.getUTCHours() * 60 + wib.getUTCMinutes();
    const time = pad(wib.getUTCHours()) + "." + pad(wib.getUTCMinutes());

    const s = sSnap.exists ? sSnap.data() : null, k = kSnap.exists ? kSnap.data() : null;
    if (!s || s.active !== true) return fail(res, 409, "Belum ada sesi absensi aktif");
    if (s.date && s.date !== date) return fail(res, 409, "Sesi ini bukan untuk hari ini");
    if (!k || k.token !== token || !k.tokenExpiresAt || k.tokenExpiresAt.toMillis() <= Date.now())
      return fail(res, 409, "QR kedaluwarsa atau sudah diganti. Pindai ulang");

    let status = "Hadir";
    if (Number.isFinite(s.closeMin)) {
      const h = m => pad(Math.floor(m / 60)) + ":" + pad(m % 60);
      if (nowMin < s.openMin) return fail(res, 403, `Absen belum dibuka. Dibuka pukul ${h(s.openMin)} WIB.`);
      if (nowMin > s.closeMin) return fail(res, 403, `Absen sudah ditutup pukul ${h(s.closeMin)} WIB. Tidak tercatat hadir`);
      status = nowMin > s.onTimeMin ? "Telat" : "Hadir";
    }

    const radius = Number.isFinite(s.radius) ? s.radius : 50;
    const dist = meters(lat, lng, s.lat, s.lng);
    if (dist > radius) {
      await db.collection("system_logs").add({ user_id: userId, timestamp: admin.firestore.FieldValue.serverTimestamp(), action_type: "OUT_OF_RADIUS", coords_data: { lat, lng, accuracy: Math.round(acc), distance_m: Math.round(dist), radius_m: radius } }).catch(() => {});
      return fail(res, 403, `Kamu di luar area absen (${Math.round(dist)} m, batas ${radius} m). Tidak tercatat hadir. Ada keperluan? Ajukan izin`);
    }

    let deviceDup = false;
    if (deviceId) {
      const dup = await db.collection("attendances").where("device_id", "==", deviceId).where("date", "==", date).limit(3).get();
      deviceDup = dup.docs.some(d => d.data().user_id !== userId);
    }

    const ref = db.collection("attendances").doc(`${userId}_${date}`.replace(/[^A-Za-z0-9_-]/g, "_"));
    const created = await db.runTransaction(async tx => {
      if ((await tx.get(ref)).exists) return false;
      tx.set(ref, {
        user_id: userId, nama, session_id: "current", qr_token: token,
        created_at: admin.firestore.FieldValue.serverTimestamp(), date, time, method: "QR", status,
        device_id: deviceId, user_lat: lat, user_lng: lng, gps_accuracy: Math.round(acc), distance_m: Math.round(dist),
        ...(deviceDup ? { device_dup: true } : {})
      });
      return true;
    });
    if (deviceDup && created) await db.collection("system_logs").add({ user_id: userId, timestamp: admin.firestore.FieldValue.serverTimestamp(), action_type: "DEVICE_SHARED", device_id: deviceId }).catch(() => {});
    if (created) { try { await syncKehadiranDoc(db, ref.id); } catch (e) { console.warn("sheets-kehadiran", e); } }
    return res.status(200).json({ ok: true, already: !created, status });
  } catch (err) {
    console.error("attend", err);
    const code = err && String(err.code || "").startsWith("auth/") ? 401 : 500;
    return fail(res, code, code === 401 ? "Sesi login tidak valid. Silakan login ulang" : "Server gagal memproses absen");
  }
};

module.exports.maxDuration = 60;
