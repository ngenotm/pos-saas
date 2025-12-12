# PowerShell script to update current tenant databases
# Adds variantCombinationId to purchase_order_items table

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Current Tenant Database Update" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "This script will update all tenant databases with:" -ForegroundColor Yellow
Write-Host "  • variantCombinationId column in purchase_order_items" -ForegroundColor Yellow
Write-Host "  • Foreign key to product_variant_combinations" -ForegroundColor Yellow
Write-Host "  • Index for query performance" -ForegroundColor Yellow
Write-Host "  • All other pending migrations" -ForegroundColor Yellow
Write-Host ""

$confirmation = Read-Host "Do you want to proceed? (yes/no)"
if ($confirmation -ne "yes" -and $confirmation -ne "y") {
    Write-Host "Update cancelled." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "Starting update..." -ForegroundColor Cyan
Write-Host ""

try {
    # Run the update script
    npx tsx scripts/update-current-tenant-db.ts
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Green
        Write-Host "Update completed successfully!" -ForegroundColor Green
        Write-Host "========================================" -ForegroundColor Green
        Write-Host ""
        Write-Host "Next steps:" -ForegroundColor Cyan
        Write-Host "  1. Verify changes in your database" -ForegroundColor White
        Write-Host "  2. Test purchase order with variants" -ForegroundColor White
        Write-Host "  3. Check that inventory tracking works" -ForegroundColor White
        Write-Host ""
    } else {
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Red
        Write-Host "Update failed!" -ForegroundColor Red
        Write-Host "========================================" -ForegroundColor Red
        Write-Host ""
        Write-Host "Please check the error messages above." -ForegroundColor Yellow
        Write-Host ""
    }
} catch {
    Write-Host "Error running update: $_" -ForegroundColor Red
}
