# Migration Script: Add Project History Table to Existing Tenants
# This script runs the TypeScript migration to add project_history table to all existing tenant databases

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Project History Migration" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This will add the following to all tenant databases:" -ForegroundColor Yellow
Write-Host "  - project_history table" -ForegroundColor White
Write-Host "  - Foreign keys to projects and employees" -ForegroundColor White
Write-Host "  - Indexes for performance" -ForegroundColor White
Write-Host "  - Table and column comments" -ForegroundColor White
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$confirmation = Read-Host "Do you want to proceed? (Y/N)"
if ($confirmation -ne 'Y' -and $confirmation -ne 'y') {
    Write-Host "Migration cancelled." -ForegroundColor Red
    exit
}

Write-Host ""
Write-Host "Starting migration..." -ForegroundColor Green
Write-Host ""

npx tsx scripts/migrate-project-history.ts

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Migration process completed!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Read-Host "Press Enter to exit"
