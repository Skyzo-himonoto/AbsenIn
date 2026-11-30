# Update 23 (v45) — Scroll lebih halus dengan latar, kartu permintaan akun di halaman utama

Basis: AbsenIn-v44.

- Penyebab scroll tersendat: background profil/aplikasi memakai `background-attachment: fixed` pada `body`. Di HP, gambar fixed dicat ulang tiap kali halaman di-scroll. Sekarang gambar ada di lapisan `position: fixed` (`body.has-bg::after`) dengan `transform: translateZ(0)`, dan `body` punya `isolation: isolate` agar warnanya tidak menutupi lapisan itu.
- `settings.js` menyimpan gambar ke variabel CSS `--bgimg` di `<html>`, bukan ke `body`.
- Kartu "AKUN BARU" di halaman utama pengurus dan sekretaris: tampil hanya bila ada permintaan menunggu (`signup_requests` berstatus MENUNGGU). Tombol "Lihat permintaan" membuka Pengaturan > Permintaan akun.
- Tidak ada perubahan backend, aturan Firestore, atau struktur data.
