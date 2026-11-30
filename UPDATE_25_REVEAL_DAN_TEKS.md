# Update 25 (v47) — Reveal sekali, latar tidak fixed, teks navbar, pane siswa

Basis: AbsenIn-v46.

- Latar: gambar profil/aplikasi tidak lagi `position: fixed`. Sekarang ikut bergerak bersama halaman (`background-position: top center`). Lapisan fixed itulah yang membuat area di belakang kartu berkedip atau kosong saat scroll di Chrome Android.
- Reveal on scroll: kartu/section yang masih di bawah layar saat halaman dibuka naik pelan saat masuk ke layar, sekali saja. Setelah muncul tidak disembunyikan lagi saat scroll ke atas atau ke bawah. Kartu yang sudah di layar sejak awal tidak diberi animasi.
- Teks navbar: label 10 px, `white-space: nowrap`, dan `clip-path` menggantikan `overflow: hidden` agar huruf tidak terpotong. Lebar bilah 96 vw (maks 460 px).
- Pengaturan siswa: pane baru "Ringkasan saya" berisi pintasan (Izin saya, Riwayat absen, Kas saya) yang menutup Pengaturan lalu menggeser halaman, dan pilihan ukuran teks (Normal, Besar, Sangat besar) yang disimpan di perangkat (`localStorage`).
- Mode hemat animasi (Pengaturan > Tampilan) juga mematikan reveal.
- Tidak ada perubahan backend, aturan Firestore, atau struktur data.
