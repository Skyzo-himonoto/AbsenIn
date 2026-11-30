# Update keamanan #1 — validasi absen di server

Yang berubah
- `api/attend.js` (baru): server memeriksa token QR, jam buka/tutup/telat, hari sesi, dan radius, lalu menulis `attendances/{ID}_{tanggal}` dengan jam dan `created_at` dari server.
- Token QR pindah ke koleksi `session_secrets/current` (hanya pengurus yang bisa baca/tulis). `sessions/current` tidak lagi memuat token.
- `firestore.rules`: siswa tidak bisa lagi `create` ke `attendances` (hanya absen manual oleh pengurus). Tambah aturan `session_secrets`.
- `app.js`: `processQR` memanggil `/api/attend`; kode pengurus (buka/rotasi/tutup sesi, layar QR) memakai `session_secrets`.
- Perangkat yang sama dipakai dua anggota di hari yang sama ditandai `device_dup` dan dicatat di `system_logs` (DEVICE_SHARED), tidak ditolak.

Urutan deploy (penting)
1. Deploy frontend + folder `api/` ke Vercel (env `FIREBASE_SERVICE_ACCOUNT_JSON` sudah ada).
2. Publish `firestore.rules` di Firebase Console.
3. Pengurus **tutup lalu buka ulang sesi QR** (token lama masih di `sessions/current` sampai sesi dibuka ulang).
4. Tes dengan 1 akun siswa. Cek CORS: domain frontend harus ada di daftar `allowed` di `api/attend.js`.

Batasan yang masih ada
- Koordinat GPS tetap dikirim dari HP siswa. Server memeriksanya, tapi aplikasi web tidak bisa membuktikan GPS asli (aplikasi GPS palsu masih bisa lolos).
