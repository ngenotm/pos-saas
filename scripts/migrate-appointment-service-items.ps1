# Migration Script: Add AppointmentServiceItem table to existing tenants
# This script runs the TypeScript migration

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Appointment Service Items Migration" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This will add the following to all tenant databases:" -ForegroundColor Yellow
Write-Host "  - appointment_service_items table" -ForegroundColor White
Write-Host "  - Migrate existing single-service appointments" -ForegroundColor White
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

npx tsx scripts/migrate-appointment-service-items.ts

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Migration process completed!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Read-Host "Press Enter to exit"

