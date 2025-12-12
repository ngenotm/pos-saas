# Sync Tenant Database Schema Script
# Adds all missing tables and enums from schema-tenant.prisma to tenant databases

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " Sync Tenant Database Schema" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Write-Warning "This script will sync all tenant databases with the latest schema."
Write-Warning "It will add missing ENUM types and tables from schema-tenant.prisma."
Write-Host ""

$confirmation = Read-Host "Do you want to continue? (yes/no)"
if ($confirmation -ne "yes") {
    Write-Host "Operation cancelled." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "Starting schema sync..." -ForegroundColor Green
Write-Host ""

# Run the TypeScript migration script
npx tsx scripts/sync-tenant-database-schema.ts

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host " Schema Sync Completed Successfully!" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Red
    Write-Host " Schema Sync Failed!" -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
    exit 1
}
