# Update 24 (v46) — Navbar bawah melayang, hide on scroll, perbaikan scroll

Basis: AbsenIn-v45.

- Navbar bawah melayang di dashboard pengurus, sekretaris, dan siswa. 5 tombol: Beranda, Absen, Izin, Kas, Pengaturan. Ikon 28 px dengan label kecil.
- Tekan tombol: layar meluncur ke section tujuan (`scrollIntoView`), tombol aktif berwarna oranye dan ikonnya membesar (pop), ada riak dari titik sentuh.
- Hide on scroll: bilah turun saat scroll ke bawah dan muncul lagi saat scroll ke atas (ambang 8 px, dengan requestAnimationFrame dan listener pasif).
- Tombol yang tujuannya tidak ada di halaman disembunyikan otomatis (mis. sekretaris tanpa section Izin atau Kas).
- Id target yang ditambahkan: `sesi`, `verifikasi`, `kas` (pengurus, sekretaris, siswa) dan `riwayat`/`izin` yang sudah ada di siswa.
- Perbaikan scroll: `body{overflow-x:hidden}` diganti `overflow-x:clip` (overflow hidden di body sering mengganggu scroll di HP). Navbar tidak memakai backdrop-filter, sehingga tidak ada blur yang harus dihitung ulang setiap scroll.
- Efek "reveal on scroll" dan efek dorong-tarik belum dibuat (menunggu konfirmasi dan pilihan animasi).
- Tidak ada perubahan backend, aturan Firestore, atau struktur data.
