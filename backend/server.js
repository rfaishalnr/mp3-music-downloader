const express = require('express');
const cors = require('cors');
const YTMusic = require('ytmusic-api');
const ytDlp = require('yt-dlp-exec');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ffmpegPath = require('ffmpeg-static');
const https = require('https');
const http = require('http');

const app = express();
app.use(cors());
app.use(express.json());

const ytmusic = new YTMusic();

// Initialize ytmusic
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
        // Filter out null/undefined results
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
        res.json([]); // Return empty instead of 500 to avoid client errors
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
        // Handle redirects
        if (proxyRes.statusCode === 301 || proxyRes.statusCode === 302 || proxyRes.statusCode === 307) {
            return proxyAudio(proxyRes.headers.location, reqHeaders, res);
        }

        // Remove CORS headers from YouTube response; Express cors() handles it
        delete proxyRes.headers['access-control-allow-origin'];
        delete proxyRes.headers['access-control-allow-credentials'];

        // Set content type to audio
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

// Stream audio (proxied through our server to avoid CORS issues with Web Audio API)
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
        const tempPath = path.join(__dirname, `${tempId}.mp3`);

        console.log(`Downloading ${videoId} to ${tempPath}`);
        
        await ytDlp(url, {
            extractAudio: true,
            audioFormat: 'mp3',
            audioQuality: '0', // Best quality
            ffmpegLocation: ffmpegPath,
            output: tempPath,
        });

        // Find the actual output file
        const targetFile = fs.existsSync(tempPath)
            ? tempPath
            : fs.readdirSync(__dirname).map(f => path.join(__dirname, f)).find(f => f.includes(tempId) && f.endsWith('.mp3'));

        if (targetFile) {
            res.download(targetFile, `${title}.mp3`, () => {
                // Cleanup after sending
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

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
