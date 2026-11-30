# Update #3 — hak sekretaris vs pengurus, audit log, profil staf

Rules (`firestore.rules`)
- Fungsi baru `chief()` = hanya PENGURUS.
- `users`: hanya PENGURUS yang membuat/menghapus/mengubah akun orang lain. Sekretaris tidak bisa lagi mengubah `role` (sebelumnya bisa menaikkan diri jadi PENGURUS).
- `kas_payments`, `kas_config`, `kas_transactions`, `rank_snapshot`: tulis hanya PENGURUS.
- `sessions/lokasi` (lokasi tetap absen): ubah hanya PENGURUS. Sekretaris tetap boleh buka/tutup sesi QR.
- `audit_logs` (baru): pelaku harus diri sendiri, waktu dari server, tidak bisa diubah/dihapus, dibaca hanya PENGURUS.
- Sekretaris tetap bisa: buka sesi QR, absen manual, setujui izin, pengumuman, kelola Robotik.

Kode
- `app.js`: fungsi `audit()` dipanggil pada buka/tutup sesi, absen manual, keputusan izin, kas (iuran/bayar), ubah nama/status akun, pengumuman, backup.
- `api/admin/create-member.js` dan `reset-password.js`: mencatat BUAT_AKUN / RESET_PASSWORD dari server.
- Profil (foto, bingkai, nama tampilan, ganti password) sekarang juga ada di dashboard pengurus dan sekretaris.

Catatan
- Belum ada layar untuk membaca `audit_logs`; sementara lihat lewat Firebase Console > Firestore > audit_logs.
- Peringkat (`rank_snapshot`) hanya diperbarui saat PENGURUS membuka dashboard-nya.
- Urutan deploy: Vercel (frontend + api) → publish `firestore.rules` → tes dengan `TESTING.md`.
