# Migration Script: Add Cash Drawer Session to Orders
# 
# This script updates all tenant databases to add the cashDrawerSessionId field
# to the orders table.
#
# Usage: .\add-cash-drawer-session-to-orders.ps1

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Cash Drawer Session Migration Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if node_modules exists
if (-not (Test-Path "node_modules")) {
    Write-Host "❌ Error: node_modules not found" -ForegroundColor Red
    Write-Host "Please run 'npm install' first" -ForegroundColor Yellow
    exit 1
}

# Check if tsx is available
$tsxPath = "node_modules\.bin\tsx.cmd"
if (-not (Test-Path $tsxPath)) {
    Write-Host "❌ Error: tsx not found" -ForegroundColor Red
    Write-Host "Installing tsx..." -ForegroundColor Yellow
    npm install -D tsx
}

Write-Host "🚀 Starting migration process..." -ForegroundColor Green
Write-Host ""

# Run the TypeScript migration script
try {
    & npx tsx scripts/add-cash-drawer-session-to-orders.ts
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "✅ Migration completed successfully!" -ForegroundColor Green
        Write-Host ""
        Write-Host "Next steps:" -ForegroundColor Cyan
        Write-Host "  1. Test order creation with cash drawer sessions" -ForegroundColor White
        Write-Host "  2. Verify the UI shows session information correctly" -ForegroundColor White
        Write-Host "  3. Check database constraints are working" -ForegroundColor White
        Write-Host ""
    } else {
        Write-Host ""
        Write-Host "❌ Migration failed with exit code: $LASTEXITCODE" -ForegroundColor Red
        Write-Host "Please check the error messages above" -ForegroundColor Yellow
        Write-Host ""
        exit $LASTEXITCODE
    }
} catch {
    Write-Host ""
    Write-Host "❌ Error running migration script:" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    Write-Host ""
    exit 1
}

Write-Host "Press any key to continue..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
