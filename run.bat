@echo off
echo =========================================
echo    Menjalankan Music Downloader Lokal
echo =========================================
echo.

echo [1/3] Menyalakan Backend Server...
cd backend
start "Backend Server" cmd /k "npm start"
cd ..

echo [2/3] Menyalakan Frontend Server...
cd frontend
start "Frontend Server" cmd /k "npm run dev"
cd ..

echo.
echo [3/3] Menunggu server siap...
timeout /t 5 /nobreak >nul

echo Membuka browser...
start http://localhost:5173

echo.
echo Selesai! Jika browser tidak terbuka otomatis, buka http://localhost:5173 secara manual.
echo Biarkan dua jendela hitam (CMD) tetap terbuka selama Anda menggunakan aplikasi.
pause
