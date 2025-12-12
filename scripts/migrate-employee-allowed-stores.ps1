Write-Host "================================================" -ForegroundColor Cyan
Write-Host "  Employee Allowed Stores Migration" -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This will:" -ForegroundColor Yellow
Write-Host "  1. Add allowedStoreIds column to employees table" -ForegroundColor White
Write-Host "  2. Default to empty array (= access all stores)" -ForegroundColor White
Write-Host ""
Write-Host "This migration is safe to run multiple times." -ForegroundColor Green
Write-Host ""

$confirmation = Read-Host "Do you want to continue? (Y/N)"

if ($confirmation -eq 'Y' -or $confirmation -eq 'y') {
    Write-Host ""
    Write-Host "Starting migration..." -ForegroundColor Green
    Write-Host ""
    
    npx tsx scripts/migrate-employee-allowed-stores.ts
    
    Write-Host ""
    Write-Host "Migration process completed!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Yellow
    Write-Host "  1. Regenerate Prisma client: npx prisma generate --schema=prisma/schema-tenant.prisma" -ForegroundColor White
    Write-Host "  2. Restart your dev server" -ForegroundColor White
    Write-Host "  3. Update employee records to set allowedStoreIds for restricted users" -ForegroundColor White
    Write-Host ""
} else {
    Write-Host ""
    Write-Host "Migration cancelled." -ForegroundColor Red
    Write-Host ""
}

Write-Host "Press Enter to exit..."
$null = Read-Host
