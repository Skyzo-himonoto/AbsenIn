# Update #19 (v41) — satu foto profil di Pengaturan

Permintaan: di Pengaturan foto profil cukup satu, dan background-nya bisa diganti.

Sebelumnya, Pengaturan punya dua kartu foto: kartu ringkasan di halaman utama dan kartu kedua di panel Profil. Foto dan background hanya bisa diganti dari kartu kedua.

Sekarang
- Kartu di bagian atas halaman Pengaturan adalah satu-satunya foto profil. Tombol Ganti foto, Selfie, Hapus foto, Ganti background, dan Hapus background ada langsung di bawahnya.
- Foto dan background tersimpan otomatis begitu dipilih. Bila penyimpanan gagal (rules belum di-publish, internet putus), nilai lama dikembalikan dan alasannya ditampilkan.
- Panel Profil tidak lagi punya foto: isinya warna bingkai, nama tampilan, bio, info akun, dan tombol Simpan profil untuk teks.
- Pesan status tampil di kartu atas dan di panel Profil.
- Tutorial Pengaturan mendapat langkah yang menyorot foto tunggal itu; langkah Profil disesuaikan.

Teknis
- profil.js: fungsi `persist()` menulis hanya kunci yang berubah (avatar_url atau cover_url); elemen duplikat dh* dihapus; pesan status lewat atribut data-pfmsg.
- settings.js: panel Profil dibangun ulang; kartu utama memakai ID pf* (pfPhoto, pfCoverBox, pfName, pfSub, pfBioView).
- Tidak ada perubahan rules, API, absensi, login, kas, notifikasi, atau akun.

Di luar Pengaturan masih ada foto bulat di bilah atas dan di kartu sapaan siswa. Keduanya pintu masuk ke Pengaturan, dan akan disatukan saat bilah tab bawah dipasang di langkah berikutnya.
Deploy: unggah frontend ke Vercel. Rules tidak berubah dari v36.
