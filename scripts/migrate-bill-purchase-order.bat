@echo off
echo ========================================
echo Bill and Purchase Order Migration
echo ========================================
echo.
echo This script will add Bill and Purchase Order tables
echo to all existing tenant databases.
echo.
echo Press Ctrl+C to cancel or
pause

npx tsx scripts/migrate-bill-purchase-order.ts

echo.
echo ========================================
echo Migration completed!
echo ========================================
pause
