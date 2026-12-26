// Banner "Versi baru tersedia" di Pengaturan, khusus aplikasi APK (TWA).
// Versi terbaru dibaca dari downloads/apk-version.json. Versi yang sudah diunduh disimpan di localStorage.
// Pertama kali jalan: versi terbaru dianggap sudah terpasang (baseline), supaya tidak langsung mengganggu.
(function bannerUpdateApk(){
  const dariApk = (matchMedia && matchMedia("(display-mode: standalone)").matches) || (document.referrer || "").startsWith("android-app://");
  if (!dariApk) return;
  const KUNCI = "absenin_apk_versi_terakhir";
  // Saran B: APK membuka start URL dengan ?apk=VERSI (diatur saat build di PWABuilder).
  // Versi itu dicatat sebagai versi terpasang, lalu parameternya dihapus dari alamat.
  try {
    const url = new URL(location.href);
    const v = url.searchParams.get("apk");
    if (v && /^\d+(\.\d+){0,2}$/.test(v)) {
      localStorage.setItem(KUNCI, v);
      url.searchParams.delete("apk");
      history.replaceState(null, "", url.pathname + (url.search || "") + url.hash);
    }
  } catch (e) {}
  const NANTI = "absenin_apk_nanti";
  function bandingkan(a, b) {
    const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
    return 0;
  }
  function tampilkan(versi) {
    const pane = document.getElementById("pane-home");
    if (!pane || document.getElementById("updateApkBanner")) return;
    const box = document.createElement("section");
    box.id = "updateApkBanner";
    box.setAttribute("role", "status");
    box.style.cssText = "margin:0 0 14px;padding:14px 16px;border-radius:16px;background:var(--pale,#fff0d8);border:1px solid var(--orange,#f59b22);color:var(--text,#171923)";
    box.innerHTML = '<div style="font-weight:800;font-size:15px">Versi baru tersedia: ' + versi.replace(/[<>&"]/g, "") + '</div>' +
      '<div class="muted" style="font-size:13px;margin-top:4px">Unduh dan pasang ulang aplikasi untuk memakai versi terbaru.</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px"><a id="updateApkUnduh" class="btn small" href="downloads/AbsenIn.apk" download="AbsenIn.apk" style="text-decoration:none">Unduh sekarang</a>' +
      '<button id="updateApkSudah" class="btn small ghost" type="button">Sudah pasang versi ini</button>' +
      '<button id="updateApkNanti" class="btn small ghost" type="button">Nanti</button></div>';
    pane.prepend(box);
    document.getElementById("updateApkUnduh").addEventListener("click", () => {
      localStorage.setItem(KUNCI, versi);
      box.remove();
    });
    document.getElementById("updateApkSudah").addEventListener("click", () => {
      localStorage.setItem(KUNCI, versi);
      box.remove();
    });
    document.getElementById("updateApkNanti").addEventListener("click", () => {
      sessionStorage.setItem(NANTI, versi);
      box.remove();
    });
  }
  let terbaru = null;          // versi terbaru dari apk-version.json (diambil sekali)
  let sudahDiambil = false;
  function coba() {
    if (!terbaru) return;
    if (document.getElementById("updateApkBanner")) return;
    if (bandingkan(terbaru, localStorage.getItem(KUNCI)) > 0 && sessionStorage.getItem(NANTI) !== terbaru) tampilkan(terbaru);
  }
  if (!sudahDiambil) {
    sudahDiambil = true;
    fetch("downloads/apk-version.json", { cache: "no-store" }).then(r => r.json()).then(j => {
      const v = String(j.version || "").trim();
      if (!v) return;
      if (!localStorage.getItem(KUNCI)) localStorage.setItem(KUNCI, v); // baseline pertama kali
      terbaru = v;
      coba();
    }).catch(() => {});
  }
  // Pane Pengaturan bisa dirender belakangan: coba lagi saat DOM berubah (tanpa fetch ulang)
  new MutationObserver(coba).observe(document.body, { childList: true, subtree: true });
})();
