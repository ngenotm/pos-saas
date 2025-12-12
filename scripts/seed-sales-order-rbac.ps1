# RBAC Update Script: Add Sales Order Permissions to Existing Tenants
# This script adds the sales-orders module and assigns permissions to all roles

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Sales Order RBAC Update" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This will add sales order permissions to all tenant databases:" -ForegroundColor Yellow
Write-Host ""
Write-Host "Module: sales-orders" -ForegroundColor White
Write-Host ""
Write-Host "Permissions by Role:" -ForegroundColor Yellow
Write-Host "  Store Manager:      Full Access (CRUD + Admin)" -ForegroundColor Green
Write-Host "  Manager:            Full Operational (CRUD)" -ForegroundColor Green
Write-Host "  Sales Manager:      Full Operational (CRUD)" -ForegroundColor Green
Write-Host "  Inventory Manager:  Read + Write (delivery tracking)" -ForegroundColor Cyan
Write-Host "  Accountant:         Read + Write (invoice generation)" -ForegroundColor Cyan
Write-Host "  Cashier:            Read-Only" -ForegroundColor Gray
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$confirmation = Read-Host "Do you want to proceed? (Y/N)"
if ($confirmation -ne 'Y' -and $confirmation -ne 'y') {
    Write-Host "RBAC update cancelled." -ForegroundColor Red
    exit
}

Write-Host ""
Write-Host "Starting RBAC update..." -ForegroundColor Green
Write-Host ""

npx tsx scripts/seed-sales-order-rbac.ts

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "RBAC update completed!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Read-Host "Press Enter to exit"
