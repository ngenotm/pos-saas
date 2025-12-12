# Migration Script: Add Sales Order Tables to Existing Tenants
# This script runs the TypeScript migration to add sales order tables to all existing tenant databases

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Sales Order Tables Migration" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This will add the following to all tenant databases:" -ForegroundColor Yellow
Write-Host "  - SalesOrderStatus enum" -ForegroundColor White
Write-Host "  - sales_orders table" -ForegroundColor White
Write-Host "  - sales_order_items table" -ForegroundColor White
Write-Host "  - sales_order_item_taxes table" -ForegroundColor White
Write-Host "  - salesOrderItemId column to inventory_transactions" -ForegroundColor White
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

npx tsx scripts/migrate-sales-order-tables.ts

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Migration process completed!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Read-Host "Press Enter to exit"
