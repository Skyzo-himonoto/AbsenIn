/* AbsenIn per-page visual identity. Runs before page paint to avoid global palette bleed. */
(() => {
  const page = document.body?.dataset.page || location.pathname.split("/").pop().replace(/\.html?$/i, "") || "default";
  const defaults = {
    student: "mint", admin: "warm", secretary: "ocean", robotik: "galaxy",
    login: "warm", tv: "ocean", "tambah-anggota": "coral", default: "warm"
  };
  const allowed = ["warm", "ocean", "mint", "galaxy", "coral", "cyber"];
  const read = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } };
  const palette = read(`absenin_palette_${page}`, defaults[page] || "warm");
  document.body.dataset.palette = allowed.includes(palette) ? palette : (defaults[page] || "warm");
  const mode = read(`absenin_theme_${page}`, "light");
  document.body.classList.toggle("dark", mode === "dark");
  const bg = read(`absenin_page_bg_${page}`, "");
  if (bg) {
    document.body.classList.add("has-bg");
    document.body.style.setProperty("--page-custom-bg", `url("${bg}")`);
  }
  const addMascot = () => {
    const hero = document.querySelector(".hero");
    const img = document.createElement("img");
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.src = `mascot-${document.body.dataset.palette}.webp`;
    img.onerror = () => img.closest(".page-mascot-banner")?.remove();
    if (hero) {
      if (hero.querySelector(".theme-mascot")) return;
      img.className = "theme-mascot";
      hero.appendChild(img);
      return;
    }
    const shell = document.querySelector(".shell");
    if (!shell || shell.querySelector(".page-mascot-banner")) return;
    const banner = document.createElement("div");
    banner.className = "page-mascot-banner";
    banner.setAttribute("aria-hidden", "true");
    const copy = document.createElement("span");
    copy.textContent = document.body.dataset.page === "robotik" ? "ROBOTICS LAB · BUILD THE FUTURE" : "ABSENIN · YOUR TEAM SPACE";
    banner.append(img, copy);
    const topbar = shell.querySelector(".topbar");
    if (topbar?.nextSibling) shell.insertBefore(banner, topbar.nextSibling);
    else shell.prepend(banner);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addMascot, { once: true });
  else addMascot();
})();
