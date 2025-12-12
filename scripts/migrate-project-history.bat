@echo off
echo Starting Project History Migration...
echo =====================================
powershell -ExecutionPolicy Bypass -File migrate-project-history.ps1
pause
