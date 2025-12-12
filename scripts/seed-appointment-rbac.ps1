# Appointment RBAC Seeding Script
# This script adds appointment module permissions to all tenant databases

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Appointment RBAC Seeding Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "This script will add appointment module permissions" -ForegroundColor Yellow
Write-Host "to all existing tenant databases." -ForegroundColor Yellow
Write-Host ""
Write-Host "What it does:" -ForegroundColor White
Write-Host "- Creates 'appointments' module" -ForegroundColor White
Write-Host "- Assigns appropriate permissions to each role" -ForegroundColor White
Write-Host "- Safe to run multiple times" -ForegroundColor White
Write-Host ""

$confirmation = Read-Host "Do you want to continue? (y/n)"
if ($confirmation -ne 'y') {
    Write-Host "Operation cancelled." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "🔄 Running RBAC seeding script..." -ForegroundColor Yellow
Write-Host ""

# Run the TypeScript script using tsx
npx tsx scripts/seed-appointment-rbac.ts

$exitCode = $LASTEXITCODE

Write-Host ""
if ($exitCode -eq 0) {
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "✅ RBAC seeding completed successfully!" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
} else {
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "❌ RBAC seeding failed!" -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
}

Write-Host ""
Read-Host "Press Enter to exit"

exit $exitCode
