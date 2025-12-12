# Invoice System Migration Script
# This script applies the invoice database changes to the tenant database

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host " INVOICE SYSTEM DATABASE MIGRATION" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

Write-Host "This will create the following tables:" -ForegroundColor White
Write-Host "  - invoices" -ForegroundColor Yellow
Write-Host "  - invoice_items" -ForegroundColor Yellow
Write-Host "  - invoice_payments" -ForegroundColor Yellow
Write-Host ""
Write-Host "And the following enums:" -ForegroundColor White
Write-Host "  - InvoiceStatus" -ForegroundColor Yellow
Write-Host "  - InvoicePaymentStatus" -ForegroundColor Yellow
Write-Host ""

$confirm = Read-Host "Do you want to proceed? (Y/N)"

if ($confirm -eq "Y" -or $confirm -eq "y") {
    Write-Host "`nApplying migration..." -ForegroundColor Cyan
    Write-Host ""
    
    # Run the migration
    npx prisma db push --schema=.\prisma\schema-tenant.prisma
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "`n========================================" -ForegroundColor Green
        Write-Host " MIGRATION COMPLETED SUCCESSFULLY!" -ForegroundColor Green
        Write-Host "========================================`n" -ForegroundColor Green
        
        Write-Host "Next steps:" -ForegroundColor Cyan
        Write-Host "  1. Verify the tables were created" -ForegroundColor White
        Write-Host "  2. Test creating an invoice" -ForegroundColor White
        Write-Host "  3. Test the invoice list page" -ForegroundColor White
        Write-Host ""
        Write-Host "The invoice system is now ready to use!" -ForegroundColor Green
        Write-Host ""
        
        # Generate Prisma Client
        Write-Host "Generating Prisma Client..." -ForegroundColor Cyan
        npx prisma generate --schema=.\prisma\schema-tenant.prisma
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "`nPrisma Client generated successfully!" -ForegroundColor Green
        }
    } else {
        Write-Host "`n========================================" -ForegroundColor Red
        Write-Host " MIGRATION FAILED!" -ForegroundColor Red
        Write-Host "========================================`n" -ForegroundColor Red
        
        Write-Host "Please check the error messages above." -ForegroundColor Yellow
        Write-Host "Make sure your database connection is working." -ForegroundColor Yellow
        Write-Host ""
    }
} else {
    Write-Host "`nMigration cancelled." -ForegroundColor Yellow
    Write-Host ""
}

Write-Host "Press any key to continue..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
