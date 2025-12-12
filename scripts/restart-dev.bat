@echo off
echo.
echo ========================================
echo   Restarting POS SaaS Dev Server
echo ========================================
echo.

echo [1/3] Stopping Node processes...
taskkill /F /IM node.exe >nul 2>&1
timeout /t 2 /nobreak >nul

echo [2/3] Regenerating Prisma Client...
call npx prisma generate

echo [3/3] Starting Dev Server...
echo.
echo Server will start in a new window...
echo Close this window to stop the server.
echo.
start cmd /k "npm run dev"

echo.
echo Done! Dev server is running in a new window.
echo.
pause
