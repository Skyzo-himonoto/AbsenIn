# Update #13 — akun pengurus dengan ID masing-masing

Sebelumnya: Tambah anggota hanya bisa membuat SISWA dan SEKRETARIS; akun PENGURUS harus dibuat manual di Firebase Console, sehingga biasanya satu akun dipakai bersama. Dashboard hanya menampilkan inisial.

Sekarang
- Peran "Pengurus" di Tambah anggota (hanya PENGURUS yang bisa membuat pengurus atau sekretaris; sekretaris yang mencoba mendapat penolakan 403, tidak lagi diam-diam jadi siswa). Kolom Jabatan (Ketua, Bendahara, dst.; ketik bebas, maks 40 karakter) disimpan di users.jabatan. Akun baru wajib ganti password saat login pertama, dan pembuatannya tercatat di Riwayat tindakan.
- Nama terlihat: sapaan "Halo, {nama depan}" dan jabatan di dashboard pengurus; nama dan jabatan di samping foto bulat (pengurus/sekretaris); nama lengkap dan jabatan di panel Pengaturan.
- Satu akun, dua dashboard: pengurus dan sekretaris tetap bisa membuka dashboard siswa ("Absen saya") dan kembali lewat pintasan "Dashboard pengurus/sekretaris".
- Pengaturan > Akun pengurus (pengurus saja): daftar pengurus dan sekretaris, ubah jabatan, nonaktifkan/aktifkan akun. API baru `api/admin/set-status.js`: menonaktifkan akun juga mematikan login Firebase Auth dan mencabut sesi yang masih berjalan; tidak bisa menonaktifkan akun sendiri maupun pengurus aktif terakhir.
- Jabatan hanya bisa diubah pengurus (pemilik akun tidak bisa memberi jabatan ke dirinya sendiri).

Cara memakai
1. Login sebagai pengurus yang sudah ada > Tambah anggota > peran Pengurus untuk tiap pengurus.
2. Beri tiap pengurus ID dan password awal masing-masing (mereka wajib menggantinya).
3. Setelah semua pengurus punya akun sendiri, nonaktifkan akun bersama lama di Pengaturan > Akun pengurus.
Deploy: Vercel (frontend + api, ada fungsi baru set-status). Rules tidak berubah.
