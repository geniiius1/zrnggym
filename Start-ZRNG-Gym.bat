@echo off
title ZRNG GYM - Local Coaching Database
setlocal

cd /d "%~dp0"

where node >nul 2>&1
if %errorlevel% neq 0 (
  echo.
  echo [ERROR] Node.js 22.13+ or Node.js 24 LTS is required on this PC.
  echo Please download and install Node.js LTS from: https://nodejs.org/
  echo After installing Node.js, double-click Start-ZRNG-Gym.bat again.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo First-time setup: Installing application packages...
  call npm install --omit=dev
  if %errorlevel% neq 0 (
    call npm install
  )
)

if not exist "dist\server\index.js" (
  echo Building application for local launch...
  call npm install
  call npm run build
)

if not exist ".env" (
  echo PORT=3000> .env
  echo DATA_DIR=./data>> .env
  echo DEMO_MODE=false>> .env
)

echo.
echo Starting ZRNG GYM Local Server...
echo Your browser will open at http://localhost:3000
echo Keep this window open while using the gym database.
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000"
node dist/server/index.js
pause

