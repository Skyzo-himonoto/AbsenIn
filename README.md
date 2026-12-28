# AbsenIn

Aplikasi absensi anggota untuk satu eskul robotik. Berupa PWA (HTML, CSS, JavaScript biasa) dengan backend API di Vercel, data di Firebase (Auth + Firestore), lampiran di Supabase Storage, dan rekap ke Google Sheets.

**Versi:** 3.0.0 · **Node:** 22.x · **Domain:** abseninku.biz.id

---

## Fitur

- **Absen dengan QR dan GPS.** Validasi dilakukan di server: token QR, jam, dan radius dari sekolah. Siswa tidak bisa membaca token QR langsung.
- **Absen manual.** Untuk anggota yang HP-nya mati atau GPS bermasalah. Tercatat dengan metode "Manual".
- **Izin dan koreksi.** Siswa mengajukan izin, pengurus atau sekretaris menyetujui atau menolak. Bisa juga lewat perintah `/izin` di obrolan.
- **Kas.** Pembayaran kas per bulan, dengan pengingat otomatis untuk yang menunggak.
- **Pengumuman dan pengingat.** Pengingat kegiatan besok dikirim otomatis tiap hari.
- **Notifikasi push** (Firebase Cloud Messaging) ke semua anggota, satu anggota, atau saat ada pesan baru di obrolan.
- **Obrolan umum.** Ruang obrolan bersama untuk semua anggota aktif, dengan:
  - Pesan teks sampai 500 karakter.
  - Lampiran berupa foto, video, dan berkas (PDF, Word, Excel, PowerPoint, TXT, ZIP). Lampiran diunggah ke Supabase Storage. Foto dikecilkan di browser sebelum dikirim.
  - Balasan, reaksi emoji, pesan disematkan (pengurus), laporan pesan, dan blokir akun pribadi.
  - Perintah `/` dengan popup dan filter: `/help`, `/cari`, `/pin`, `/profil`, `/izin`, `/telat`, `/jadwal`, `/rekap`, dan lainnya. Perintah yang belum aktif diberi tanda.
- **Profil anggota.** Foto, sampul, nama tampilan, bio, dan profil privat. Profil privat hanya menampilkan nama dan foto kepada anggota lain. Pengurus dan sekretaris tetap bisa melihat semuanya.
- **Lencana dan riwayat kehadiran** di kartu profil (bulan ini).
- **Permintaan akun.** Calon anggota mengajukan akun, pengurus yang menyetujui.
- **Rekap ke Google Sheets** untuk izin, kas, dan kehadiran. Rekap kehadiran bulanan per anggota bisa diunduh sebagai CSV.
- **Statistik, grafik, dan kalender** kehadiran.
- **Cadangan dan pemulihan** data (mode aman, tidak pernah menimpa data yang ada).
- **PWA.** Bisa di-install ke layar utama. Ada versi APK lewat TWA (lihat `deploy/PWA_TWA.md`).
- **Tema per halaman** dan tampilan mobile-first.

## Peran

| Peran | Hak utama |
|---|---|
| **Siswa** | Absen, mengajukan izin, melihat riwayat sendiri, obrolan, profil sendiri |
| **Sekretaris** | Mengelola izin, absen manual, rekap, jadwal, pengumuman, sematan obrolan |
| **Pengurus** | Semua hak sekretaris, plus kas, akun anggota, peran, status akun, pemulihan data |

Peran disimpan di Firestore dan diperiksa di server (`api/`) setiap request.

## Teknologi

- **Frontend:** HTML, CSS, JavaScript (ES module). Tanpa framework, tanpa bundler.
- **Autentikasi:** Firebase Authentication (email + password dengan ID anggota sebagai email `ID@absenin.local`).
- **Database:** Cloud Firestore. Aturan akses ada di `firestore.rules`. Aturan untuk fitur tertentu juga ada di berkas `rules-*.txt`.
- **Lampiran obrolan:** Supabase Storage, bucket `obrolan` (publik, path acak per pengguna).
- **Backend:** Vercel Serverless Functions (`api/`) dengan `firebase-admin`. Logika tambahan ada di `lib/admin/`.
- **Rekap:** Google Sheets API (token akun layanan dibuat sendiri, tanpa dependensi tambahan).
- **Notifikasi:** Firebase Cloud Messaging lewat `api/_push.js`.
- **Cron:** Vercel Cron (dikonfigurasi di `vercel.json`).

## Struktur

