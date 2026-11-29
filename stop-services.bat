@echo off
setlocal enabledelayedexpansion

echo ========================================================
echo Stopping Blockchain Academic Certificate Verification System
echo ========================================================

echo 1. Stopping frontend and blockchain node on ports 5173 and 8545...
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr /r ":5173.*LISTENING :8545.*LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)
taskkill /F /FI "WINDOWTITLE eq Hardhat Node*" >nul 2>&1
taskkill /F /FI "WINDOWTITLE eq Frontend*" >nul 2>&1

echo 2. Stopping Spring Boot backend on port 8081...
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr /r ":8081.*LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)
taskkill /F /FI "WINDOWTITLE eq Backend*" >nul 2>&1

timeout /t 1 >nul 2>&1 || ping -n 2 127.0.0.1 >nul

echo.
echo Service status summary:
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ports = @(5173, 8545, 8081); foreach ($p in $ports) { $c = New-Object System.Net.Sockets.TcpClient; try { $c.Connect('127.0.0.1', $p); Write-Host \"  Port $p : Still active\"; $c.Dispose() } catch { Write-Host \"  Port $p : Stopped [OK]\" } }"

echo.
echo ========================================================
echo All project services have been stopped.
echo ========================================================
pause
