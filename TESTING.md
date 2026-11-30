# Checklist tes sebelum dinyatakan selesai

Siapkan 3 akun: 1 SISWA, 1 SEKRETARIS, 1 PENGURUS (+ 1 siswa kedua untuk tes titip). Gunakan HP asli dengan HTTPS. Centang tiap baris.

| # | Area | Langkah | Hasil yang benar |
|---|------|---------|------------------|
| 1 | Login | Login tiap role | SISWA → dashboard-siswa, SEKRETARIS → dashboard-sekretaris, PENGURUS → dashboard-pengurus |
| 2 | Login | Salah password 3x | Pesan "ID atau password salah", tidak masuk |
| 3 | QR | Buka sesi, scan QR, **tutup & buka sesi lagi**, scan memakai QR/screenshot lama | QR lama ditolak ("kedaluwarsa") |
| 4 | QR | Siswa baca `session_secrets/current` lewat console Firebase (akun siswa) | Ditolak (permission-denied) |
| 5 | Absen | Siswa yang sudah absen scan lagi | "Sudah tercatat hadir hari ini", hanya 1 dokumen `ID_tanggal` |
| 6 | Absen | Siswa menulis ke `attendances` langsung dari console | Ditolak |
| 7 | Jam | Scan sebelum jam dibuka / setelah jam tutup / setelah batas tepat waktu | Ditolak / ditolak / status Telat |
| 8 | Lokasi | Scan dari luar radius | Ditolak, ada catatan OUT_OF_RADIUS di `system_logs` |
| 9 | Titip | Dua akun absen dari HP yang sama | Keduanya masuk, akun kedua bertanda `device_dup` + log DEVICE_SHARED |
| 10 | Izin | Siswa ajukan izin; pengurus setujui; siswa refresh | Status berubah, bertahan setelah login ulang |
| 11 | Kas | Pengurus tandai lunas; buka sebagai siswa | Status kas siswa sama dengan data pengurus |
| 12 | Profil | Ganti foto + nama tampilan, logout, login ulang (siswa, sekretaris, pengurus) | Foto dan nama bertahan |
| 13 | Akses | Siswa membuka URL dashboard-pengurus.html | Dialihkan; data pengurus tidak tampil |
| 14 | Akses | Siswa membaca `users` orang lain / `attendances` orang lain dari console | Ditolak |
| 15 | Sekretaris | Sekretaris mencoba ubah kas, status akun, lokasi tetap, atau role | Ditolak; buka sesi, absen manual, izin, pengumuman tetap bisa |
| 16 | Sekretaris | Sekretaris ubah field `role` di dokumennya sendiri (console) | Ditolak |
| 17 | Audit | Lakukan: buka sesi, absen manual, setujui izin, ubah kas, buat akun | Muncul di koleksi `audit_logs` (Firebase Console) dengan pelaku yang benar |
| 18 | Audit | Edit/hapus dokumen `audit_logs` dari klien | Ditolak (append-only) |
| 19 | Backup | Unduh cadangan, cek file JSON berisi semua koleksi | File terisi (restore belum ada) |
| 20 | Robotik | Siswa ajukan pinjam; pengurus setujui; cek stok inventaris | Stok dan status konsisten |
| 21 | Onboarding | Login siswa baru; selesaikan tutorial; login ulang; tekan ? | Tidak muncul otomatis lagi; muncul lagi dari ? |

Catat hasil yang gagal beserta pesan error di console, lalu kirim ke developer.

## Tes tambahan (update #7–#10)

| # | Area | Langkah | Hasil yang benar |
|---|------|---------|------------------|
| 22 | Daftar akun | Isi form daftar di halaman login dengan data uji; buka dashboard pengurus | Muncul di kartu "Permintaan akun baru"; kirim ulang dengan WA yang sama tidak membuat dobel |
| 23 | Notifikasi | Siswa tekan "Aktifkan notifikasi"; pengurus terbitkan pengumuman dengan kotak notifikasi dicentang | Muncul di HP siswa, juga saat aplikasi ditutup |
| 24 | Notifikasi | Setujui satu izin siswa | Siswa itu menerima "Izin disetujui" |
| 25 | Password | Buat akun baru lewat Tambah anggota; login dengan password awal | Muncul layar "Buat password barumu"; dashboard tidak bisa dipakai sebelum diganti |
| 26 | Password | Coba password lemah (mis. `12345678`, `robotik123`, memuat ID) | Ditolak dengan pesan yang jelas |
| 27 | Password | Ganti dengan password layak, lalu keluar dan masuk lagi | Layar wajib-ganti tidak muncul lagi |
| 28 | Password | Pengurus reset password seorang siswa; siswa login | Wajib ganti lagi |
| 29 | Password | Pengurus tekan "Wajibkan semua siswa ganti password" (2x tekan) | Semua siswa diminta ganti saat masuk berikutnya; tercatat di Riwayat tindakan |
| 30 | Restore | Hapus 1 pengumuman, lalu Periksa file dan Pulihkan dari cadangan | Pengumuman kembali, data lain tidak berubah |

