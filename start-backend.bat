@echo off
cd /d %~dp0
echo [YourBox] Starting backend on http://localhost:3000
npm run dev:backend
pause
