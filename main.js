const { app, BrowserWindow } = require('electron');
const path = require('path');
const http = require('http');

const PORT = 3123;
const URL = `http://127.0.0.1:${PORT}`;
process.env.PORT = String(PORT);

// Jalankan backend (Express + frontend) di dalam aplikasi
require(path.join(__dirname, 'backend', 'server.js'));

// Tunggu sampai server siap sebelum membuka jendela
function waitForServer(retries = 50) {
    return new Promise((resolve, reject) => {
        const attempt = (left) => {
            http.get(URL, (res) => {
                res.resume();
                resolve();
            }).on('error', () => {
                if (left <= 0) return reject(new Error('Server did not start'));
                setTimeout(() => attempt(left - 1), 200);
            });
        };
        attempt(retries);
    });
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1100,
        height: 760,
        title: 'Music Downloader',
        autoHideMenuBar: true,
        icon: path.join(__dirname, 'assets', 'icon.png'),
      });
    win.loadURL(URL);
}

app.whenReady().then(async () => {
    await waitForServer();
    createWindow();
});

app.on('window-all-closed', () => app.quit());