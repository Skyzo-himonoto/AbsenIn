# Update keamanan #2

Yang berubah
- `firestore.rules`
  - `system_logs`: klien tidak boleh menulis lagi (log ditulis server lewat Admin SDK), jadi tidak bisa dibanjiri.
  - `leave_requests`: tanggal harus `YYYY-MM-DD`, alasan maks 60 karakter, keterangan maks 500.
  - `users`: `display_name` maks 40 karakter.
- `app.js`: tabel riwayat absen, riwayat izin (siswa), dan log (pengurus) sekarang di-escape (`escapeHtml`).
- `dashboard-siswa.html`: `html5-qrcode` dikunci ke versi 2.3.8; tombol tutup scanner tidak lagi memakai `onclick` inline.
- `vercel.json` (baru): header keamanan (nosniff, anti-iframe, referrer, permissions, HSTS) dan CSP mode **Report-Only**.

Mengaktifkan CSP penuh
1. Deploy, buka tiap halaman (login, siswa, pengurus, sekretaris, robotik, verifikasi, tambah anggota) dengan DevTools > Console terbuka.
2. Kalau tidak ada pesan "Content Security Policy ... violates", ganti kunci `Content-Security-Policy-Report-Only` menjadi `Content-Security-Policy` di `vercel.json`.
3. Kalau ada yang terblokir (mis. peta), tambahkan host-nya ke direktif yang sesuai.
CSP memakai `'unsafe-inline'` karena masih ada skrip inline di `index.html`; memindahkannya ke file `.js` memungkinkan CSP yang lebih ketat.
GitHub Pages tidak bisa memasang header; header hanya berlaku untuk yang di-host di Vercel.

SRI untuk skrip pihak ketiga (belum dipasang, butuh internet)
Jalankan di komputermu, lalu tempel hasilnya sebagai atribut `integrity`:
    curl -sL https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js | openssl dgst -sha384 -binary | openssl base64 -A
    curl -sL https://unpkg.com/leaflet@1.9.4/dist/leaflet.js | openssl dgst -sha384 -binary | openssl base64 -A
    curl -sL https://unpkg.com/leaflet@1.9.4/dist/leaflet.css | openssl dgst -sha384 -binary | openssl base64 -A
Format: `integrity="sha384-HASIL" crossorigin="anonymous"`. Lebih aman lagi: simpan file-file itu di folder proyek dan muat dari `'self'`.

Lainnya (di luar kode)
- Di Google Cloud Console > Credentials, batasi API key Firebase ke domain situsmu (HTTP referrers).
- Pertimbangkan Firebase App Check supaya hanya aplikasimu yang bisa memanggil Firestore.
- Pasang budget alert di Firebase agar lonjakan pemakaian ketahuan.
