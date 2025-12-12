# Update Tenant Schema Script
# This script updates all tenant databases with the latest schema changes

Write-Host "`n╔══════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║          Tenant Database Schema Updater                  ║" -ForegroundColor Cyan
Write-Host "╚══════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

Write-Host "⚠️  WARNING: This will update ALL tenant databases!" -ForegroundColor Yellow
Write-Host "   Make sure you have backed up your databases before continuing.`n" -ForegroundColor Yellow

$confirmation = Read-Host "Do you want to continue? (yes/no)"

if ($confirmation -ne "yes") {
    Write-Host "`n❌ Operation cancelled`n" -ForegroundColor Red
    exit
}

Write-Host "`n🔄 Starting schema update...`n" -ForegroundColor Green

# Run the TypeScript script using tsx
npx tsx scripts/update-tenant-schema.ts

if ($LASTEXITCODE -eq 0) {
    Write-Host "`n╔══════════════════════════════════════════════════════════════╗" -ForegroundColor Green
    Write-Host "║          Schema Update Completed Successfully!           ║" -ForegroundColor Green
    Write-Host "╚══════════════════════════════════════════════════════════════╝`n" -ForegroundColor Green
} else {
    Write-Host "`n╔══════════════════════════════════════════════════════════════╗" -ForegroundColor Red
    Write-Host "║          Schema Update Failed!                            ║" -ForegroundColor Red
    Write-Host "╚══════════════════════════════════════════════════════════════╝`n" -ForegroundColor Red
    Write-Host "Please check the error messages above for details.`n" -ForegroundColor Yellow
    exit 1
}
