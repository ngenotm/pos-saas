@echo off
REM Invoice System Migration Script
REM This script applies the invoice database changes to the tenant database

echo.
echo ========================================
echo  INVOICE SYSTEM DATABASE MIGRATION
echo ========================================
echo.
echo This will create the following tables:
echo   - invoices
echo   - invoice_items
echo   - invoice_payments
echo.
echo And the following enums:
echo   - InvoiceStatus
echo   - InvoicePaymentStatus
echo.

set /p confirm="Do you want to proceed? (Y/N): "

if /i "%confirm%"=="Y" (
    echo.
    echo Applying migration...
    echo.
    
    npx prisma db push --schema=.\prisma\schema-tenant.prisma
    
    if %ERRORLEVEL% EQU 0 (
        echo.
        echo ========================================
        echo  MIGRATION COMPLETED SUCCESSFULLY!
        echo ========================================
        echo.
        echo Next steps:
        echo   1. Verify the tables were created
        echo   2. Test creating an invoice
        echo   3. Test the invoice list page
        echo.
        echo The invoice system is now ready to use!
        echo.
    ) else (
        echo.
        echo ========================================
        echo  MIGRATION FAILED!
        echo ========================================
        echo.
        echo Please check the error messages above.
        echo Make sure your database connection is working.
        echo.
    )
) else (
    echo.
    echo Migration cancelled.
    echo.
)

pause
