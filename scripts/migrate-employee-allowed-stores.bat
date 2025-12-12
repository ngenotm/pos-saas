@echo off
echo ================================================
echo   Employee Allowed Stores Migration
echo ================================================
echo.
echo This will add allowedStoreIds to employees table
echo Default: empty array (access all stores)
echo.
pause

npx tsx scripts/migrate-employee-allowed-stores.ts

echo.
echo Migration completed!
echo.
echo Next steps:
echo   1. Regenerate Prisma: npx prisma generate --schema=prisma/schema-tenant.prisma
echo   2. Restart dev server
echo.
pause
