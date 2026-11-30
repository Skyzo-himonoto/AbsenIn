// Tampilan halaman masuk: pindah form masuk/daftar dan kirim permintaan akun ke server.
// Domain Vercel (abseninku.biz.id, *.vercel.app): panggil API di alamat yang sama. Hanya GitHub Pages yang butuh alamat Vercel penuh.
const API_SIGNUP = (/github\.io$/.test(location.hostname) ? "https://absenin-one.vercel.app" : "") + "/api/signup";
document.addEventListener("DOMContentLoaded", () => {
  const $ = s => document.querySelector(s);
  const login = $("#loginForm"), signup = $("#signupForm"), msg = $("#signupMsg"), btn = $("#signupSubmit");
  $("#showSignup")?.addEventListener("click", () => { login.classList.add("hidden"); signup.classList.remove("hidden"); document.title = "Ajukan Akun — AbsenIn"; });
  $("#showLogin")?.addEventListener("click", () => { signup.classList.add("hidden"); login.classList.remove("hidden"); document.title = "Masuk — AbsenIn"; });
  signup?.addEventListener("submit", async e => {
    e.preventDefault();
    if (!$("#signupAgree").checked) return;
    btn.disabled = true; msg.textContent = "Mengirim…";
    try {
      const r = await fetch(API_SIGNUP, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama: $("#signupName").value, kelas: $("#signupClass").value, whatsapp: $("#signupWA").value, agree: true, website: $("#signupWebsite").value })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Gagal mengirim permintaan.");
      msg.textContent = j.already ? "Permintaanmu sudah masuk dan menunggu pengurus." : "Terkirim! Pengurus akan menghubungi lewat WhatsApp setelah akun dibuat.";
      signup.reset();
    } catch (err) {
      msg.textContent = err.name === "TypeError" ? "Tidak bisa menghubungi server. Periksa koneksi internet. Kalau koneksi normal, hubungi pengurus: server atau domain mungkin belum terhubung." : (err.message || "Gagal mengirim permintaan. Coba lagi.");
    }
    btn.disabled = false;
  });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
});