## Tes Pengaturan (update #11)

| # | Area | Langkah | Hasil yang benar |
|---|------|---------|------------------|
| 31 | Pengaturan | Ketuk foto bulat di bilah atas (siswa, sekretaris, pengurus) | Panel slide dari kanan; muncul kartu profil, daftar kategori, dan tombol Keluar |
| 32 | Profil | Profil > pilih background dari galeri > Simpan profil; keluar lalu masuk lagi | Background tampil di belakang foto (panel dan kartu atas), bertahan setelah login ulang |
| 33 | Profil | Ganti foto, warna bingkai, nama tampilan > Simpan | Foto bulat di bilah atas ikut berubah; nama di sapaan berubah |
| 34 | Tampilan | Pilih tema Gelap lalu Terang; pilih background halaman dari galeri; Hapus background | Tema berganti dan bertahan; background tampil dan bisa dihapus |
| 35 | Kategori | Pengurus: buka Keamanan, Permintaan akun, Data dan cadangan | Kartu Password anggota, Riwayat tindakan, Permintaan akun, Cadangan ada di kategorinya dan semua tombolnya masih berfungsi |
| 36 | Notifikasi | Buka Notifikasi (siswa dan staf) > Aktifkan notifikasi | Status "Notifikasi aktif di perangkat ini" |
| 37 | Bantuan | Siswa: Bantuan > Ulangi tutorial | Panel menutup dan tutorial mulai; langkah terakhir menyorot foto bulat |
| 38 | Navigasi | Tekan ← di kategori, Esc, ketuk area gelap di luar panel | Kembali ke daftar / tutup panel |

## Tes pembaruan #12 (tutorial, pengaturan tanpa ikon, fitur baru)

| # | Area | Langkah | Hasil yang benar |
|---|------|---------|------------------|
| 39 | Tutorial | Siswa: Pengaturan > Bantuan > Ulangi tutorial dashboard; tekan Lanjut sampai selesai | Setiap langkah menyorot elemennya dengan benar, termasuk Scan QR yang ada di bawah layar; kartu penjelasan tidak menutupi yang disorot |
| 40 | Tutorial | Buka Pengaturan untuk pertama kali (semua peran) | Tutorial Pengaturan muncul otomatis sekali; menyorot tiap kategori; tidak muncul lagi setelah selesai |
| 41 | Tutorial | Pengaturan > Bantuan > Ulangi tutorial Pengaturan | Tutorial muncul lagi |
| 42 | Tampilan | Lihat panel Pengaturan | Tidak ada ikon/emoji; hanya teks (tombol Kembali dan Tutup berupa teks) |
| 43 | Notifikasi | Matikan "Pengumuman" di Pengaturan > Notifikasi; pengurus terbitkan pengumuman dengan notifikasi | Siswa itu tidak menerima notifikasi; siswa lain tetap menerima |
| 44 | Notifikasi | Matikan "Kabar izin", lalu izin disetujui | Tidak ada notifikasi izin untuk siswa itu |
| 45 | Performa | Nyalakan "Mode hemat animasi" | Animasi/transisi berhenti; pilihan bertahan setelah muat ulang |
| 46 | Profil | Isi bio singkat, Simpan profil, login ulang | Bio tampil di kartu atas panel dan bertahan |
| 47 | Kalender | Dashboard siswa > Kalender kehadiran | Hari hadir hijau, telat kuning, izin disetujui biru, alpa merah, kegiatan mendatang bergaris putus; hari ini berbingkai; target 80% sesuai |

## Tes akun pengurus (update #13)

