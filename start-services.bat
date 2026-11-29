@echo off
setlocal

echo ========================================================
echo Starting Blockchain Academic Certificate Verification System
echo ========================================================

set "ROOT_DIR=%~dp0"
if exist "%~dp0ESP32-main\blockchain" set "ROOT_DIR=%~dp0ESP32-main\"
if exist "%~dp0ESP32\blockchain" set "ROOT_DIR=%~dp0ESP32\"
if not exist "%ROOT_DIR%blockchain" if exist "%~dp0..\blockchain" set "ROOT_DIR=%~dp0..\"

echo Base Directory: %ROOT_DIR%

echo.
echo Checking dependencies...
if not exist "%ROOT_DIR%blockchain\node_modules\.bin\hardhat.cmd" (
    echo [Setup] Installing Blockchain dependencies via npm install...
    pushd "%ROOT_DIR%blockchain"
    call npm install
    popd
)

if not exist "%ROOT_DIR%certificate-verification-frontend\node_modules\.bin\vite.cmd" (
    echo [Setup] Installing Frontend dependencies via npm install...
    pushd "%ROOT_DIR%certificate-verification-frontend"
    call npm install
    popd
)

echo.
echo 1. Checking MySQL database service on port 3306...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$c=New-Object System.Net.Sockets.TcpClient;try{$c.Connect('127.0.0.1',3306);exit 0}catch{exit 1}finally{$c.Dispose()}" >nul 2>&1
if not errorlevel 1 goto MYSQL_ONLINE

echo [Notice] MySQL port 3306 not active. Attempting to start Windows MySQL service...
net start MYSQL80 >nul 2>&1
if errorlevel 1 net start MySQL >nul 2>&1
timeout /t 2 >nul 2>&1 || ping -n 3 127.0.0.1 >nul

powershell -NoProfile -ExecutionPolicy Bypass -Command "$c=New-Object System.Net.Sockets.TcpClient;try{$c.Connect('127.0.0.1',3306);exit 0}catch{exit 1}finally{$c.Dispose()}" >nul 2>&1
if not errorlevel 1 goto MYSQL_ONLINE

