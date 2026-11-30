# Update 21 (v43) — Rekap izin otomatis ke Google Sheets

Basis: AbsenIn-v42 (satu foto profil + API sama-alamat + rekap absen).

- Endpoint baru `api/sync-izin.js` (total 10 endpoint, di bawah batas 12 paket Hobby Vercel). Dipanggil browser lewat `syncIzin()` di `firebase.js`:
  - setelah siswa mengajukan izin → baris baru di tab `leavesizin` (Timestamp WIB, User_ID, NAMA, Jenis Izin/Sakit, Alasan, Bukti_URL kosong, Status_Approval);
  - setelah pengurus/sekretaris menyetujui atau menolak → hanya kolom Status_Approval di baris yang sama yang diperbarui.
- `Jenis` = "Sakit" bila alasan Sakit, selain itu "Izin". `Alasan` diawali "Untuk <tanggal izin>:" karena tab tidak punya kolom tanggal izin. `Bukti_URL` dikosongkan (aplikasi belum punya unggah bukti).
- Isi baris selalu dibaca dari Firestore di server, bukan dari browser. Pemanggil harus pemilik izin atau PENGURUS/SEKRETARIS.
- Nomor baris disimpan di dokumen izin (field `sheet_row`, ditulis server). Aturan Firestore tidak diubah; pembuatan izin dari browser tetap hanya 7 field. Sebelum memperbarui status, server memastikan User_ID di baris itu cocok sehingga tidak menimpa baris orang lain bila baris digeser.
- Panggilan ganda tidak membuat baris ganda (klaim dalam transaksi). Teks dari pengguna yang diawali = + - @ diberi apostrof agar tidak dibaca Sheets sebagai rumus.
- Best effort: jika Sheets gagal, izin tetap tersimpan; kegagalan tercatat di `system_logs` (`SHEETS_SYNC_FAIL`, detail diawali "izin:"). Tanpa `SPREADSHEET_ID`, sinkronisasi dilewati.
- Env opsional: `SHEET_TAB_IZIN` (default `leavesizin`).
- Izin yang diajukan sebelum update ini tidak otomatis masuk Sheets.
- Struktur tab spreadsheet tidak diubah. Kas belum disinkronkan.