| # | Area | Langkah | Hasil yang benar |
|---|------|---------|------------------|
| 48 | Akun pengurus | Login sebagai PENGURUS > Tambah anggota > peran Pengurus, isi nama, ID unik, jabatan, password awal | Akun terbentuk; pengurus baru login dengan ID-nya sendiri dan wajib ganti password |
| 49 | Nama tampil | Login sebagai pengurus baru | Sapaan "Halo, {nama depan}" dan jabatan di dashboard; nama dan jabatan di samping foto bulat; nama lengkap + jabatan di panel Pengaturan |
| 50 | Hak akses | Login sebagai SEKRETARIS > Tambah anggota > coba peran Pengurus atau Sekretaris | Ditolak ("Hanya pengurus yang boleh..."); membuat siswa tetap bisa |
| 51 | Dua dashboard | Pengurus buka Absen saya (dashboard siswa), lalu kembali lewat "Dashboard pengurus" | Bisa bolak-balik dengan akun yang sama; absen QR tercatat atas nama pengurus itu |
| 52 | Daftar pengurus | Pengaturan > Akun pengurus | Daftar pengurus dan sekretaris; ubah jabatan lalu Simpan jabatan; tercatat di Riwayat tindakan |
| 53 | Nonaktifkan | Nonaktifkan akun bersama lama (mis. ADMIN001) | Akun itu tidak bisa login lagi; akun sendiri dan pengurus aktif terakhir tidak bisa dinonaktifkan |
| 54 | Aktifkan | Aktifkan kembali akun itu | Bisa login lagi |

## Tes laporan periode (update #14)

Uji otomatis yang sudah dijalankan: `test_period2` (31 pemeriksaan fungsi hitung, termasuk 300 kumpulan data acak dibandingkan dengan `monthRecap` lama) dan `test_period_ui` (20 pemeriksaan tampilan dengan DOM tiruan). Tes di bawah untuk dijalankan di Firebase dan HP asli.

| # | Area | Langkah | Hasil yang benar |
|---|------|---------|------------------|
| 55 | Konsistensi | Dashboard pengurus: pilih bulan di Rekap bulanan, lalu di Laporan periode isi tanggal 1 sampai akhir bulan yang sama | Hari kegiatan, Hadir, Telat, Izin, Alpa, dan persen tiap anggota sama persis |
| 56 | Konsistensi | Buka dashboard sekretaris, isi periode yang sama | Tabel dan statistik sama dengan dashboard pengurus |
| 57 | Satu hari | Isi tanggal awal dan akhir dengan hari yang ada absensinya | 1 hari kegiatan; angka sesuai catatan absen hari itu |
| 58 | Lintas bulan | Isi periode dari akhir bulan lalu sampai pertengahan bulan ini | Hari dari dua bulan ikut dihitung; angka sama dengan jumlah dua rekap bulanan |
| 59 | Rentang kosong | Isi periode yang tidak punya kegiatan (misalnya bulan sebelum eskul dimulai) | 0 hari kegiatan, pesan penjelasan, tidak ada alpa palsu |
| 60 | Rentang salah | Isi tanggal awal setelah tanggal akhir, lalu coba Unduh CSV | Pesan "Tanggal awal harus sebelum atau sama dengan tanggal akhir", tabel kosong, tidak ada file terunduh |
| 61 | Izin | Pilih periode yang punya izin disetujui dan izin ditolak | Izin disetujui masuk kolom Izin (bukan Alpa); izin ditolak jadi Alpa |
| 62 | Rincian | Ketuk nama anggota di tabel | Muncul rincian per hari (tanggal, status, jam); jumlahnya cocok dengan ringkasan anggota; ketuk lagi menutup |
| 63 | Keyboard | Tab ke baris anggota, tekan Enter | Rincian terbuka; fokus terlihat jelas |
| 64 | Data belum lengkap | Isi tanggal awal sebelum tanggal "Data absensi dimuat sejak ..." | Muncul catatan bahwa bagian sebelum tanggal itu tidak lengkap |
| 65 | Anggota baru | Pilih periode yang mencakup tanggal akun anggota dibuat | Nama diberi tanda "bergabung {tanggal}" dan ada catatan |
| 66 | CSV Google Sheets | Unduh CSV (Google Sheets), impor ke Google Sheets | Kolom terpisah rapi, huruf Indonesia benar |
| 67 | CSV Excel | Unduh CSV (Excel Indonesia), buka dengan Excel di Windows berpengaturan Indonesia | Kolom terpisah rapi tanpa wizard impor; huruf Indonesia benar |
| 68 | CSV aman | Beri satu anggota nama berawalan `=`, ekspor, buka di Excel | Nama tampil sebagai teks, tidak dijalankan sebagai rumus |
| 69 | Salin | Tekan Salin ringkasan, tempel di WhatsApp | Teks ringkas berisi periode, hari kegiatan, rata-rata, dan yang perlu perhatian |
| 70 | Akses | Login sebagai siswa | Dashboard siswa tidak punya kartu Laporan periode; membaca absensi anggota lain lewat konsol Firebase ditolak |
| 71 | Audit | Unduh satu CSV periode lalu buka Riwayat tindakan | Tercatat "Ekspor rekap" dengan rentang tanggalnya |
| 72 | Rekap lama utuh | Pakai Rekap bulanan (pilih bulan, Unduh CSV, Cetak/PDF) | Bekerja seperti sebelumnya; CSV bulanan kini tercatat "Ekspor rekap", bukan "Backup data" |

