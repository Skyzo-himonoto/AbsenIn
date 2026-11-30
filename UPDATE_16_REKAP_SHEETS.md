# Update 16 (v39) — Rekap absen otomatis ke Google Sheets

- Setelah absen QR berhasil, `api/attend.js` menambah satu baris di tab `status kehadiran ` (nama tab persis, ada spasi di akhir):
  `Timestamp (WIB), User_ID, NAMA, Status (HADIR / TERLAMBAT), Distance_Meters, Status_GPS, Metode`.
- Baris ditambahkan di bawah data terakhir; daftar nama yang sudah ada di tab itu tidak diubah.
- Kode ada di `api/_sheets.js` (tanpa dependensi baru; memakai `FIREBASE_SERVICE_ACCOUNT_JSON` yang sudah ada).
- Syarat: Google Sheets API aktif di project `absenin-dfdc8`; spreadsheet (Google Sheets asli, bukan .xlsx) dibagikan ke email akun layanan `firebase-adminsdk-...` sebagai Editor.
- Environment Variable Vercel: `SPREADSHEET_ID` (wajib). `SHEET_TAB_KEHADIRAN` (opsional, jika nama tab diganti).
- Best effort: jika Sheets gagal, absen tetap tersimpan di Firestore dan kegagalan dicatat di `system_logs` dengan `action_type: SHEETS_SYNC_FAIL`. Tanpa `SPREADSHEET_ID`, sinkronisasi dilewati.
- Belum disinkronkan: absen manual oleh pengurus (ditulis langsung dari browser), izin, dan kas.
- Struktur Firestore dan struktur tab spreadsheet tidak diubah.
