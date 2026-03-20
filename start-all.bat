@echo off
cd /d %~dp0
echo [YourBox] Starting backend and frontend in two windows...
start "YourBox Backend" cmd /k "cd /d %~dp0 && npm run dev:backend"
start "YourBox Frontend" cmd /k "cd /d %~dp0 && npm run dev:frontend"
echo Done.
pause
