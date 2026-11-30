# Update 20 (v42) — API dipanggil di alamat yang sama + digabung dengan v41 (satu foto profil)

Basis: AbsenIn-v41.zip (UPDATE_19 satu foto profil, bilah tab dan palet perintah belum ada).

- Perbaikan "Failed to fetch" di domain sendiri: `firebase.js` (`API_BASE`, 6 pemanggilan API) dan `auth-ui.js` kini memanggil `/api/...` di alamat yang sama dengan halaman. Alamat Vercel penuh hanya dipakai bila halaman dibuka dari GitHub Pages (`*.github.io`).
- Penyebab yang dituju: halaman di `abseninku.biz.id` memanggil API di `absenin-one.vercel.app` (lintas-domain), padahal keduanya satu deployment Vercel. Dengan alamat yang sama, permintaan tidak lagi lintas-domain.
- Tidak ada perubahan backend, aturan Firestore, atau struktur data. Rekap absen ke Sheets (UPDATE_16), impor PERAN/JABATAN (UPDATE_15), dan CORS (UPDATE_17/18) tetap ada.
