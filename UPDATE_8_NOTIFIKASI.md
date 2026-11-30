# Update #8 — notifikasi push lintas perangkat (FCM)

Cara kerja
- Siswa menekan "Aktifkan notifikasi" → izin browser → token FCM disimpan di `push_tokens` (satu dokumen per perangkat, hanya bisa dibaca pemiliknya). Token diperbarui diam-diam tiap dashboard dibuka.
- Pengurus/sekretaris mencentang "Kirim notifikasi ke semua anggota" saat menerbitkan pengumuman → `api/admin/notify.js` mengirim lewat Firebase Cloud Messaging. Batas 10 kali per jam per pengirim. Tindakan tercatat (NOTIF_KIRIM).
- Pengingat otomatis: Vercel Cron memanggil `api/cron/reminder.js` tiap hari 14.00 WIB. Jika ada pengumuman bertanggal BESOK, semua anggota diingatkan (sekali per hari, tidak dobel).
- Token yang sudah mati dibersihkan otomatis. Pesan berupa data saja; tampilan notifikasi diatur `sw.js` (tautan hanya ke halaman aplikasi sendiri).

Setup (wajib, sekali saja)
1. Firebase Console > Project settings > Cloud Messaging > Web Push certificates > Generate key pair. Salin "Key pair" ke `VAPID_KEY` di `firebase.js`.
2. Pastikan Firebase Cloud Messaging API (V1) aktif (default aktif di proyek baru). Service account yang dipakai di Vercel sudah cukup.
3. Vercel > Settings > Environment Variables: tambah `CRON_SECRET` (teks acak panjang). Vercel Cron akan mengirimkannya otomatis.
4. Deploy frontend + `api/` (cron terdaftar di `vercel.json`), lalu publish `firestore.rules`.
5. Firebase Console > Firestore > TTL: kebijakan TTL untuk koleksi `push_tokens`? Tidak perlu. Untuk `rate_limits`, field `expire_at` (dari update #7).

Catatan platform
- Android Chrome: berjalan di browser maupun aplikasi terpasang.
- iPhone/iPad (iOS 16.4+): hanya setelah situs dipasang ke layar utama (Bagikan > Tambah ke Layar Utama).
- Notifikasi tidak muncul bila izin diblokir; ajak anggota membuka pengaturan situs di browser.
- Vercel Hobby membatasi cron maksimal sekali per hari (sesuai jadwal sekarang).

Belum ada (bisa menyusul)
- Notifikasi pribadi otomatis saat izin disetujui/ditolak dan pengingat kas menunggak (API `notify` sudah mendukung `audience:"user"`).
