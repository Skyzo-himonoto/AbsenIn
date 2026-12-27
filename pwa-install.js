// Tombol "Instal Aplikasi" dan banner "Buka versi App" di halaman login.
// Tidak menyentuh sistem login sama sekali.
(function () {
  let prompt = null;
  const sudahApp = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const banner = document.getElementById("pwaBanner");
  const btnInstal = document.getElementById("btnInstalApp");
  const btnBanner = document.getElementById("btnBannerInstal");
  const btnTutup = document.getElementById("btnBannerTutup");
  const hint = document.getElementById("pwaHint");
  const KUNCI = "absenin_banner_tutup";

  if (!sudahApp && !localStorage.getItem(KUNCI) && banner) banner.hidden = false;

  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    prompt = e;
    if (btnInstal) btnInstal.hidden = false;
  });

  async function instal() {
    if (!prompt) { if (hint) hint.hidden = false; return; }
    prompt.prompt();
    await prompt.userChoice;
    prompt = null;
    if (btnInstal) btnInstal.hidden = true;
    if (banner) banner.hidden = true;
  }

  if (btnInstal) btnInstal.addEventListener("click", instal);
  if (btnBanner) btnBanner.addEventListener("click", instal);
  if (btnTutup) btnTutup.addEventListener("click", () => {
    if (banner) banner.hidden = true;
    localStorage.setItem(KUNCI, "1");
  });
  window.addEventListener("appinstalled", () => {
    if (banner) banner.hidden = true;
    if (btnInstal) btnInstal.hidden = true;
  });
})();