## Tes domain, pesan jaringan, dan fitur siswa (update #18)

| # | Area | Langkah | Hasil yang benar |
|---|------|---------|------------------|
| 73 | Domain | Buka `https://absenin-one.vercel.app/api/signup` di browser | Muncul JSON berisi "Method tidak diizinkan." (kalau 404, folder `api/` belum ter-deploy) |
| 74 | Domain | Dari `abseninku.biz.id`, kirim form Ajukan akun dengan data uji | Muncul "Terkirim!"; permintaan ada di Pengaturan, Permintaan akun |
| 75 | Domain | Ulangi nomor 74 dari `www.abseninku.biz.id` | Berhasil juga |
| 76 | Jaringan | Matikan internet lalu kirim form Ajukan akun | Pesan "Tidak bisa menghubungi server. Periksa koneksi internet..." (bukan "Failed to fetch") |
| 77 | Domain baru | Tambah variabel `ALLOWED_ORIGINS` di Vercel (mis. `https://domainbaru.id`), deploy ulang, buka situs dari domain itu | Form dan absen jalan tanpa mengubah kode |
| 78 | Lencana | Dashboard siswa, kartu Lencana | Yang didapat tampil sebagai label; di bawahnya "Belum didapat" dengan syarat dan kemajuan (mis. "3 dari 5") |
| 79 | Lencana | Penuhi satu syarat (mis. 3 kali logbook), muat ulang | Lencana pindah ke daftar didapat dan hilang dari "Belum didapat" |
| 80 | Riwayat | Riwayat kehadiran, tekan Unduh CSV | File `riwayat-absen-{ID}-{tanggal}.csv`, terbuka rapi di Google Sheets dan Excel; baris terbaru di atas |
| 81 | Riwayat | Akun siswa baru tanpa absensi, tekan Unduh CSV | Pesan "Belum ada riwayat untuk diunduh." |
| 82 | Kalender | Dashboard siswa | Hanya satu kalender ("Kehadiranku bulan ini"); di bawahnya teks target 80% |

## Tes satu foto profil di Pengaturan (update #19)

Uji otomatis: `test_profile` (16 pemeriksaan: penyimpanan, pengembalian saat gagal, jumlah foto, ID elemen). Tes di bawah untuk dijalankan di HP dan Firebase asli.

