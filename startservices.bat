@echo off
set "SCRIPT_DIR=%~dp0"
if exist "%SCRIPT_DIR%start-services.bat" (
    "%SCRIPT_DIR%start-services.bat" %*
) else if exist "%SCRIPT_DIR%ESP32-main\start-services.bat" (
    "%SCRIPT_DIR%ESP32-main\start-services.bat" %*
) else (
    echo [ERROR] start-services.bat was not found in %SCRIPT_DIR%
    pause
)
