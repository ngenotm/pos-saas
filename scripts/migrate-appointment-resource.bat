@echo off
REM Migration Script: Move Resource from Appointment to AppointmentServiceItem
REM This batch file calls the PowerShell script to migrate the resource relationship

echo ========================================
echo Appointment Resource Migration
echo ========================================
echo.

REM Run the PowerShell script
powershell.exe -ExecutionPolicy Bypass -File "%~dp0migrate-appointment-resource.ps1"

REM Check if the script executed successfully
if %ERRORLEVEL% EQU 0 (
    echo.
    echo Migration completed successfully!
    echo.
    pause
) else (
    echo.
    echo Migration failed with errors!
    echo.
    pause
    exit /b %ERRORLEVEL%
)
