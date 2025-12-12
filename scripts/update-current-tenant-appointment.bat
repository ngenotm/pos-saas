@echo off
echo.
echo ========================================
echo Update Current Tenant - Appointment System
echo ========================================
echo.
echo This script will update the CURRENT tenant database
echo with the appointment system tables.
echo.
echo Make sure you have:
echo 1. Selected a tenant in your application
echo 2. CURRENT_TENANT_DB environment variable is set
echo.
pause

REM Run the PowerShell script
powershell.exe -ExecutionPolicy Bypass -File "%~dp0update-current-tenant-appointment.ps1"

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ❌ Update failed!
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo ✅ Update completed successfully!
pause
