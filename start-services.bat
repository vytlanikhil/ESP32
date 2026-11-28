@echo off
echo ========================================================
echo Starting Blockchain Academic Certificate Verification System
echo ========================================================

echo Checking dependencies...
if not exist "%~dp0blockchain\node_modules\" (
    echo [Setup] Installing Blockchain dependencies (npm install)...
    cd /d "%~dp0blockchain"
    call npm install
)

if not exist "%~dp0certificate-verification-frontend\node_modules\" (
    echo [Setup] Installing Frontend dependencies (npm install)...
    cd /d "%~dp0certificate-verification-frontend"
    call npm install
)

echo.
echo 1. Starting MySQL Server on port 3306...
start "MySQL Server" /min "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe" --datadir="%~dp0mysql-data" --port=3306 --console

timeout /t 3 >nul

echo 2. Starting Local Hardhat Blockchain Node on port 8545...
start "Hardhat Node" /d "%~dp0blockchain" cmd /k "npx hardhat node"

timeout /t 4 >nul

echo 3. Deploying Smart Contracts...
cd /d "%~dp0blockchain"
call npx hardhat run scripts/deploy.ts --network localhost

echo 4. Starting Spring Boot Backend on port 8081...
start "Backend (Spring Boot)" /d "%~dp0certificate-verification-backend\certificate-verification-backend" cmd /k "mvnw.cmd spring-boot:run"

timeout /t 5 >nul

echo 5. Starting Vite Frontend on port 5173...
start "Frontend (React + Vite)" /d "%~dp0certificate-verification-frontend" cmd /k "npm run dev"

set WIFI_IP=
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
    for /f "tokens=1" %%b in ("%%a") do (
        echo %%b | findstr /v "172. 127. 169.254" >nul && set WIFI_IP=%%b
    )
)
if "%WIFI_IP%"=="" set WIFI_IP=192.168.43.1

echo.
echo ======================================================================
echo   BLOCKCHAIN CERTIFICATE VERIFICATION SYSTEM IS ONLINE
echo ======================================================================
echo.
echo   [1] STUDENT PORTAL (Open on your phone connected to hotspot):
echo       --^> https://%WIFI_IP%:5173/student-certificates
echo.
echo   [2] EMPLOYER PORTAL (Open on this laptop):
echo       --^> https://localhost:5173/employer-verify
echo.
echo   [3] ESP32-CAM STREAM (Automatically discovered by Employer Portal):
echo       --^> http://esp32cam.local:81/stream
echo.
echo   Backend API:  http://localhost:8081 (Proxied via Vite :5173)
echo   Local RPC:    http://127.0.0.1:8545
echo ======================================================================
pause
