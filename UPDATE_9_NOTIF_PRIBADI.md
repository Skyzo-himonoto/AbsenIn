# Update #9 — notifikasi pribadi + teks kartu

- Kartu "Notifikasi di HP": teks lama ("setelah server push dikonfigurasi") diganti penjelasan yang sesuai.
- Izin: saat pengurus/sekretaris menyetujui atau menolak, siswa bersangkutan menerima notifikasi pribadi ("Izin disetujui/ditolak"). Gagal kirim tidak mengganggu keputusan izin.
- `api/admin/notify.js`: batas kirim dipisah — siaran ke semua maks 10/jam, pesan pribadi maks 60/jam per pengirim.
- `api/cron/kas.js` (baru): tiap Senin 08.00 WIB mengirim pengingat kas PRIBADI ("Kamu menunggak kas N bulan ❤️").
  Aturan: cek bulan ini dan 2 bulan sebelumnya, mulai bulan akun dibuat. Diingatkan jika ada bulan lalu belum Lunas, atau bulan ini belum Lunas dan tanggal >= 15.
  Hanya siswa AKTIF yang punya perangkat terdaftar; pengurus/sekretaris/nonaktif tidak diingatkan; sekali per hari (tidak dobel).
- `vercel.json`: dua cron — /api/cron/reminder (harian 14.00 WIB) dan /api/cron/kas (Senin 08.00 WIB). Paket Hobby Vercel membatasi 2 cron dan minimal sekali per hari: pas.
- Perlu env `CRON_SECRET` di Vercel (sudah dari update #8). Rules tidak berubah.
- Cara uji cron tanpa menunggu jadwal: Vercel Dashboard > Settings > Cron Jobs > Run, atau buka URL cron dengan header Authorization: Bearer <CRON_SECRET> memakai alat seperti curl.
