# Music Downloader

<<<<<<< HEAD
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

=======
A Windows desktop app for searching, playing, and downloading songs as MP3 files from YouTube Music.

## Features

- Search for songs, with trending tracks on the search page
- Play songs with a built-in player
- 5-band equalizer with presets (Normal, Bass Boost, Rock, Acoustic, Electronic, Vocal)
- Download songs as MP3
- Search and listening history, stored locally on your computer
- Dark theme

## Download and Run

1. Go to the [Releases](../../releases) page and download `Music Downloader 1.0.0.exe`.
2. Double-click the file. No installation is needed.

Windows SmartScreen or Microsoft Defender may show a warning the first time you run it, because the app is not signed. If you trust the download, click **More info**, then **Run anyway**.

## Requirements

- Windows 10 or 11 (64-bit)
- An internet connection

## Build from Source

Requires [Node.js](https://nodejs.org/) (LTS).

>>>>>>> 76c9aecbf37031cf452cab237d2a69ea29bb13eb
```bash
npm install
npm run dist
```

<<<<<<< HEAD
Backend berjalan di port yang tertulis di `server.js`.

### 2. Frontend

Buka terminal baru:
=======
The portable executable is created in the `dist/` folder.

To run the app without building it:
>>>>>>> 76c9aecbf37031cf452cab237d2a69ea29bb13eb

```bash
npm install
npm start
```

<<<<<<< HEAD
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
=======
## Project Structure

- `main.js`: Electron entry point. Starts the local server and opens the window.
- `backend/`: Express server that handles search, trending, streaming, and downloads.
- `frontend/`: React and Vite user interface.

## Disclaimer

This project is for personal and educational use. Downloading copyrighted music without permission may violate YouTube's Terms of Service and copyright laws in your country. You are responsible for how you use this app. The author does not host or distribute any music.

## Credits

- [yt-dlp](https://github.com/yt-dlp/yt-dlp) for fetching audio
- [FFmpeg](https://ffmpeg.org/) for audio conversion
- [ytmusic-api](https://www.npmjs.com/package/ytmusic-api) for search and trending data
>>>>>>> 76c9aecbf37031cf452cab237d2a69ea29bb13eb
