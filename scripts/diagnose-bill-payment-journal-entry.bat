@echo off
echo Diagnosing Bill Payment Journal Entry Configuration
echo.

if "%1"=="" (
    echo Usage: diagnose-bill-payment-journal-entry.bat [tenantId]
    echo.
    echo To get tenant ID, run: list-tenants.bat
    exit /b 1
)

npx tsx scripts/diagnose-bill-payment-journal-entry.ts %1