```
.
├── index.html                 # Login dan permintaan akun
├── dashboard-pengurus.html    # Dashboard pengurus
├── dashboard-sekretaris.html  # Dashboard sekretaris
├── dashboard-siswa.html       # Dashboard siswa
├── obrolan.html, obrolan.js   # Obrolan umum (teks, lampiran, reaksi, perintah /)
├── rekap.html, rekap.js       # Rekap kehadiran bulanan (pengurus dan sekretaris)
├── profil.js, settings.js     # Profil, privasi, dan pengaturan
├── hub.js                     # Menu utama dan navigasi
├── beranda.js                 # Beranda dan grafik kehadiran
├── app.js                     # Logika utama dan login
├── firebase.js                # Inisialisasi Firebase dan helper fetch
├── api/                       # Endpoint serverless (lihat di bawah)
├── lib/admin/                 # Logika yang dipanggil dari api/admin/reset-password.js
├── firestore.rules            # Aturan akses Firestore
├── rules-*.txt                # Potongan aturan untuk fitur tertentu (sudah tergabung di firestore.rules)
├── vercel.json                # Header keamanan, CSP (report-only), cron
├── manifest.webmanifest       # Manifest PWA
├── sw.js                      # Service worker (cache shell)
├── styles.css, ui-*.css       # Gaya utama dan tema
├── login-v3.css               # Gaya halaman login
├── downloads/                 # Berkas unduhan (APK dan versi)
├── deploy/                    # Panduan PWA dan TWA (pembungkus APK)
├── auto.sh                    # Backup Git otomatis tiap jam (lihat catatan di bawah)
├── Code.gs                    # Versi lama berbasis Google Apps Script (tidak dipakai API baru)
└── *.md                       # Catatan pembaruan dan panduan setup
```

## Endpoint API

Semua endpoint ada di `api/`. Endpoint yang mengubah data memeriksa token Firebase dan peran pengguna. Batas paket Vercel Hobby adalah 12 function, jadi fungsi tambahan dipasang sebagai `action` di `api/admin/reset-password.js`.

| Endpoint | Metode | Fungsi |
|---|---|---|
| `/api/attend` | POST | Absen. Validasi token QR, jam, dan radius di server |
| `/api/izin-notify` | POST | Notifikasi pengurus setelah izin diajukan. Sekali per izin |
| `/api/sync-izin` | POST | Rekap izin ke Google Sheets (tab `leavesizin`) |
| `/api/sync-kas` | POST | Rekap kas ke Google Sheets (tab `kas`). Hanya pengurus |
| `/api/signup` | POST | Permintaan akun (publik, dibatasi rate limit) |
| `/api/admin/create-member` | POST | Membuat akun anggota |
| `/api/admin/notify` | POST | Notifikasi push ke semua atau satu anggota |
| `/api/admin/reset-password` | POST | Dispatcher. `action` bisa: reset password (default), `update-member`, `bulk-password`, `upload-url` (link unggah Supabase), `delete-file` (hapus lampiran), `notif-obrolan` (push pesan baru) |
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
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Ya | Kredensial akun layanan Firebase (JSON). Dipakai API dan notifikasi |
| `SPREADSHEET_ID` | Ya | ID Google Spreadsheet untuk rekap |
| `CRON_SECRET` | Ya | Rahasia untuk memanggil endpoint cron |
| `SUPABASE_URL` | Ya (untuk lampiran) | URL project Supabase, bentuknya `https://xxxx.supabase.co`. Jenis: Config |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya (untuk lampiran) | Kunci service role Supabase. Jenis: **Secret**, jangan ditaruh di kode |
| `IP_SALT` | Disarankan | Garam untuk hash IP pada rate limit |
| `ALLOWED_ORIGINS` | Opsional | Domain frontend yang diizinkan (dipisah koma). Bawaan: `skyzo-himonoto.github.io`, `abseninku.biz.id`, `www.abseninku.biz.id`, `absenin-one.vercel.app` |
| `ADD_MEMBER_PASSWORD` | Opsional | Password untuk endpoint tambah anggota |
| `SHEET_TAB_KEHADIRAN` | Opsional | Nama tab kehadiran. Bawaan: `status kehadiran ` (ada spasi di akhir) |
| `SHEET_TAB_IZIN` | Opsional | Nama tab izin. Bawaan: `leavesizin` |
| `SHEET_TAB_KAS` | Opsional | Nama tab kas. Bawaan: `kas` |

Notifikasi push memakai Firebase Cloud Messaging. Server cukup memakai `FIREBASE_SERVICE_ACCOUNT_JSON`.

## Setup

Panduan lengkap ada di `FIREBASE_SETUP.md` dan `VERCEL_BACKEND_SETUP.md`. Ringkasannya:

