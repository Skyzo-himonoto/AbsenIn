# Update #7 — permintaan akun yang benar-benar sampai ke pengurus
- `api/signup.js` (baru, publik): validasi nama/kelas/WhatsApp (08… otomatis jadi 62…), wajib setuju, kolom jebakan anti-bot (honeypot), batas 5 permintaan per jaringan per jam dan 100 per jam total, cegah dobel (WA sama yang masih menunggu). IP hanya disimpan sebagai hash.
- `firestore.rules`: koleksi `signup_requests` — klien tidak bisa membuat (hanya lewat API); pengurus/sekretaris bisa baca dan ubah status; hapus hanya pengurus.
- Dashboard pengurus dan sekretaris: kartu "Permintaan akun baru" dengan tombol Buat akun (membuka Tambah anggota dengan nama dan kelas terisi), Chat WA, Tandai selesai, Tolak. Tindakan tercatat di Riwayat tindakan.
- `index.html`: skrip inline dipindah ke `auth-ui.js` (langkah menuju CSP yang lebih ketat).
- Disarankan: di Firebase Console > Firestore > TTL, buat kebijakan TTL untuk koleksi `rate_limits` pada field `expire_at` supaya catatan pembatas terhapus otomatis.
- Opsional: env `IP_SALT` di Vercel (teks acak) untuk memperkuat hash IP.
- Urutan deploy: Vercel (frontend + api) → publish firestore.rules.
