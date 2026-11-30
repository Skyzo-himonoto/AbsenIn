# Update #6 — restore cadangan yang aman
- `api/admin/restore.js` (baru, server): hanya PENGURUS. Mode aman: hanya MEMBUAT dokumen yang belum ada; tidak pernah menimpa atau menghapus.
- Koleksi dibatasi: attendances, leave_requests, kas_payments, kas_config, activity_days, announcements, projects, logbook, team_roster, inventory, loans. Data anggota (`users`), sesi, token QR, dan audit log tidak ikut dipulihkan.
- Validasi di server: ID dokumen harus aman, ukuran dokumen dibatasi, maks 400 dokumen per permintaan (klien memecah otomatis), teks waktu ISO dikembalikan menjadi Timestamp.
- Selalu ada tahap "Periksa file" (dry run) yang menghitung apa yang akan dibuat/dilewati sebelum tombol "Pulihkan" aktif.
- Setiap pemulihan dicatat di audit log (aksi RESTORE).
- UI: kartu "Cadangan data" di dashboard pengurus. Akun anggota yang hilang dibuat lewat halaman Tambah anggota (Auth tidak bisa dipulihkan dari file).
- Deploy: folder `api/` ke Vercel (fungsi baru), lalu frontend. Rules tidak berubah.
