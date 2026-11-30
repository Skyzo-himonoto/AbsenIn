// Baris "Unduh aplikasi Android" di Pengaturan. Disembunyikan kalau aplikasi dibuka dari APK (TWA).
(function unduhDiPengaturan(){
  const dariApk = (matchMedia && matchMedia("(display-mode: standalone)").matches) || (document.referrer || "").startsWith("android-app://");
  if (dariApk) return;
  function pasang() {
    const pane = document.getElementById("pane-home");
    if (!pane || document.getElementById("unduhApkRow")) return;
    const sumber = [...pane.querySelectorAll("button, div, a")].find(x => /Permintaan akun/.test(x.textContent) && x.textContent.length < 200 && x.children.length >= 1);
    if (!sumber) return;
    const baris = document.createElement("a");
    baris.id = "unduhApkRow";
    baris.href = "downloads/AbsenIn.apk";
    baris.setAttribute("download", "AbsenIn.apk");
    baris.className = sumber.className || "";
    baris.style.cssText = "display:block;text-decoration:none;color:inherit;" + (sumber.getAttribute("style") || "");
    baris.innerHTML = '<div style="font-weight:800;font-size:17px;color:var(--text)">Unduh aplikasi abseninku</div><div class="muted" id="unduhApkVer" style="font-size:13px;margin-top:4px">Pasang versi terbaru di Android</div>';
    sumber.after(baris);
    fetch("downloads/apk-version.json").then(r => r.json()).then(j => {
      const v = document.getElementById("unduhApkVer");
      if (v && j.version) v.textContent = "Versi " + j.version + " · pasang di HP Android";
    }).catch(() => {});
  }
  pasang();
  new MutationObserver(pasang).observe(document.body, { childList: true, subtree: true });
})();
