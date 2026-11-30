# Perbaikan tema AbsenIn per halaman

## Perilaku baru
- Tema, mode terang/gelap, dan background disimpan per halaman.
- Mengubah palet dashboard siswa tidak mengubah dashboard pengurus, sekretaris, atau Robotik.
- Setiap halaman memiliki palet awal dan ilustrasi robot sendiri.
- Background galeri disimpan terpisah untuk tiap halaman.
- Script `theme.js` menerapkan identitas visual sebelum halaman ditampilkan.

## Palet bawaan
- Siswa: Mint Innovation (`mint`)
- Pengurus: Warm Robotics (`warm`)
- Sekretaris: Ocean Tech (`ocean`)
- Robotik: Galaxy Robotics (`galaxy`)
- Login: Warm Robotics (`warm`)
- QR/TV: Ocean Tech (`ocean`)
- Tambah anggota: Coral Creative (`coral`)

## File yang diubah
- `theme.js` (baru): boot theme per halaman dan memasang ilustrasi maskot.
- `settings.js`: pengaturan palet, mode gelap, dan background memakai key per halaman.
- `app.js`: tombol mode gelap menyimpan pilihan per halaman; pengambilan palet global lama dihapus.
- `styles.css`: penyempurnaan background, ilustrasi, dan komponen lintas palet.
- File HTML: memuat `theme.js` dan memberi identitas halaman pada tambah anggota.

## Backend
Tidak ada perubahan pada Firebase, Firestore rules, API Vercel, Google Apps Script, proses QR/GPS, absensi, izin, kas, maupun autentikasi. Perubahan pada `app.js` hanya menyentuh penyimpanan preferensi tampilan.

## Palet Cyber Night
- Cyber Night memakai identitas gelap navy/slate dengan aksen neon cyan sebagai tema bawaan.
- Palet dan background tetap tersimpan berdasarkan `data-page`, sehingga pilihan satu dashboard tidak mengubah dashboard lain.
