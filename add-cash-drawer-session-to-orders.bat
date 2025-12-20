@echo off
REM Migration Script: Add Cash Drawer Session to Orders
REM 
REM This script updates all tenant databases to add the cashDrawerSessionId field
REM to the orders table.
REM
REM Usage: add-cash-drawer-session-to-orders.bat

echo.
echo ========================================
echo   Cash Drawer Session Migration Script
echo ========================================
echo.

REM Check if node_modules exists
if not exist "node_modules\" (
    echo [ERROR] node_modules not found
    echo Please run 'npm install' first
    pause
    exit /b 1
)

REM Check if tsx is available
if not exist "node_modules\.bin\tsx.cmd" (
    echo [ERROR] tsx not found
    echo Installing tsx...
    call npm install -D tsx
)

echo Starting migration process...
echo.

REM Run the TypeScript migration script
call npx tsx scripts/add-cash-drawer-session-to-orders.ts

if errorlevel 1 (
    echo.
    echo [ERROR] Migration failed
    echo Please check the error messages above
    pause
    exit /b 1
)

echo.
echo [SUCCESS] Migration completed successfully!
echo.
echo Next steps:
echo   1. Test order creation with cash drawer sessions
echo   2. Verify the UI shows session information correctly
echo   3. Check database constraints are working
echo.

pause
