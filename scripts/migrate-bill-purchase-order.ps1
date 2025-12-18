#!/usr/bin/env pwsh
Write-Host "========================================"
Write-Host "Bill and Purchase Order Migration"
Write-Host "========================================"
Write-Host ""
Write-Host "This script will add Bill and Purchase Order tables"
Write-Host "to all existing tenant databases."
Write-Host ""
Write-Host "Press Ctrl+C to cancel or any key to continue..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

npx tsx scripts/migrate-bill-purchase-order.ts

Write-Host ""
Write-Host "========================================"
Write-Host "Migration completed!"
Write-Host "========================================"
Write-Host ""
Write-Host "Press any key to exit..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
