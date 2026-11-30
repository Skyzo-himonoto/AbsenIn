# Update 22 (v44) — Rekap kas otomatis ke Google Sheets

Basis: AbsenIn-v43 (rekap absen, izin, dan satu foto profil).

- Endpoint baru `api/sync-kas.js` (total 11 endpoint, masih di bawah batas 12 paket Hobby Vercel). Dipanggil `syncKas()` di `firebase.js` setiap kali pengurus menekan **Simpan kas**.
- Satu baris per anggota per bulan di tab `kas`. Kolom: Timestamp (WIB, waktu pertama dicatat), User_ID, NAMA, Minggu_Ke (berisi nama bulan, mis. "November 2026"), Jumlah, Status (lunas / nunggak).
- Jika baris anggota untuk bulan itu sudah ada, hanya Jumlah dan Status yang diperbarui. Baris dicari dari User_ID dan nama bulan di sheet, sehingga tidak perlu penanda di Firestore (penting karena form kas menulis ulang seluruh dokumen).
- Hanya PENGURUS yang bisa merekap. Sekretaris tidak punya hak menulis kas di Firestore, jadi tidak ada yang tersinkron dari akunnya.
- Belum ada backfill: data kas yang sudah ada (mis. Nov 2026 yang sudah tercatat) baru masuk ke sheet saat disimpan ulang.
- Best effort: gagal di Sheets tidak mengubah data kas; kegagalan tercatat di `system_logs` (`SHEETS_SYNC_FAIL`, detail diawali "kas:").
- Env opsional: `SHEET_TAB_KAS` (default `kas`).
- Tab `kas` di sheet hanya berisi pembayaran yang tercatat; anggota yang belum bayar tidak punya baris kecuali pernah dicatat.
- Struktur tab dan aturan Firestore tidak diubah.
