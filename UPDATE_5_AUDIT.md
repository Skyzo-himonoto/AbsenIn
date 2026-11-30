# Update #5 — layar riwayat tindakan
- Dashboard pengurus: kartu baru "Riwayat tindakan" (100 catatan terbaru, filter: sesi, absen manual, izin, kas, akun, pengumuman/backup, tombol Muat ulang).
- Menampilkan waktu, pelaku (ID + jabatan), aksi berbahasa Indonesia, dan rincian. Semua teks di-escape.
- Hanya PENGURUS yang bisa membaca (aturan `audit_logs` di firestore.rules v25). Kalau tampil "Belum bisa membaca riwayat", publish rules terbaru dulu.
- Kartu hanya muncul di panel pengurus, bukan sekretaris.
