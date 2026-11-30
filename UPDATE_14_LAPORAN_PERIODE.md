# Update #14 — Laporan kehadiran lanjutan (laporan periode)

Baseline: AbsenIn-v37.zip.

Yang ditambahkan
- Kartu "Laporan periode" di dashboard Pengurus dan dashboard Sekretaris (isi kartu identik).
- Periode bebas: tanggal awal dan akhir (inklusif), plus tombol cepat Bulan ini, Bulan lalu, 3 bulan, Semua data.
- Ringkasan: hari kegiatan, rata-rata kehadiran, jumlah anggota perlu perhatian (di bawah 70%), total telat/izin/alpa.
- Tabel per anggota: Hadir, Telat, Izin, Alpa, persentase; urut kehadiran terendah, tertinggi, atau nama.
- Rincian per hari per anggota (ketuk nama atau Enter): tanggal, status, jam hadir.
- Ekspor CSV dalam dua format dengan data sama: koma (Google Sheets) dan titik koma (Excel dengan pengaturan regional Indonesia). Ada BOM UTF-8, nama berawalan = + - @ dinetralkan, kutip dan koma dalam nama aman.
- Tombol "Salin ringkasan" untuk ditempel di WhatsApp.
- Pencatatan: setiap ekspor tercatat di Riwayat tindakan ("Ekspor rekap").

Konsistensi dengan rekap bulanan
- `periodRecap()` memakai aturan hitung yang sama dengan `monthRecap()`: hari kegiatan = tanggal yang punya catatan absensi atau sesi yang pernah dibuka; satu catatan per hari per anggota (yang pertama); izin berstatus Disetujui dihitung izin hanya bila tidak ada absensi di hari itu; selebihnya alpa.
- Populasi anggota sama di kedua dashboard: SISWA dan SEKRETARIS yang tidak NONAKTIF.
- `monthRecap`, `monthChartSvg`, `renderMonthRecap`, `printMonth`, dan ekspor CSV bulanan tidak diubah (dibandingkan dengan baseline: identik).

Kelengkapan data (ditampilkan, tidak ditutupi)
- Data absensi dimuat sejak batas muat (sekitar 200 hari terakhir); tanggalnya ditampilkan dari nilai sebenarnya, dan muncul peringatan bila periode dimulai sebelum itu.
- Anggota yang bergabung di tengah periode diberi tanda dan catatan; hari sebelum bergabung tetap dihitung alpa, sama seperti rekap bulanan.
- Periode tanpa kegiatan menampilkan 0 hari dan penjelasan, bukan angka palsu.

Akses
- Kartu hanya ada di halaman Pengurus dan Sekretaris, dan kode menghapusnya bila peran bukan pengurus/sekretaris. Pengaman sebenarnya tetap di firestore.rules: absensi anggota lain hanya bisa dibaca admin().

File berubah: app.js, dashboard-pengurus.html, dashboard-sekretaris.html, styles.css, sw.js (versi cache v36), TESTING.md, UPDATE_14_LAPORAN_PERIODE.md.
Perubahan kecil di luar laporan (perbaikan catatan audit): ekspor CSV bulanan sebelumnya tercatat "Backup data"; kini "Ekspor rekap". Unduh cadangan sebelumnya tidak tercatat sama sekali; kini tercatat "Backup data". Isi CSV bulanan dan cadangan tidak berubah.
Tidak diubah: absensi QR, login, kas, notifikasi, manajemen akun, rules, API. Spreadsheet otomatis belum diintegrasikan (menunggu contoh sheet).
Deploy: unggah frontend ke Vercel. Rules dan API tidak berubah dari v37.
