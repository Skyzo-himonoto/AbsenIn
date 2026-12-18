# AbsenIn

Aplikasi absensi anggota untuk satu eskul robotik. Berupa PWA (HTML, CSS, JavaScript biasa) dengan backend API di Vercel, data di Firebase (Auth + Firestore), dan rekap ke Google Sheets.

**Versi:** 6.0.0 · **Node:** 22.x · **Domain:** abseninku.biz.id

---

## Fitur

- **Absen dengan QR dan GPS.** Validasi dilakukan di server: token QR, jam, dan radius dari sekolah. Siswa tidak bisa membaca token QR langsung.
- **Izin dan koreksi.** Siswa mengajukan izin, pengurus atau sekretaris menyetujui atau menolak. Notifikasi push dikirim ke pengurus.
- **Kas.** Pembayaran kas per bulan, dengan pengingat otomatis untuk yang menunggak.
- **Pengumuman dan pengingat.** Pengingat kegiatan besok dikirim otomatis tiap hari.
- **Notifikasi push** (Firebase Cloud Messaging) ke semua anggota atau satu anggota.
- **Permintaan akun.** Calon anggota mengajukan akun, pengurus yang menyetujui.
- **Rekap ke Google Sheets** untuk izin, kas, dan kehadiran.
- **Statistik, grafik, dan kalender** kehadiran.
- **Cadangan dan pemulihan** data (mode aman, tidak pernah menimpa data yang ada).
- **Tema per halaman** dan tampilan mobile-first.

## Peran

| Peran | Hak utama |
|---|---|
| **Siswa** | Absen, mengajukan izin, melihat riwayat sendiri |
| **Sekretaris** | Mengelola izin, absen, rekap, jadwal, pengumuman |
| **Pengurus** | Semua hak sekretaris, plus kas, akun anggota, peran, status akun, pemulihan data |

Peran disimpan di Firestore dan diperiksa di server (`api/`) setiap request.

## Teknologi

- **Frontend:** HTML, CSS, JavaScript (ES module). Tanpa framework, tanpa bundler.
- **Autentikasi:** Firebase Authentication (email + password dengan ID anggota sebagai email `ID@absenin.local`).
- **Database:** Cloud Firestore. Aturan akses ada di `firestore.rules`.
- **Backend:** Vercel Serverless Functions (`api/`), dengan `firebase-admin`.
- **Rekap:** Google Sheets API (token akun layanan dibuat sendiri, tanpa dependensi tambahan).
- **Notifikasi:** Firebase Cloud Messaging (`firebase-admin` messaging di `api/_push.js`). Kunci VAPID publik untuk browser ada di `firebase.js`.
- **Cron:** Vercel Cron (dikonfigurasi di `vercel.json`).

## Struktur

```
.
├── index.html                 # Login dan permintaan akun
├── dashboard-pengurus.html    # Dashboard pengurus
├── dashboard-sekretaris.html  # Dashboard sekretaris
├── dashboard-siswa.html       # Dashboard siswa
├── robotik.html               # Halaman robotik
├── verifikasi.html            # Verifikasi
├── tambah-anggota.html        # Tambah anggota
├── app.js                     # Logika utama dan login
├── firebase.js                # Inisialisasi Firebase dan helper fetch
├── api/                       # Endpoint serverless (lihat di bawah)
├── firestore.rules            # Aturan akses Firestore
├── vercel.json                # Header keamanan, CSP (report-only), cron
├── manifest.webmanifest       # Manifest PWA
├── styles.css, ui-refresh.css # Gaya utama
├── login-v3.css, ui-clean.css # Gaya login dan tema
├── *.js                       # Modul per fitur (absen, izin, kas, kalender, dll.)
├── downloads/                 # Berkas unduhan (APK dan versi)
├── deploy/                    # Panduan PWA dan TWA (pembungkus APK)
├── auto.sh                    # Backup Git otomatis tiap jam (lihat catatan di bawah)
├── Code.gs                    # Versi lama berbasis Google Apps Script (tidak dipakai API baru)
└── *.md                       # Catatan pembaruan dan panduan setup
```

## Endpoint API

Semua endpoint ada di `api/`. Endpoint yang mengubah data memeriksa token Firebase dan peran pengguna.

