// Browser hanya melaporkan "Failed to fetch" saat jaringan atau CORS gagal. Ganti dengan penjelasan yang bisa ditindaklanjuti.
export const NETWORK_MSG = "Tidak bisa menghubungi server. Periksa koneksi internet. Kalau koneksi normal, hubungi pengurus: server atau domain mungkin belum terhubung.";
// Alamat backend. Di domain yang di-host Vercel (abseninku.biz.id, *.vercel.app) pakai alamat yang sama (tanpa CORS lintas-domain);
// hanya GitHub Pages yang perlu alamat Vercel penuh.
export const API_BASE = /github\.io$/.test(location.hostname) ? "https://absenin-one.vercel.app" : "";
async function apiFetch(url, init) {
  try { return await fetch(url, init); } catch (e) { throw new Error(NETWORK_MSG); }
}
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { initializeFirestore } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDZXThWUpfiO9wktCf4dRfDSrWnaUJ7mIQ",
  authDomain: "absenin-dfdc8.firebaseapp.com",
  projectId: "absenin-dfdc8",
  storageBucket: "absenin-dfdc8.firebasestorage.app",
  messagingSenderId: "49470146671",
  appId: "1:49470146671:web:25b9da42462f3a3898259a"
};

// Kunci web push (VAPID): Firebase Console > Project settings > Cloud Messaging > Web Push certificates > Generate key pair.
// Tempel "Key pair" di sini. Kosong = notifikasi push lintas perangkat belum aktif.
export const VAPID_KEY = "BIHByDfSt_Rmd3Kgs4dWMHSY7W34XwUjiW0fOqvrTJkDx8UD6xSshOHFpUyzPlddnTmC5F0vDH_MUI1-pYTbBBI";

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
// Auto-deteksi long polling: koneksi pertama di WebView/APK atau jaringan tertentu jadi tidak macet lama
export const db = initializeFirestore(firebaseApp, { experimentalAutoDetectLongPolling: true });

// Member creation is performed by the trusted Vercel API, never by browser Admin SDK.
export async function createMemberAccount({ userId, name, kelas, password, role = "SISWA", jabatan = "", gatePassword = "" }) {
  const current = auth.currentUser;
  if (!current) throw new Error("Sesi pengurus tidak ditemukan. Silakan login ulang.");
  const idToken = await current.getIdToken();
  const response = await apiFetch(API_BASE + "/api/admin/create-member", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
    body: JSON.stringify({ userId, name, kelas, password, role, jabatan, gatePassword })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || `Backend gagal (${response.status}).`);
    error.code = result.code || "backend/error";
    throw error;
  }
  return result;
}

export async function resetMemberPassword({ userId, password }) {
  const current = auth.currentUser;
  if (!current) throw new Error("Sesi pengurus tidak ditemukan. Silakan login ulang.");
  const idToken = await current.getIdToken();
  const response = await apiFetch(API_BASE + "/api/admin/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
    body: JSON.stringify({ userId, password })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || `Backend gagal (${response.status}).`);
    error.code = result.code || "backend/error";
    throw error;
  }
  return result;
}

export async function submitAttendance({ token, lat, lng, accuracy, deviceId }) {
  const current = auth.currentUser;
  if (!current) throw new Error("Sesi login tidak ditemukan. Silakan login ulang.");
  const idToken = await current.getIdToken();
  const response = await apiFetch(API_BASE + "/api/attend", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
    body: JSON.stringify({ token, lat, lng, accuracy, deviceId })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Server gagal (${response.status}).`);
  return result;
}

export async function restoreBackup({ collections, dryRun }) {
  const current = auth.currentUser;
  if (!current) throw new Error("Sesi login tidak ditemukan. Silakan login ulang.");
  const idToken = await current.getIdToken();
  const response = await apiFetch(API_BASE + "/api/admin/restore", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
    body: JSON.stringify({ collections, dryRun })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Server gagal (${response.status}).`);
  return result;
}

export async function sendNotification({ title, body, url, audience, userId, kind }) {
  const current = auth.currentUser;
  if (!current) throw new Error("Sesi login tidak ditemukan. Silakan login ulang.");
  const idToken = await current.getIdToken();
  const response = await apiFetch(API_BASE + "/api/admin/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
    body: JSON.stringify({ title, body, url, audience, userId, kind })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Server gagal (${response.status}).`);
  return result;
}

export async function setAccountStatus({ userId, status }) {
  const current = auth.currentUser;
  if (!current) throw new Error("Sesi login tidak ditemukan. Silakan login ulang.");
  const idToken = await current.getIdToken();
  const response = await apiFetch(API_BASE + "/api/admin/set-status", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
    body: JSON.stringify({ userId, status })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Server gagal (${response.status}).`);
  return result;
}

// Rekap izin ke Google Sheets (best effort): gagal tidak boleh mengganggu alur izin.
// keepalive: permintaan tetap jalan walau halaman langsung dimuat ulang setelah izin dikirim.
export async function syncIzin(id) {
  try {
    const current = auth.currentUser;
    if (!current || !id) return;
    const idToken = await current.getIdToken();
    await fetch(API_BASE + "/api/sync-izin", {
      method: "POST", keepalive: true,
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
      body: JSON.stringify({ id })
    });
  } catch (e) { console.warn("sync-izin", e); }
}

// Rekap kas ke Google Sheets (best effort). Dipanggil setelah pengurus menyimpan kas.
export async function syncKas(id) {
  try {
    const current = auth.currentUser;
    if (!current || !id) return;
    const idToken = await current.getIdToken();
    await fetch(API_BASE + "/api/sync-kas", {
      method: "POST", keepalive: true,
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
      body: JSON.stringify({ id })
    });
  } catch (e) { console.warn("sync-kas", e); }
}


// Kirim absen manual ke Google Sheets (tab kehadiran). Gagal pun absennya tetap tersimpan.
export async function syncKehadiran(docId) {
  try {
    const token = await auth.currentUser.getIdToken();
    await fetch(API_BASE + "/api/admin/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ action: "sync-kehadiran", docId })
    });
  } catch (e) { console.warn("sync-kehadiran", e); }
}


// Unggah bukti izin ke Supabase lewat API (action upload-url). Mengembalikan { url } atau melempar error.
export async function unggahBuktiIzin(file) {
  const token = await auth.currentUser.getIdToken();
  const r = await fetch(API_BASE + "/api/admin/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ action: "upload-url", nama: file.name, tipe: file.type, ukuran: file.size })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Gagal menyiapkan unggahan bukti");
  const up = await fetch(j.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!up.ok) throw new Error("Unggah bukti gagal (" + up.status + ")");
  return { url: j.publicUrl };
}
