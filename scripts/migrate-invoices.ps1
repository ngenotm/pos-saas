# PowerShell script to run invoice tables migration
Write-Host "🚀 Starting Invoice Tables Migration..." -ForegroundColor Cyan
Write-Host ""

# Run the TypeScript migration script
npx tsx scripts/migrate-invoice-tables-to-existing.ts

# Check the exit code
if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "✅ Migration completed successfully!" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "❌ Migration failed with exit code: $LASTEXITCODE" -ForegroundColor Red
    exit $LASTEXITCODE
}
