@echo off
echo ========================================
echo Update Current Tenant - Project History
echo ========================================
echo.
echo This will add the project_history table to your current tenant database
echo.
echo ========================================
echo.

set /p confirmation="Do you want to proceed? (Y/N): "
if /i not "%confirmation%"=="Y" if /i not "%confirmation%"=="y" (
    echo Migration cancelled.
    pause
    exit
)

echo.
echo Starting migration...
echo.

npx tsx scripts/update-current-tenant-project-history.ts

echo.
echo ========================================
echo Migration process completed!
echo ========================================
echo.

pause
