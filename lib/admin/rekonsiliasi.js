// Rekonsiliasi: bandingkan data di aplikasi dengan isi Google Sheets.
// Hanya membaca. Perbaikan dilakukan lewat backfill (action "backfill") yang sudah ada.
const { getAdminApp } = require("../../api/_push.js");
const { readRange, tabKehadiran } = require("../../api/_sheets.js");

const LIMIT = 2000;

// Koreksi absen dibuat pengurus, bukan izin siswa: tidak dihitung sebagai selisih.
function esKoreksi(r) {
  return /koreksi absen/i.test(String((r && r[4]) || ""));
}

// Hitung baris izin di Sheets, tanpa header dan tanpa baris koreksi absen.
async function hitungIzin(tab) {
  const r = await readRange(tab, "A1:E");
  if (!r.ok) return { ok: false, baris: null, error: r.skipped ? "Sheets tidak dikonfigurasi" : (r.error || "gagal baca") };
  const baris = (r.values || []).filter((x, i) => i > 0 && String((x && x[0]) || "").trim() !== "" && !esKoreksi(x)).length;
  return { ok: true, baris };
}

// Hitung baris berisi di Sheets (tanpa header). Kolom A (Timestamp) dipakai sebagai penanda baris.
async function hitungBaris(tab) {
  const r = await readRange(tab, "A1:A");
  if (!r.ok) return { ok: false, baris: null, error: r.skipped ? "Sheets tidak dikonfigurasi" : (r.error || "gagal baca") };
  const baris = (r.values || []).filter((x, i) => i > 0 && String((x && x[0]) || "").trim() !== "").length;
  return { ok: true, baris };
}

function ringkas(docs, kolomSudah, sudahFn) {
  const tertinggal = docs.filter(d => !sudahFn(d.data()));
  return {
    aplikasi: docs.length,
    sudah_terkirim: docs.length - tertinggal.length,
    tertinggal: tertinggal.length,
    contoh_tertinggal: tertinggal.slice(0, 10).map(d => d.id)
  };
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

    const izinDocs = (await db.collection("leave_requests").limit(LIMIT).get()).docs;
    const kasDocs = (await db.collection("kas_payments").limit(LIMIT).get()).docs;
    const absDocs = (await db.collection("attendances").limit(LIMIT).get()).docs;

    const izin = ringkas(izinDocs, null, d => !!d.sheet_row);

    // Susunan teks "Alasan" di Sheets: "Untuk <tanggal>: <alasan> - <detail>". Dicocokkan dengan data izin di aplikasi.
    const teksAplikasi = new Set(izinDocs.map(d => {
      const x = d.data();
      return "Untuk " + x.date + ": " + x.reason + (x.detail ? " - " + x.detail : "");
    }).map(t => t.trim()));
    const barisIzin = await readRange(process.env.SHEET_TAB_IZIN || "leavesizin", "A2:E");
    const tanpaData = barisIzin.ok
      ? (barisIzin.values || [])
          .filter(r => r && String(r[0] || "").trim() !== "")
          .filter(r => !esKoreksi(r))
          .filter(r => !teksAplikasi.has(String(r[4] || "").trim()))
          .slice(0, 10)
          .map(r => ({ user_id: String(r[1] || ""), alasan: String(r[4] || "") }))
      : [];
    const kas = ringkas(kasDocs, null, d => !!d.sheet_backfill);
    const kehadiran = ringkas(absDocs, null, d => !!d.sheet_row);

    // Hitung baris di tiap tab Sheets dan bandingkan dengan jumlah data yang sudah terkirim.
    const tabIzin = process.env.SHEET_TAB_IZIN || "leavesizin";
    const tabKas = process.env.SHEET_TAB_KAS || "kas";
    const [bIzin, bKas, bAbs] = await Promise.all([
      hitungIzin(tabIzin), hitungBaris(tabKas), hitungBaris(tabKehadiran())
    ]);

    function cocokkan(nama, ringkasan, sheet) {
      if (!sheet.ok) return { ...ringkasan, sheet_baris: null, sheet_error: sheet.error, catatan: "Tidak bisa membaca Sheets." };
      const selisih = sheet.baris - ringkasan.sudah_terkirim;
      let catatan = "Cocok.";
      if (selisih > 0) catatan = "Ada " + selisih + " baris di Sheets lebih banyak dari data terkirim. Kemungkinan ada baris dobel atau baris manual.";
      if (selisih < 0) catatan = "Ada " + (-selisih) + " data yang tercatat terkirim tapi tidak ada di Sheets.";
      return { ...ringkasan, sheet_baris: sheet.baris, selisih, catatan };
    }

    return res.status(200).json({
      ok: true,
      izin: { ...cocokkan("izin", izin, bIzin), baris_tanpa_data: tanpaData },
      kas: cocokkan("kas", kas, bKas),
      kehadiran: cocokkan("kehadiran", kehadiran, bAbs),
      catatan_umum: "Angka 'tertinggal' bisa diperbaiki lewat tombol Perbaiki. Selisih baris Sheets perlu dicek manual."
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Gagal rekonsiliasi: " + (error.message || "server error") });
  }
}

module.exports = handler;
