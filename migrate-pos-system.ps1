# POS System Migration Script
# Adds POS-related tables and fields to all existing tenant databases

Write-Host "================================" -ForegroundColor Cyan
Write-Host "POS System Database Migration" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Check if tsx is installed
$tsxInstalled = Get-Command tsx -ErrorAction SilentlyContinue
if (-not $tsxInstalled) {
    Write-Host "Installing tsx..." -ForegroundColor Yellow
    npm install -g tsx
}

Write-Host "Starting migration..." -ForegroundColor Green
Write-Host ""

# Run the migration script
tsx scripts/migrate-pos-system.ts

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "Migration completed successfully!" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "Migration failed. Please check the errors above." -ForegroundColor Red
    exit 1
}
