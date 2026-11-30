# Update #12

Tutorial
- Perbaikan sorotan meleset: halaman kini digulir langsung (bukan halus) dan posisi sorotan dihitung ulang saat gulir/ubah ukuran. Kartu penjelasan memilih sisi atas/bawah yang tidak menutupi elemen yang disorot.
- Elemen yang berada di dalam panel Pengaturan yang tertutup tidak lagi dihitung sebagai langkah (sebelumnya langkah "Notifikasi" menyorot tombol yang tersembunyi).
- Tutorial baru untuk menu Pengaturan (semua peran): otomatis sekali saat Pengaturan pertama dibuka, bisa diulang dari Bantuan. Penanda disimpan di perangkat dan di Firestore (`onboarded_settings`).
- Teks tutorial tanpa emoji.

Pengaturan
- Tanpa ikon/emoji: baris kategori hanya teks; tombol Kembali dan Tutup berupa teks; tema "Terang/Gelap".
- Notifikasi: pilih jenis (pengumuman, pengingat kegiatan, kabar izin, pengingat kas). Server menghormati pilihan ini (`notif_prefs`) pada pengiriman pengumuman, izin, pengingat harian, dan pengingat kas.
- Tampilan: "Mode hemat animasi" (mematikan animasi/transisi/bayangan untuk HP kentang).
- Profil: bio singkat (maks 80 karakter), tampil di kartu profil.
- Bilah atas dashboard kini hanya merek + foto bulat (tombol tema dan keluar pindah ke Pengaturan; Robotik jadi pintasan di bawah header).

Dashboard siswa
- Kartu "Kalender kehadiran" bulan ini: hadir, telat, izin disetujui, alpa, dan kegiatan mendatang berwarna; hari ini berbingkai; label aksesibel; ada teks target kehadiran 80%.

Rules (WAJIB di-publish): kunci baru yang boleh diubah pemilik akun: `bio`, `notif_prefs` (4 pilihan benar/salah), `onboarded_settings`.
Deploy: Vercel (frontend + api) lalu publish firestore.rules.
