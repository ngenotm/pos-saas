@echo off
REM Batch script to update current tenant databases
REM Adds variantCombinationId to purchase_order_items table

echo ========================================
echo Current Tenant Database Update
echo ========================================
echo.

echo This script will update all tenant databases with:
echo   - variantCombinationId column in purchase_order_items
echo   - Foreign key to product_variant_combinations
echo   - Index for query performance
echo   - All other pending migrations
echo.

pause

echo.
echo Running update script...
echo.

npx tsx scripts/update-current-tenant-db.ts

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ========================================
    echo Update completed successfully!
    echo ========================================
    echo.
    echo Next steps:
    echo   1. Verify changes in your database
    echo   2. Test purchase order with variants
    echo   3. Check that inventory tracking works
    echo.
) else (
    echo.
    echo ========================================
    echo Update failed!
    echo ========================================
    echo.
    echo Please check the error messages above.
    echo.
)

pause
