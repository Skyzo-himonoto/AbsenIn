# AbsenIn + Tanya AbsenIn

Halaman login AbsenIn dan fitur chat "Tanya AbsenIn" yang memakai Gemini (`gemini-2.0-flash`). Dipasang di Vercel sebagai static site + Serverless Function.

## Struktur
- `index.html`: halaman login dan chat (frontend)
- `api/tanya.js`: endpoint `POST /api/tanya` (Serverless Function)
- `vercel.json`: routing
- `.env.example`: contoh environment variable
- `package.json`: dependency `@google/generative-ai`

## Cara deploy ke Vercel

1. Buat repo baru di GitHub, lalu upload semua isi folder ini (jangan upload file `.env`).
2. Buka https://vercel.com, pilih **Add New > Project**, lalu pilih repo tersebut.
3. Sebelum klik Deploy, buka bagian **Environment Variables** dan isi:
   - Name: `GEMINI_API_KEY`
   - Value: API key dari Google AI Studio (https://aistudio.google.com/app/apikey)
4. Klik **Deploy**. Setelah selesai, buka URL yang diberikan Vercel.

Kalau sudah terlanjur deploy, tambahkan variable lewat **Settings > Environment Variables**, lalu klik **Redeploy**.

## Jalankan di laptop (opsional)
Pakai Vercel CLI: `npx vercel dev`. Buat file `.env.local` berisi `GEMINI_API_KEY=...` (file ini jangan di-upload ke GitHub).

## Catatan
- API key hanya dibaca dari `process.env.GEMINI_API_KEY` di server, tidak ada di kode frontend.
- Login di halaman ini masih tampilan saja. Belum terhubung ke sistem login AbsenIn.
