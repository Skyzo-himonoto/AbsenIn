# Update #18 (v40)

Basis: AbsenIn-v39.zip milik pengguna (UPDATE_15 impor pengurus, UPDATE_16 rekap Sheets, UPDATE_17 domain; `api/_sheets.js` dipertahankan tanpa diubah).

Domain dan "Failed to fetch"
- Penyebab: form dibuka dari `abseninku.biz.id`, sementara API yang ter-deploy di Vercel belum mengizinkan domain itu (CORS), sehingga browser memblokir panggilan dan hanya menampilkan "Failed to fetch". Zip v39 sudah menambah domain ke 7 endpoint; API harus di-deploy ulang agar berlaku.
- Baru: `api/_cors.js` menyimpan daftar domain di satu tempat (4 domain bawaan) dan membaca env `ALLOWED_ORIGINS` di Vercel (pisahkan koma; hanya https, tanpa wildcard). Ganti domain berikutnya cukup lewat env, tanpa mengubah kode. 7 endpoint (signup, attend, create-member, reset-password, set-status, notify, restore) kini memanggil `applyCors`. Perilaku CORS sama; hanya sumber daftarnya yang satu.
- Pesan jaringan: kegagalan jaringan atau CORS tidak lagi tampil "Failed to fetch", tetapi "Tidak bisa menghubungi server. Periksa koneksi internet. Kalau koneksi normal, hubungi pengurus...". Berlaku di form Ajukan akun dan semua pemanggilan API di `firebase.js` (absen, buat akun, reset password, notifikasi, restore, status akun). Galat dari server (mis. 403) tetap tampil apa adanya.

Dashboard siswa
- Lencana: selain yang didapat (aturan tidak berubah), tampil daftar "Belum didapat" dengan syarat dan kemajuan nyata.
- Riwayat kehadiran: tombol Unduh CSV (riwayat sendiri, terbaru di atas, BOM UTF-8, sel berawalan = + - @ dinetralkan).
- Kalender: kalender tambahan buatan update #12 dihapus karena duplikat kalender bawaan "Kehadiranku bulan ini"; hanya teks target kehadiran 80% yang dipertahankan di bawah kalender bawaan.

Deploy: unggah seluruh folder (termasuk `api/`) ke Vercel. Jika perlu domain tambahan, isi `ALLOWED_ORIGINS`. Rules tidak berubah.
