@echo off
REM Generate Account Mappings Script
REM Usage:
REM   generate-account-mappings.bat <tenantId>
REM   generate-account-mappings.bat all

echo.
echo ========================================
echo Account Mapping Generator
echo ========================================
echo.

IF "%1"=="" (
    echo Error: Tenant ID required
    echo.
    echo Usage:
    echo   generate-account-mappings.bat ^<tenantId^>
    echo   generate-account-mappings.bat all
    echo.
    echo Examples:
    echo   generate-account-mappings.bat tenant_123
    echo   generate-account-mappings.bat all
    echo.
    exit /b 1
)

echo Running account mapping generator for: %1
echo.

npx tsx scripts/generate-account-mappings.ts %1 %2 %3

echo.
echo ========================================
echo Script completed
echo ========================================
pause
