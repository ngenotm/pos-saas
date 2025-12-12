@echo off
REM Migrate Account Mappings Table to Existing Tenant Databases
echo.
echo ========================================
echo Migrate Account Mappings Table
echo ========================================
echo.
echo This script adds the account_mappings table to all
echo existing tenant databases.
echo.
echo Press Ctrl+C to cancel, or
pause

echo.
echo Running migration...
echo.

npx tsx scripts/migrate-account-mappings-table.ts

echo.
echo ========================================
echo Migration completed
echo ========================================
pause
