# Update #10 — password awal anggota

Masalah: password awal dibagikan lewat CSV polos dan tidak pernah wajib diganti; formulir satu anggota menerima password lemah (min. 6).

Yang berubah
- Akun baru (`api/admin/create-member.js`) dan akun yang password-nya direset (`api/admin/reset-password.js`) otomatis diberi `must_change_password: true`.
- `pwchange.js` (dimuat di dashboard siswa, pengurus, sekretaris, dan robotik): bila flag itu true, muncul layar penuh "Buat password barumu"; dashboard tidak bisa dipakai sebelum password diganti. Setelah berhasil, flag menjadi false. Pengamanan ini ada di sisi tampilan; yang mengikat di sisi server adalah password awal yang hanya diketahui anggota sampai diganti.
- `pwpolicy.js` (kebijakan bersama): minimal 8 karakter, kombinasi huruf+angka, tidak satu karakter berulang, tidak memuat ID atau nama depan, bukan password umum. Dipakai layar wajib-ganti dan ganti password di profil.
- Minimal panjang di server dan form dinaikkan dari 6 menjadi 8 (buat akun, reset password, form Tambah anggota).
- Tambah anggota: tombol "Buat password acak"; pesan CSV kini mengingatkan membagikan lewat jalur pribadi lalu menghapus file. Password dari CSV tidak berguna lagi setelah anggota masuk pertama kali.
- Dashboard pengurus: kartu "Password anggota" dengan tombol "Wajibkan semua siswa ganti password" (tekan dua kali; tercatat di Riwayat tindakan) untuk akun lama.
- `firestore.rules`: siswa boleh mengubah `must_change_password` hanya menjadi false (tidak bisa menyalakannya).
- Akun lama TIDAK otomatis diwajibkan; pakai tombol di dashboard pengurus bila perlu.

Deploy: Vercel (frontend + api) → publish firestore.rules terbaru. Tidak ada env baru.
