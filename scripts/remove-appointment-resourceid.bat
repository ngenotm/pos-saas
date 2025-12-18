@echo off
echo Removing obsolete resourceId column from appointments table...
echo.
npx tsx scripts/remove-appointment-resourceid.ts
pause
