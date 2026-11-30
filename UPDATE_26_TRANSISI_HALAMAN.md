# Update 26 (v48) — Transisi antar halaman

Basis: AbsenIn-v47.

- Transisi antar halaman memakai View Transitions bawaan browser (`@view-transition { navigation: auto }`). Berlaku saat berpindah antar halaman dalam satu situs (dashboard, tambah anggota, dll.) di Chrome Android 126+.
- Halaman lama memudar dan bergeser ke kiri, halaman baru masuk dari kanan.
- Cadangan untuk browser tanpa View Transitions: isi `main` naik pelan saat halaman dibuka.
- Mode hemat animasi dan "kurangi gerakan" di sistem mematikan kedua efek.
- Halaman masuk/daftar (`index.html`) tidak punya `main`, jadi tidak ikut animasi cadangan, tetapi transisi antar halamannya tetap berlaku.
- Tidak ada perubahan backend, aturan Firestore, atau struktur data.
