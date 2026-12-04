FROM node:18-bullseye

# Update dan install python & ffmpeg (dibutuhkan untuk yt-dlp)
RUN apt-get update && apt-get install -y python3 ffmpeg

WORKDIR /app

# Copy file konfigurasi npm
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy seluruh kode backend
COPY . .

# Hugging Face Spaces secara default mengekspos port 7860
ENV PORT=7860
EXPOSE 7860

# Jalankan server
CMD ["npm", "start"]
