# Migration Script: Move Resource from Appointment to AppointmentServiceItem
# This script runs the TypeScript migration to move resource relationship to service items

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Appointment Resource Migration" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This will update all tenant databases:" -ForegroundColor Yellow
Write-Host "  - Add resource_id column to appointment_service_items" -ForegroundColor White
Write-Host "  - Copy resource_id from appointments to service items" -ForegroundColor White
Write-Host "  - Add foreign key and index" -ForegroundColor White
Write-Host "  - Remove resource_id column from appointments" -ForegroundColor White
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

npx tsx scripts/migrate-appointment-resource.ts

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Migration process completed!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Read-Host "Press Enter to exit"
