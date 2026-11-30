# Update #11 — Panel Pengaturan (slide)

- `settings.js` (baru) di dashboard siswa, pengurus, dan sekretaris: panel yang slide dari kanan, dibuka dari foto bulat di bilah atas (juga dari foto di kartu profil siswa).
- Kategori: Profil, Tampilan, Notifikasi, Keamanan, Permintaan akun (staf), Data dan cadangan (pengurus), Bantuan. Kartu yang sebelumnya menumpuk di dashboard (notifikasi, password anggota, riwayat tindakan, permintaan akun, cadangan) dipindahkan ke kategorinya; tombol dan logikanya tidak berubah.
- Profil lengkap: foto, **background profil** (gambar di belakang foto, dipotong 640x240 agar ringan), bingkai warna, nama tampilan. Foto bulat tampil di bilah atas semua dashboard.
- Tampilan: tema terang/gelap dan background halaman dari galeri HP (disimpan di perangkat).
- Keamanan: ganti password (kebijakan 8 karakter+).
- Bantuan: ulangi tutorial (siswa) dan info versi. Tombol tema dan "?" di bilah atas dihapus karena sudah ada di panel (bilah atas lebih lega di HP).
- `firestore.rules`: field baru `cover_url` (teks, < 120000 karakter) boleh diubah pemilik akun. WAJIB di-publish, kalau tidak "Simpan profil" ditolak.
- Halaman pengurus dan sekretaris kini memuat `push.js` agar staf juga bisa mengaktifkan notifikasi.
- Latar halaman memakai `localStorage` (`absenin_page_bg`); tema memakai kunci lama `ear_theme`.
