@echo off
echo Stopping all project services...

echo Stopping Vite / Node / Hardhat processes...
taskkill /F /IM node.exe /T 2>nul

echo Stopping Java Backend...
taskkill /F /IM java.exe /T 2>nul

echo Stopping MySQL Server...
taskkill /F /IM mysqld.exe /T 2>nul

echo All services stopped.
pause
