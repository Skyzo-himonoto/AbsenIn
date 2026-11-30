// Notifikasi push lintas perangkat (FCM). Menggantikan tombol "Aktifkan notifikasi" lama di dashboard siswa.
import { auth, db, firebaseApp, VAPID_KEY } from "./firebase.js";
import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = s => document.querySelector(s);
const say = t => { const e = $("#notificationState"); if (e) e.textContent = t; };
async function sha256(t) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
export async function registerPush(silent) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) { if (!silent) say("Browser ini belum mendukung notifikasi push. Di iPhone, pasang dulu ke layar utama."); return false; }
  if (!VAPID_KEY) { if (!silent) say("Notifikasi push belum dikonfigurasi pengelola (VAPID)."); return false; }
  try { await auth.authStateReady(); } catch {}
  if (!auth.currentUser) return false;
  let perm = Notification.permission;
  if (perm === "default" && !silent) perm = await Notification.requestPermission();
  if (perm !== "granted") { if (!silent) say(perm === "denied" ? "Izin diblokir. Aktifkan lewat pengaturan situs di browser." : "Belum diizinkan."); return false; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const { getMessaging, getToken, isSupported } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js");
    if (!(await isSupported())) { if (!silent) say("Browser ini belum mendukung notifikasi push."); return false; }
    const token = await getToken(getMessaging(firebaseApp), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    if (!token) { if (!silent) say("Gagal mendapatkan token notifikasi."); return false; }
    await setDoc(doc(db, "push_tokens", await sha256(token)), { uid: auth.currentUser.uid, token, updated_at: serverTimestamp(), ua: navigator.userAgent.slice(0, 120) });
    say("Notifikasi aktif di perangkat ini");
    return true;
  } catch (e) {
    console.warn("push", e);
    if (!silent) say("Gagal mengaktifkan notifikasi: " + (e.message || ""));
    return false;
  }
}
document.addEventListener("DOMContentLoaded", () => {
  const btn = $("#enableNotifications");
  // fase capture + stopImmediatePropagation: pakai alur FCM ini, bukan pengendali lama
  btn?.addEventListener("click", e => { e.stopImmediatePropagation(); registerPush(false); }, true);
  if ("Notification" in window && Notification.permission === "granted") registerPush(true); // perbarui token diam-diam
});
