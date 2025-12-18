@echo off
echo ========================================
echo  Sync Tenant Database Schema
echo ========================================
echo.
echo This script will sync all tenant databases with the latest schema.
echo It will add missing ENUM types and tables from schema-tenant.prisma.
echo.
set /p confirmation="Do you want to continue? (yes/no): "
if /i not "%confirmation%"=="yes" (
    echo Operation cancelled.
    exit /b 0
)

echo.
echo Starting schema sync...
echo.

npx tsx scripts/sync-tenant-database-schema.ts

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ========================================
    echo  Schema Sync Completed Successfully!
    echo ========================================
) else (
    echo.
    echo ========================================
    echo  Schema Sync Failed!
    echo ========================================
    exit /b 1
)
