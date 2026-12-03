@echo off
title GMR Aero Technic Server Launcher
cd /d "%~dp0"
echo =========================================================
echo  Starting GMR Aero Technic MRO Base Local Server...
echo =========================================================
echo.
echo Launching Express backend (Port 5000) & Vite frontend (Port 3000)...
start "GMR Aero Server" /min cmd /k "cmd /c npm run dev"

echo Waiting for server to initialize...
timeout /t 3 >nul

echo Opening GMR Hangar Booking App in your browser...
start http://localhost:3000

echo.
echo =========================================================
echo  Server is now running in the background!
echo =========================================================
pause
