@echo off
echo.
echo ========================================
echo Appointment RBAC Seeding Script
echo ========================================
echo.
echo This script will add appointment module permissions
echo to all existing tenant databases.
echo.
echo What it does:
echo - Creates 'appointments' module
echo - Assigns appropriate permissions to each role
echo - Safe to run multiple times
echo.
pause

echo.
echo Running RBAC seeding script...
echo.

REM Run the TypeScript script using tsx
call npx tsx scripts/seed-appointment-rbac.ts

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ========================================
    echo ❌ RBAC seeding failed!
    echo ========================================
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo ========================================
echo ✅ RBAC seeding completed successfully!
echo ========================================
echo.
pause
