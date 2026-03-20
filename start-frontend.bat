@echo off
cd /d %~dp0
echo [YourBox] Starting frontend on http://localhost:5173
npm run dev:frontend
pause
