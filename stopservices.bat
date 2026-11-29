@echo off
set "SCRIPT_DIR=%~dp0"
if exist "%SCRIPT_DIR%stop-services.bat" (
    "%SCRIPT_DIR%stop-services.bat" %*
) else if exist "%SCRIPT_DIR%ESP32-main\stop-services.bat" (
    "%SCRIPT_DIR%ESP32-main\stop-services.bat" %*
) else (
    echo [ERROR] stop-services.bat was not found in %SCRIPT_DIR%
    pause
)
