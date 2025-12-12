@echo off
echo.
echo ========================================
echo Appointment System Migration
echo ========================================
echo.
echo This script will update all existing tenant databases
echo with the new appointment system tables.
echo.
pause

REM Run the PowerShell script
powershell.exe -ExecutionPolicy Bypass -File "%~dp0migrate-appointment-system.ps1"

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ❌ Migration failed!
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo ✅ Migration completed successfully!
pause