| # | Area | Langkah | Hasil yang benar |
|---|------|---------|------------------|
| 83 | Satu foto | Buka Pengaturan, lalu masuk ke kategori Profil | Di seluruh panel Pengaturan hanya ada satu foto profil, yaitu di kartu bagian atas; panel Profil tidak punya foto kedua |
| 84 | Ganti foto | Di kartu atas: Ganti foto, pilih dari galeri | Foto berganti dan muncul "Foto tersimpan."; muat ulang, foto tetap ada |
| 85 | Selfie | Tekan Selfie, ambil foto | Foto berganti dan tersimpan otomatis |
| 86 | Hapus foto | Tekan Hapus foto | Kembali ke inisial nama; tersimpan otomatis |
| 87 | Background | Tekan Ganti background, pilih gambar | Background tampil di belakang foto dan "Background tersimpan."; bertahan setelah login ulang |
| 88 | Hapus background | Tekan Hapus background | Kembali ke warna bawaan; tersimpan otomatis |
| 89 | Gagal simpan | Matikan internet lalu ganti foto | Muncul pesan gagal dan foto kembali ke yang lama (tidak tampak berubah padahal belum tersimpan) |
| 90 | Teks profil | Di panel Profil ubah nama tampilan dan bio, lalu Simpan profil | Nama dan bio di kartu atas ikut berubah; foto dan background tidak terpengaruh |
| 91 | Bingkai | Pilih warna bingkai di panel Profil, Simpan, kembali ke halaman Pengaturan | Foto di kartu atas berbingkai warna itu |
| 92 | Tutorial | Pengaturan, Bantuan, Ulangi tutorial Pengaturan | Ada langkah yang menyorot foto profil dan menjelaskan ganti foto dan background |
| 93 | Rekap absen ke Sheets | Absen QR sukses dengan akun uji | Satu baris baru di tab `status kehadiran ` (baris 60 ke bawah): Timestamp, User_ID, NAMA, HADIR/TERLAMBAT, jarak, status GPS, QR |
| 94 | Izin masuk Sheets | Siswa ajukan izin (alasan Sakit) di dashboard siswa | Satu baris baru di tab `leavesizin`: Jenis Sakit, Alasan berisi tanggal izin, Status_Approval = Menunggu |
| 95 | Status izin ikut berubah | Pengurus/sekretaris setujui atau tolak izin itu | Kolom Status_Approval di baris yang sama berubah jadi Disetujui/Ditolak (tidak ada baris baru) |
| 96 | Tanpa baris ganda | Muat ulang dashboard, setujui izin lain | Tiap izin hanya punya satu baris di Sheets |
| 97 | Sheets gagal tidak mengganggu | Matikan sementara `SPREADSHEET_ID` di Vercel (atau cabut izin Editor), ajukan izin | Izin tetap tersimpan di aplikasi; di Firestore `system_logs` muncul SHEETS_SYNC_FAIL |
| 98 | Kas ke Sheets (baru) | Pengurus simpan kas Lunas untuk satu anggota bulan ini | Satu baris baru di tab `kas`: Timestamp, User_ID, NAMA, Minggu_Ke = nama bulan (mis. "November 2026"), Jumlah, Status = lunas |
| 99 | Kas diperbarui | Ubah status anggota itu jadi Belum bayar, simpan lagi | Baris yang sama berubah: Jumlah 0 dan Status = nunggak; tidak ada baris baru |
| 100 | Hanya pengurus | Sekretaris simpan kas | Kas tersimpan di aplikasi, tidak ada perubahan di sheet (sekretaris tidak bisa merekap kas) |
| 101 | Kartu permintaan akun | Login pengurus saat ada permintaan menunggu | Di atas halaman utama muncul kartu "AKUN BARU: N permintaan akun menunggu" dengan tombol Lihat permintaan |
| 102 | Buka dari kartu | Tekan Lihat permintaan | Panel Pengaturan terbuka langsung di "Permintaan akun" |
| 103 | Scroll halus dengan latar | Pengaturan, Tampilan, pasang background, lalu scroll dashboard di HP | Scroll tidak tersendat; latar tetap diam di belakang dan tertutup lapisan gelap |
| 104 | Navbar bawah tampil | Buka dashboard pengurus, siswa, sekretaris di HP | Bilah melayang di bawah dengan 5 tombol: Beranda, Absen, Izin, Kas, Pengaturan; ikon besar, label kecil |
| 105 | Tekan tombol | Tekan Izin, lalu Kas | Layar meluncur halus ke bagian itu; tombol yang dipilih berwarna oranye dan ikonnya membesar, ada riak dari titik sentuh |
| 106 | Hide on scroll | Scroll ke bawah pelan lalu ke atas | Bilah turun dan hilang saat scroll ke bawah, muncul lagi saat scroll ke atas |
| 107 | Pengaturan | Tekan Pengaturan di navbar | Panel Pengaturan terbuka (sama seperti foto bulat kanan atas) |
| 108 | Scroll dengan latar | Pasang background, scroll dashboard | Lebih halus dari sebelumnya; tidak ada blur di bilah bawah |
| 109 | Teks navbar utuh | Lihat label "Pengaturan" di bilah bawah HP kecil (360 px) | Seluruh kata "Pengaturan" terlihat, tidak ada huruf terpotong |
| 110 | Konten tidak hilang | Scroll ke bawah lalu ke atas pelan-pelan | Kartu tidak menghilang; kartu di bawah layar naik pelan sekali saat masuk, lalu tetap terlihat |
| 111 | Latar tidak berkedip | Pasang background, scroll cepat | Latar ikut bergerak bersama halaman, tidak ada area kosong atau berkedip |
| 112 | Ringkasan saya (siswa) | Pengaturan > Ringkasan saya > Izin saya | Panel tertutup, halaman meluncur ke bagian Izin |
| 113 | Ukuran teks | Pengaturan > Ringkasan saya > Besar | Tulisan lebih besar; setelah dimuat ulang tetap besar |
| 114 | Transisi antar halaman | Dari dashboard tekan tombol yang membuka halaman lain (mis. Tambah anggota) | Halaman lama memudar dan bergeser halus, halaman baru masuk dari kanan (Chrome Android terbaru) |
| 115 | Cadangan transisi | Buka browser yang belum mendukung View Transitions, lalu buka halaman | Isi halaman naik pelan saat masuk |