| Endpoint | Metode | Fungsi |
|---|---|---|
| `/api/attend` | POST | Absen. Validasi token QR, jam, dan radius di server |
| `/api/izin-notify` | POST | Notifikasi pengurus setelah izin diajukan. Sekali per izin |
| `/api/sync-izin` | POST | Rekap izin ke Google Sheets (tab `leavesizin`) |
| `/api/sync-kas` | POST | Rekap kas ke Google Sheets (tab `kas`). Hanya pengurus |
| `/api/signup` | POST | Permintaan akun (publik, dibatasi rate limit) |
| `/api/admin/create-member` | POST | Membuat akun anggota |
| `/api/admin/notify` | POST | Notifikasi push ke semua atau satu anggota |
| `/api/admin/reset-password` | POST | Reset password anggota |
| `/api/admin/set-status` | POST | Aktifkan atau nonaktifkan akun. Hanya pengurus |
| `/api/admin/restore` | POST | Pulihkan cadangan (mode aman). Hanya pengurus |
| `/api/cron/reminder` | GET | Pengingat pengumuman besok. Dipanggil Vercel Cron |
| `/api/cron/kas` | GET | Pengingat kas menunggak. Dipanggil Vercel Cron |

Pembantu (awalan `_`, bukan endpoint): `_cors.js`, `_push.js`, `_sheets.js`.

## Jadwal (Vercel Cron)

| Jadwal | Endpoint |
|---|---|
| Tiap hari 07.00 (UTC) | `/api/cron/reminder` |
| Tiap hari 01.00 (UTC) | `/api/cron/kas` |

## Variabel lingkungan

Atur di **Vercel → Project → Settings → Environment Variables**. Jangan pernah commit nilai rahasia ke repo.

| Nama | Wajib | Keterangan |
|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Ya | Kredensial akun layanan Firebase (JSON) |
| `SPREADSHEET_ID` | Ya | ID Google Spreadsheet untuk rekap |
| `CRON_SECRET` | Ya | Rahasia untuk memanggil endpoint cron |
| `IP_SALT` | Disarankan | Garam untuk hash IP pada rate limit |
| `ALLOWED_ORIGINS` | Opsional | Domain frontend yang diizinkan (dipisah koma). Bawaan: `skyzo-himonoto.github.io`, `abseninku.biz.id`, `www.abseninku.biz.id`, `absenin-one.vercel.app` |
| `ADD_MEMBER_PASSWORD` | Opsional | Password untuk endpoint tambah anggota |
| `SHEET_TAB_KEHADIRAN` | Opsional | Nama tab kehadiran. Bawaan: `status kehadiran ` (ada spasi di akhir) |
| `SHEET_TAB_IZIN` | Opsional | Nama tab izin. Bawaan: `leavesizin` |
| `SHEET_TAB_KAS` | Opsional | Nama tab kas. Bawaan: `kas` |

Notifikasi push memakai Firebase Cloud Messaging. Server tidak membutuhkan kunci VAPID; cukup `FIREBASE_SERVICE_ACCOUNT_JSON`.

## Setup

Panduan lengkap ada di `FIREBASE_SETUP.md` dan `VERCEL_BACKEND_SETUP.md`. Ringkasannya:

1. **Firebase.** Buat proyek, aktifkan Authentication (Email/Password) dan Firestore. Terapkan `firestore.rules`. Buat akun layanan dan simpan JSON-nya di `FIREBASE_SERVICE_ACCOUNT_JSON`.
2. **Google Sheets.** Buat spreadsheet, beri akses **Editor** ke email akun layanan. Isi `SPREADSHEET_ID`.
3. **Vercel.** Hubungkan repo, atur semua variabel lingkungan wajib, lalu deploy. Cron aktif otomatis dari `vercel.json`.
4. **Akun pertama.** Belum ada skrip setup otomatis di repo. Buat akun pengurus pertama secara manual (lihat `FIREBASE_SETUP.md`), lalu masuk dan lanjutkan dari dashboard.
5. **Domain.** Tambahkan domain ke `ALLOWED_ORIGINS` jika frontend dibuka dari domain lain.

## Keamanan

- Autentikasi lewat Firebase; setiap API memverifikasi token dan peran.
- Token QR tidak bisa dibaca siswa. Absen divalidasi di server.
- Rate limit untuk endpoint publik (`/api/signup`).
- Header keamanan di `vercel.json` (`X-Frame-Options: DENY`, HSTS, `nosniff`, Permissions-Policy).
- CSP masih **Report-Only**, belum memblokir. Lihat `SECURITY_UPDATE_*.md`.
- Pemulihan cadangan tidak pernah menimpa atau menghapus data yang sudah ada.

## Pengujian

Panduan pengujian manual ada di `TESTING.md`. Untuk perubahan UI, cek di lebar layar 360 dan 390 px.

## Catatan: auto.sh

`auto.sh` menjalankan loop yang tiap jam melakukan `git add .`, `git commit`, dan `git push`. Jangan jalankan di mesin yang memegang kredensial rahasia tanpa `.gitignore` yang benar, dan pastikan file rahasia tidak ikut ter-commit.

## Riwayat pembaruan

Catatan setiap pembaruan ada di file `UPDATE_*.md` (dari `UPDATE_1` sampai `UPDATE_190`).

## Lisensi

Belum ditentukan. Tambahkan berkas `LICENSE` sebelum membuka repo ke publik.
