import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Mp3 Music Downloader',
        short_name: 'Mp3Downloader',
        description: 'Cari, putar, dan unduh lagu MP3 kualitas terbaik.',
        theme_color: '#05050f',
        background_color: '#05050f',
        display: 'standalone',
        icons: [
          {
            src: 'https://cdn-icons-png.flaticon.com/512/3293/3293810.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ]
})
