const express = require('express');
const YTMusic = require('ytmusic-api');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const http = require('http');
const ffmpegPath = require('ffmpeg-static');

// Saat dibungkus Electron, file di dalam app.asar tidak bisa dijalankan.
// Path binary harus diganti ke folder app.asar.unpacked.
const unpack = (p) => p ? p.replace(`${path.sep}app.asar${path.sep}`, `${path.sep}app.asar.unpacked${path.sep}`) : p;

const ytdlpBin = unpack(path.join(
    __dirname, '..', 'node_modules', 'yt-dlp-exec', 'bin',
    process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp'
));
const ytDlp = require('yt-dlp-exec').create(ytdlpBin);
const ffmpegBin = unpack(ffmpegPath);

const FRONTEND_DIST = path.join(__dirname, '..', 'frontend', 'dist');
const TEMP_DIR = os.tmpdir();

const app = express();
app.use(express.json());
app.use(express.static(FRONTEND_DIST));

const ytmusic = new YTMusic();

(async () => {
    try {
        await ytmusic.initialize();
        console.log('YTMusic API initialized.');
    } catch (err) {
        console.error('Failed to initialize YTMusic API', err);
    }
})();

// Search - returns mixed results (songs, albums, playlists)
app.get('/api/search', async (req, res) => {
    try {
        const query = req.query.q;
        if (!query) return res.status(400).json({ error: 'Query is required' });

        const results = await ytmusic.search(query);
        res.json(results.filter(Boolean));
    } catch (err) {
        console.error('Search error:', err);
        res.status(500).json({ error: 'Search failed' });
    }
});

// Trending / Home sections
app.get('/api/trending', async (req, res) => {
    try {
        const sections = await ytmusic.getHomeSections();
        const songs = sections
            .flatMap(s => s.contents || [])
            .filter(i => i && i.videoId && (i.type === 'SONG' || i.type === 'VIDEO'))
            .slice(0, 20);
        res.json(songs);
    } catch (err) {
        console.error('Trending error:', err);
        res.status(500).json({ error: 'Failed to fetch trending' });
    }
});

// Autocomplete suggestions
app.get('/api/suggestions', async (req, res) => {
    try {
        const query = req.query.q;
        if (!query) return res.json([]);

        const suggestions = await ytmusic.getSearchSuggestions(query);
        const parsed = suggestions
            .map(s => typeof s === 'string' ? s : (s.query || s.title || null))
            .filter(Boolean);
        res.json(parsed);
    } catch (err) {
        console.error('Suggestions error:', err);
        res.json([]);
    }
});

// Proxy helper: follows HTTP/HTTPS redirects and pipes to response
function proxyAudio(url, reqHeaders, res) {
    const protocol = url.startsWith('https') ? https : http;
    const options = {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            ...(reqHeaders.range && { 'Range': reqHeaders.range })
        }
    };

    protocol.get(url, options, (proxyRes) => {
        if (proxyRes.statusCode === 301 || proxyRes.statusCode === 302 || proxyRes.statusCode === 307) {
            return proxyAudio(proxyRes.headers.location, reqHeaders, res);
        }

        delete proxyRes.headers['access-control-allow-origin'];
        delete proxyRes.headers['access-control-allow-credentials'];

        const headers = {
            ...proxyRes.headers,
            'Content-Type': proxyRes.headers['content-type'] || 'audio/webm',
        };

        res.writeHead(proxyRes.statusCode, headers);
        proxyRes.pipe(res);
    }).on('error', (e) => {
        console.error('Proxy error:', e.message);
        if (!res.headersSent) res.status(500).json({ error: 'Proxy failed' });
    });
}

// Stream audio
app.get('/api/stream', async (req, res) => {
    try {
        const videoId = req.query.id;
        if (!videoId) return res.status(400).json({ error: 'Video ID is required' });

        const url = `https://music.youtube.com/watch?v=${videoId}`;

        const streamInfo = await ytDlp(url, {
            dumpJson: true,
            format: 'bestaudio',
        });

        if (streamInfo && streamInfo.url) {
            proxyAudio(streamInfo.url, req.headers, res);
        } else {
            res.status(404).json({ error: 'Stream not found' });
        }
    } catch (err) {
        console.error('Stream error:', err.message);
        res.status(500).json({ error: 'Stream failed. YouTube may be rate-limiting. Try again in a few minutes.' });
    }
});

// Download as MP3
app.get('/api/download', async (req, res) => {
    try {
        const videoId = req.query.id;
        const title = req.query.title || 'audio';
        if (!videoId) return res.status(400).json({ error: 'Video ID is required' });

        const url = `https://music.youtube.com/watch?v=${videoId}`;
        const tempId = crypto.randomBytes(8).toString('hex');
        const tempPath = path.join(TEMP_DIR, `${tempId}.mp3`);

        console.log(`Downloading ${videoId} to ${tempPath}`);

        await ytDlp(url, {
            extractAudio: true,
            audioFormat: 'mp3',
            audioQuality: '0',
            ffmpegLocation: ffmpegBin,
            output: tempPath,
        });

        const targetFile = fs.existsSync(tempPath)
            ? tempPath
            : fs.readdirSync(TEMP_DIR).map(f => path.join(TEMP_DIR, f)).find(f => f.includes(tempId) && f.endsWith('.mp3'));

        if (targetFile) {
            res.download(targetFile, `${title}.mp3`, () => {
                if (fs.existsSync(targetFile)) fs.unlinkSync(targetFile);
            });
        } else {
            res.status(500).json({ error: 'Download failed, file not found' });
        }
    } catch (err) {
        console.error('Download error:', err.message);
        res.status(500).json({ error: 'Download failed. YouTube may be rate-limiting.' });
    }
});

// Serve React app for any non-API GET (SPA fallback)
app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
        return res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
    }
    next();
});

const PORT = Number(process.env.PORT) || 3123;
app.listen(PORT, '127.0.0.1', () => {
    console.log(`Server running on http://127.0.0.1:${PORT}`);
});

module.exports = app;