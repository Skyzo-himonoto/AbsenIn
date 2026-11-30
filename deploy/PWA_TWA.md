# Dari PWA ke APK (TWA)

Hasil: aplikasi Android yang membuka abseninku.biz.id tanpa bilah alamat Chrome, tanpa tombol install, dan notifikasinya memakai nama AbsenIn.

## Kenapa TWA dan bukan "Tambah ke layar utama"
- Pintasan dari Chrome tetap berjalan di dalam Chrome, sehingga notifikasi dan tampilannya bisa terlihat seperti Chrome.
- APK (TWA) punya nama paket sendiri (`id.abseninku.app`). Notifikasi dan ikonnya memakai identitas AbsenIn.
- Setelah APK terpasang, tidak ada tombol "Pasang" atau "Download" di dalamnya.

## Langkah 1: persiapan di VPS
1. Pastikan `https://abseninku.biz.id/manifest.webmanifest` bisa dibuka dan ikon 512 px ada.
2. Pastikan `https://abseninku.biz.id/.well-known/assetlinks.json` bisa dibuka (file ini ada di folder `.well-known/` di web).

## Langkah 2: buat APK dengan PWABuilder (paling mudah, tanpa Android Studio)
1. Buka pwabuilder.com, masukkan `https://abseninku.biz.id`, lalu pilih **Package for stores → Android**.
2. Isi **Package ID** `id.abseninku.app`, nama aplikasi, dan versi.
3. Pilih **Generate new signing key** (simpan file keystore dan passwordnya di tempat aman, hanya kamu yang pegang).
4. Unduh paket. Di dalamnya ada `assetlinks.json` dan APK/AAB.
5. Salin **SHA-256 fingerprint** dari paket itu ke `.well-known/assetlinks.json` (ganti `GANTI_SHA256_DARI_KEYSTORE`), lalu deploy ulang `web/`.

## Langkah 3: uji
1. Hapus dulu pintasan PWA yang sudah dibuat dari Chrome (supaya tidak ada dua aplikasi).
2. Pasang APK di HP. Buka: harus langsung tampil AbsenIn tanpa bilah Chrome.
3. Uji notifikasi (tes nomor 6 di TESTING.md) dan izin lokasi untuk absen QR.

## Untuk Play Store (opsional)
Butuh akun Google Play Console (sekali bayar). Upload file AAB yang sama. Simpan keystore: jika hilang, pembaruan aplikasi tidak bisa dikirim lagi.
