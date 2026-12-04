# Mp3 Music Downloader

Aplikasi web untuk mencari, memutar, dan mengunduh audio MP3 dari YouTube Music.

> **Catatan penggunaan:** Mengunduh konten dari YouTube melanggar Ketentuan Layanan YouTube. Gunakan aplikasi ini hanya untuk konten yang kamu miliki haknya atau yang berlisensi bebas untuk diunduh. Pengembang tidak bertanggung jawab atas penyalahgunaan.

![beranda](screenshot/beranda.png)
![pencarian](screenshot/pencarian.png)

## Fitur

- Pencarian lagu, album, dan playlist
- Pemutar musik dengan equalizer 5 pita
- Preset equalizer (Bass Boost, Rock, Acoustic, dan lainnya)
- Unduh audio dalam format MP3
- Daftar lagu yang sedang populer
- Riwayat pencarian dan unduhan disimpan di browser
- Tema gelap

## Teknologi

- **Frontend:** React, Vite, PWA
- **Backend:** Node.js, Express
- **Pemrosesan audio:** yt-dlp, ffmpeg
- **Android:** Capacitor

## Prasyarat

Pastikan sudah terpasang:

- [Node.js](https://nodejs.org/) versi 18 atau lebih baru
- [yt-dlp](https://github.com/yt-dlp/yt-dlp#installation) dan bisa dipanggil dari terminal
- [ffmpeg](https://ffmpeg.org/download.html) dan bisa dipanggil dari terminal

Cek dengan perintah:

```bash
node -v
yt-dlp --version
ffmpeg -version
```

## Cara Menjalankan

### 1. Backend

```bash
cd backend
npm install
node server.js
```

Backend berjalan di port yang tertulis di `server.js`.

### 2. Frontend

Buka terminal baru:

```bash
cd frontend
npm install
npm run dev
```

Buka [http://localhost:5173](http://localhost:5173) di browser.

## Membangun APK Android

Aplikasi memakai Capacitor. Setelah frontend berjalan normal:

```bash
cd frontend
npm run build
npx cap sync android
npx cap open android
```

Build APK dilakukan dari Android Studio.

## Struktur Proyek

```
backend/    Server Express dan pemanggil yt-dlp
frontend/   Aplikasi React dan konfigurasi Capacitor
```