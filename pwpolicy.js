// Kebijakan password AbsenIn. Mengembalikan teks masalah, atau "" bila password layak.
const WEAK = ["12345678", "123456789", "1234567890", "password", "qwerty", "abcdefgh", "robotik", "absenin", "11111111", "iloveyou", "admin123"];
export function pwProblem(pw, { id = "", name = "", old = "" } = {}) {
  pw = String(pw || ""); const l = pw.toLowerCase();
  if (pw.length < 8) return "Password minimal 8 karakter.";
  if (pw.length > 64) return "Password maksimal 64 karakter.";
  if (/^(.)\1+$/.test(pw)) return "Jangan memakai satu karakter yang diulang.";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return "Gunakan kombinasi huruf dan angka.";
  if (id && String(id).length >= 3 && l.includes(String(id).toLowerCase())) return "Password tidak boleh memuat ID-mu.";
  const first = (String(name).trim().split(/\s+/)[0] || "").toLowerCase();
  if (first.length >= 4 && l.includes(first)) return "Jangan memakai namamu di password.";
  if (WEAK.some(w => l.includes(w))) return "Password terlalu mudah ditebak.";
  if (old && pw === old) return "Password baru harus berbeda dari yang lama.";
  return "";
}
