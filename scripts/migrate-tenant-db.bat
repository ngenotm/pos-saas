@echo off
REM Batch script to migrate tenant databases
REM This runs the TypeScript migration script

echo ========================================
echo Tenant Database Migration
echo ========================================
echo.

echo Running migration script...
echo.

npx ts-node scripts/migrate-tenant-db.ts

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ========================================
    echo Migration completed successfully!
    echo ========================================
    echo.
    echo Next steps:
    echo   1. Verify the changes in your database
    echo   2. Test the purchase order receive functionality
    echo   3. Check that inventory transactions are linked to PO items
    echo.
) else (
    echo.
    echo ========================================
    echo Migration failed!
    echo ========================================
    echo.
    echo Please check the error messages above.
    echo.
)

pause
