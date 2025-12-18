@echo off
echo ========================================
echo Invoice Tables Migration
echo ========================================
echo.

powershell -ExecutionPolicy Bypass -File migrate-invoices.ps1

if %ERRORLEVEL% EQU 0 (
    echo.
    echo Migration completed successfully!
    pause
) else (
    echo.
    echo Migration failed!
    pause
    exit /b %ERRORLEVEL%
)
