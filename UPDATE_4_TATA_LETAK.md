# Update #4 — tata letak HP untuk panel pengurus dan sekretaris
Penyebab tampil seperti mode desktop: header pengurus/sekretaris memuat 5 elemen (foto, Absen saya, Robotik, tema, keluar) dalam satu baris yang tidak boleh turun, sehingga lebih lebar dari layar HP dan halaman melebar.
Perbaikan (`styles.css`, `dashboard-pengurus.html`, `dashboard-sekretaris.html`):
- "Absen saya" dan "Robotik" pindah ke baris pintasan di bawah header.
- Header boleh turun baris; di layar sangat kecil teks kecil di bawah logo disembunyikan.
- Tabel di layar ≤600px muat ke lebar layar (tabel dengan 6+ kolom tetap bisa digeser).
- Pengaman: halaman tidak bisa melebar ke samping.
Belum diuji di HP (tidak ada browser di lingkungan pengembangan). Cek dashboard-pengurus, dashboard-sekretaris, dan robotik di HP, lalu kirim screenshot kalau masih ada yang melebar.
