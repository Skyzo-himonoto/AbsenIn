# Update 15 (v39) — Impor massal bisa membuat pengurus

- Kotak "Banyak anggota" di `tambah-anggota.html` kini membaca format `ID,NAMA,KELAS[,PERAN[,JABATAN]]`.
- `PERAN`: `SISWA` (default jika kosong), `PENGURUS`, atau `SEKRETARIS`. `JABATAN` hanya dipakai untuk pengurus/sekretaris (maks 40 karakter).
- Baris judul `ID,...` otomatis dilewati. Peran selain tiga nilai di atas ditandai gagal di CSV hasil.
- CSV hasil sekarang berkolom `ID,NAMA,PASSWORD_AWAL,STATUS,PERAN`.
- Akun `PENGURUS`/`SEKRETARIS` hanya bisa dibuat oleh akun `PENGURUS` (aturan ini sudah ada di `api/admin/create-member.js`).
- Basis file: v38, dengan `index.html` dan `absenin-logo.jpg` dari versi GitHub (AbsenIn-main).
- Struktur Firestore tidak diubah.
