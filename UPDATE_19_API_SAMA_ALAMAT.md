# Update 19 (v41) — API dipanggil di alamat yang sama (perbaikan form Ajukan akun di domain sendiri)

Basis: AbsenIn-v40.zip (UPDATE_18 dipertahankan, `api/_cors.js` tidak diubah).

- Gejala: di `abseninku.biz.id` form Ajukan akun gagal ("Tidak bisa menghubungi server"), sedangkan di `absenin-one.vercel.app` berhasil. Kedua domain memakai deployment Vercel yang sama (terlihat di halaman deployment).
- Penyebab yang dituju: halaman di `abseninku.biz.id` memanggil API di alamat lain (`absenin-one.vercel.app`) sehingga menjadi permintaan lintas-domain yang bisa gagal (CORS atau proteksi deployment), padahal API ada di deployment yang sama.
- Perbaikan: `firebase.js` (`API_BASE`, dipakai 6 pemanggilan API) dan `auth-ui.js` kini memanggil `/api/...` di alamat yang sama dengan halaman. Hanya jika halaman dibuka dari GitHub Pages (`*.github.io`), alamat Vercel penuh tetap dipakai.
- Tidak ada perubahan backend, aturan Firestore, atau struktur data.
