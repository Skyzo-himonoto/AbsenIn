const { GoogleGenerativeAI } = require("@google/generative-ai");

const SYSTEM_PROMPT =
  "Kamu adalah Tanya AbsenIn, asisten absen eskul. Jawab dalam bahasa Indonesia yang santai. Bantu pengguna cek jadwal, status hadir, dan izin.";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method tidak diizinkan. Gunakan POST." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY belum diatur di Environment Variables." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  const pertanyaan = String((body && body.pertanyaan) || "").trim();
  if (!pertanyaan) {
    return res.status(400).json({ error: "Field pertanyaan wajib diisi." });
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      systemInstruction: SYSTEM_PROMPT,
    });
    const result = await model.generateContent(pertanyaan);
    return res.status(200).json({ jawaban: result.response.text() });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Gagal menghubungi Gemini." });
  }
};