if exist "%ROOT_DIR%mysql-data\mysql" if exist "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe" (
    echo [Notice] Starting local MySQL daemon from mysql-data...
    start "MySQL Server" /min "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe" --datadir="%ROOT_DIR%mysql-data" --port=3306 --console
    timeout /t 3 >nul 2>&1 || ping -n 4 127.0.0.1 >nul
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$c=New-Object System.Net.Sockets.TcpClient;try{$c.Connect('127.0.0.1',3306);exit 0}catch{exit 1}finally{$c.Dispose()}" >nul 2>&1
if not errorlevel 1 goto MYSQL_ONLINE

echo [WARNING] MySQL is not responding on port 3306.
echo Please make sure MySQL Server is running on port 3306.
goto BLOCKCHAIN_SECTION

:MYSQL_ONLINE
echo [OK] MySQL is active on port 3306.

:BLOCKCHAIN_SECTION
echo.
echo 2. Starting Local Hardhat Blockchain Node on port 8545...
start "Hardhat Node" /d "%ROOT_DIR%blockchain" cmd /k "node_modules\.bin\hardhat.cmd node"

echo Waiting for Hardhat Blockchain Node on port 8545...
set /a BC_RETRIES=0
:WAIT_BLOCKCHAIN_NODE
set /a BC_RETRIES+=1
powershell -NoProfile -ExecutionPolicy Bypass -Command "$c=New-Object System.Net.Sockets.TcpClient;try{$c.Connect('127.0.0.1',8545);exit 0}catch{exit 1}finally{$c.Dispose()}" >nul 2>&1
if not errorlevel 1 goto BLOCKCHAIN_NODE_READY
if %BC_RETRIES% geq 30 goto BLOCKCHAIN_NODE_TIMEOUT
timeout /t 1 >nul 2>&1 || ping -n 2 127.0.0.1 >nul
goto WAIT_BLOCKCHAIN_NODE

:BLOCKCHAIN_NODE_READY
echo [OK] Hardhat Blockchain Node is ready on port 8545.
goto RUN_CONTRACT_DEPLOY

:BLOCKCHAIN_NODE_TIMEOUT
echo [WARNING] Hardhat Node took longer than 30s to respond. Proceeding with deployment...

:RUN_CONTRACT_DEPLOY
echo.
echo 3. Deploying Smart Contracts...
pushd "%ROOT_DIR%blockchain"
call "node_modules\.bin\hardhat.cmd" run scripts/deploy.ts --network localhost
popd

echo.
echo 4. Verifying Java environment for Backend...
if defined JAVA_HOME if exist "%JAVA_HOME%\bin\java.exe" goto JAVA_IS_SET

if not defined JAVA_HOME if exist "C:\Program Files\Java\jdk-24\bin\java.exe" set "JAVA_HOME=C:\Program Files\Java\jdk-24"
if not defined JAVA_HOME if exist "C:\Program Files\Java\jdk-23\bin\java.exe" set "JAVA_HOME=C:\Program Files\Java\jdk-23"
if not defined JAVA_HOME if exist "C:\Program Files\Java\jdk-22\bin\java.exe" set "JAVA_HOME=C:\Program Files\Java\jdk-22"
if not defined JAVA_HOME if exist "C:\Program Files\Java\jdk-21\bin\java.exe" set "JAVA_HOME=C:\Program Files\Java\jdk-21"
if not defined JAVA_HOME if exist "C:\Program Files\Java\jdk-20\bin\java.exe" set "JAVA_HOME=C:\Program Files\Java\jdk-20"
if not defined JAVA_HOME if exist "C:\Program Files\Java\jdk-19\bin\java.exe" set "JAVA_HOME=C:\Program Files\Java\jdk-19"
if not defined JAVA_HOME if exist "C:\Program Files\Java\jdk-18\bin\java.exe" set "JAVA_HOME=C:\Program Files\Java\jdk-18"
if not defined JAVA_HOME if exist "C:\Program Files\Java\jdk-17\bin\java.exe" set "JAVA_HOME=C:\Program Files\Java\jdk-17"
if not defined JAVA_HOME if exist "C:\Program Files\Eclipse Adoptium\jdk-21\bin\java.exe" set "JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-21"
if not defined JAVA_HOME if exist "C:\Program Files\Eclipse Adoptium\jdk-17\bin\java.exe" set "JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-17"
if not defined JAVA_HOME if exist "C:\Program Files\Microsoft\jdk-21\bin\java.exe" set "JAVA_HOME=C:\Program Files\Microsoft\jdk-21"
if not defined JAVA_HOME if exist "C:\Program Files\Microsoft\jdk-17\bin\java.exe" set "JAVA_HOME=C:\Program Files\Microsoft\jdk-17"
if not defined JAVA_HOME if exist "C:\Program Files\Amazon Corretto\jdk21\bin\java.exe" set "JAVA_HOME=C:\Program Files\Amazon Corretto\jdk21"
if not defined JAVA_HOME if exist "C:\Program Files\Amazon Corretto\jdk17\bin\java.exe" set "JAVA_HOME=C:\Program Files\Amazon Corretto\jdk17"
if not defined JAVA_HOME if exist "C:\Program Files\Zulu\zulu-21\bin\java.exe" set "JAVA_HOME=C:\Program Files\Zulu\zulu-21"
if not defined JAVA_HOME if exist "C:\Program Files\Zulu\zulu-17\bin\java.exe" set "JAVA_HOME=C:\Program Files\Zulu\zulu-17"

:JAVA_IS_SET
if defined JAVA_HOME (
    set "PATH=%JAVA_HOME%\bin;%PATH%"
    echo [OK] JAVA_HOME configured: %JAVA_HOME%
) else (
    echo [WARNING] No standard JDK 17+ path detected. Using system PATH Java.
)

echo Starting Spring Boot Backend on port 8081...
start "Backend - Spring Boot" /d "%ROOT_DIR%certificate-verification-backend\certificate-verification-backend" cmd /k "mvnw.cmd spring-boot:run"

echo.
echo 5. Starting Vite Frontend on port 5173...
start "Frontend - React Vite" /d "%ROOT_DIR%certificate-verification-frontend" cmd /k "node_modules\.bin\vite.cmd"

set "WIFI_IP="
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
    for /f "tokens=1" %%b in ("%%a") do (
        echo %%b | findstr /v "172. 127. 169.254" >nul && set "WIFI_IP=%%b"
    )
)
if "%WIFI_IP%"=="" set "WIFI_IP=192.168.43.1"

echo.
echo ======================================================================
echo   BLOCKCHAIN CERTIFICATE VERIFICATION SYSTEM IS ONLINE
echo ======================================================================
echo.
echo   [1] STUDENT PORTAL: Open on phone connected to hotspot
echo       --^> https://%WIFI_IP%:5173/student-certificates
echo.
echo   [2] EMPLOYER PORTAL: Open on this laptop
echo       --^> https://localhost:5173/employer-verify
echo.
echo   [3] ESP32-CAM STREAM: Discovered automatically
echo       --^> http://esp32cam.local:81/stream
echo.
echo   Backend API:  http://localhost:8081
echo   Local RPC:    http://127.0.0.1:8545
echo ======================================================================
pause
