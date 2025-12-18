# Product Store Pricing Migration Script
# This script migrates all tenant databases to support store-specific pricing

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Product Store Pricing Migration" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This script will:" -ForegroundColor Yellow
Write-Host "  1. Create product_store_prices table" -ForegroundColor White
Write-Host "  2. Create product_variant_store_prices table" -ForegroundColor White
Write-Host "  3. Add necessary indexes and foreign keys" -ForegroundColor White
Write-Host ""

# Confirmation prompt
$confirmation = Read-Host "Do you want to proceed? (yes/no)"
if ($confirmation -ne "yes") {
    Write-Host "Migration cancelled." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "Starting migration..." -ForegroundColor Green
Write-Host ""

# Run the TypeScript migration script
try {
    npx tsx scripts/migrate-product-store-pricing.ts
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Green
        Write-Host "Migration completed successfully!" -ForegroundColor Green
        Write-Host "========================================" -ForegroundColor Green
        Write-Host ""
        Write-Host "Next steps:" -ForegroundColor Cyan
        Write-Host "  1. Store-specific pricing tables are now available" -ForegroundColor White
        Write-Host "  2. You can now set different prices per store" -ForegroundColor White
        Write-Host "  3. Products and variants will use store prices when available" -ForegroundColor White
        Write-Host ""
    } else {
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Red
        Write-Host "Migration encountered errors!" -ForegroundColor Red
        Write-Host "========================================" -ForegroundColor Red
        Write-Host "Please review the error messages above." -ForegroundColor Yellow
        exit 1
    }
} catch {
    Write-Host ""
    Write-Host "Error running migration script: $_" -ForegroundColor Red
    exit 1
}
