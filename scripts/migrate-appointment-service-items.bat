@echo off
REM Batch script wrapper for PowerShell migration script
echo Running Appointment Service Items Migration...
echo.
powershell.exe -ExecutionPolicy Bypass -File "%~dp0migrate-appointment-service-items.ps1"
pause
