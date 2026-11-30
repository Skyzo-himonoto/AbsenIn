# Update 17 (v39) — Domain abseninku.biz.id diizinkan (perbaikan "Failed to fetch")

- Penyebab: situs dibuka dari `https://abseninku.biz.id`, tetapi daftar origin yang diizinkan (CORS) di semua endpoint `api/` hanya berisi `skyzo-himonoto.github.io` dan `absenin-one.vercel.app`. Browser memblokir panggilan ke API (form Ajukan akun, absen QR, tambah anggota, dll.) dan menampilkan "Failed to fetch".
- Perbaikan: `https://abseninku.biz.id` dan `https://www.abseninku.biz.id` ditambahkan ke daftar origin di 7 endpoint (`signup`, `attend`, `admin/create-member`, `reset-password`, `set-status`, `notify`, `restore`).
- Jika domain situs berubah lagi, tambahkan domain barunya di daftar `allowed` pada tiap file tersebut.