1. **Firebase.** Buat proyek, aktifkan Authentication (Email/Password) dan Firestore. Terapkan `firestore.rules`. Buat akun layanan dan simpan JSON-nya di `FIREBASE_SERVICE_ACCOUNT_JSON`.
2. **Supabase.** Buat project, lalu buat bucket Storage bernama `obrolan` dengan opsi **Public bucket**. Isi `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY`.
3. **Google Sheets.** Buat spreadsheet, beri akses **Editor** ke email akun layanan. Isi `SPREADSHEET_ID`.
4. **Vercel.** Hubungkan repo, atur semua variabel lingkungan wajib, lalu deploy. Cron aktif otomatis dari `vercel.json`.
5. **Akun pertama.** Belum ada skrip setup otomatis di repo. Buat akun pengurus pertama secara manual (lihat `FIREBASE_SETUP.md`), lalu masuk dan lanjutkan dari dashboard.
6. **Domain.** Tambahkan domain ke `ALLOWED_ORIGINS` jika frontend dibuka dari domain lain.

Setiap perubahan aturan Firestore (`rules-*.txt`) harus dipublikasikan ulang di Firebase Console → Firestore → Rules.

## Keamanan

- Autentikasi lewat Firebase; setiap API memverifikasi token dan peran.
- Token QR tidak bisa dibaca siswa. Absen divalidasi di server.
- Lampiran obrolan hanya bisa dihapus oleh pemilik atau pengurus/sekretaris. Link lampiran dibatasi ke bucket `obrolan`.
- Profil privat ditegakkan lewat aturan Firestore: sampul dan bio lengkap hanya bisa dibaca pemilik dan pengurus/sekretaris (`profil_detail`).
- Rate limit untuk endpoint publik (`/api/signup`).
- Header keamanan di `vercel.json` (`X-Frame-Options: DENY`, HSTS, `nosniff`, Permissions-Policy).
- CSP masih **Report-Only**, belum memblokir. Lihat `SECURITY_UPDATE_*.md`.
- Pemulihan cadangan tidak pernah menimpa atau menghapus data yang sudah ada.
- Berkas kunci penandatanganan APK (`*.keystore`) dan catatan kata sandinya tidak boleh masuk repo.

## Pengujian

Panduan pengujian manual ada di `TESTING.md`. Untuk perubahan UI, cek di lebar layar 360 dan 390 px. Untuk obrolan dan profil, uji dengan dua akun (satu pengurus, satu siswa).

## Catatan: auto.sh

`auto.sh` menjalankan loop yang tiap jam melakukan `git add .`, `git commit`, dan `git push`. Jangan jalankan di mesin yang memegang kredensial rahasia tanpa `.gitignore` yang benar, dan pastikan file rahasia tidak ikut ter-commit.

## Riwayat pembaruan

Catatan setiap pembaruan ada di file `UPDATE_*.md`. Ringkasan fitur terbaru ada di bagian Fitur di atas.

## Lisensi
Lisensi MIT

# **INDONESIA**
Hak Cipta (c) 2026 Skyzo-himonoto

Dengan ini diberikan izin, tanpa biaya, kepada setiap orang yang memperoleh salinan
perangkat lunak ini dan file dokumentasi terkait ("Perangkat Lunak"), untuk menggunakan
Perangkat Lunak tanpa batasan, termasuk tanpa terbatas pada hak untuk menggunakan,
menyalin, mengubah, menggabungkan, mempublikasikan, mendistribusikan, memberikan
sublisensi, dan/atau menjual salinan Perangkat Lunak, dan untuk mengizinkan orang lain
yang menerima Perangkat Lunak untuk melakukan hal yang sama, dengan ketentuan sebagai berikut:

Pemberitahuan hak cipta di atas dan pemberitahuan izin ini harus dicantumkan dalam semua
salinan atau bagian penting dari Perangkat Lunak.

PERANGKAT LUNAK INI DISEDIAKAN "APA ADANYA", TANPA JAMINAN APA PUN, BAIK TERSURAT
MAUPUN TERSIRAT, TERMASUK NAMUN TIDAK TERBATAS PADA JAMINAN KELAYAKAN UNTUK
DIPERJUALBELIKAN, KESESUAIAN UNTUK TUJUAN TERTENTU, DAN TIDAK MELANGGAR HAK.
DALAM KEADAAN APA PUN, PEMBUAT ATAU PEMEGANG HAK CIPTA TIDAK BERTANGGUNG JAWAB
ATAS KLAIM, KERUSAKAN, ATAU TANGGUNG JAWAB LAINNYA, BAIK DALAM TINDAKAN KONTRAK,
PERBUATAN MELAWAN HUKUM, ATAU LAINNYA, YANG TIMBUL DARI, KELUAR DARI, ATAU
BERHUBUNGAN DENGAN PERANGKAT LUNAK ATAU PENGGUNAAN ATAU TRANSAKSI LAINNYA
DALAM PERANGKAT LUNAK.

'''

# **INGGRIS**
MIT License

Copyright (c) 2026 Skyzo-himonoto

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
