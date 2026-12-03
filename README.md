# Music Downloader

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

```bash
npm install
npm run dist
```

The portable executable is created in the `dist/` folder.

To run the app without building it:

```bash
npm install
npm start
```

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
