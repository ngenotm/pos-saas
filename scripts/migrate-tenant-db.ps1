# PowerShell script to migrate tenant database with new schema changes
# This script runs the migration to add purchaseOrderItemId to inventory_transactions

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Tenant Database Migration Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if Node.js is available
try {
    $nodeVersion = node --version
    Write-Host "✓ Node.js found: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "✗ Node.js not found. Please install Node.js first." -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "This script will:" -ForegroundColor Yellow
Write-Host "  1. Add 'purchaseOrderItemId' column to inventory_transactions table" -ForegroundColor Yellow
Write-Host "  2. Add foreign key constraint to purchase_order_items table" -ForegroundColor Yellow
Write-Host "  3. Create index on purchaseOrderItemId for performance" -ForegroundColor Yellow
Write-Host "  4. Apply to ALL tenant databases" -ForegroundColor Yellow
Write-Host ""

$confirmation = Read-Host "Do you want to proceed? (yes/no)"
if ($confirmation -ne "yes" -and $confirmation -ne "y") {
    Write-Host "Migration cancelled." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "Starting migration..." -ForegroundColor Cyan
Write-Host ""

# Create a temporary Node.js script to run the migration
$migrationScript = @"
require('./scripts/load-env');
const mainPrisma = require('./lib/prisma-main').default;
const { TenantDatabaseManager } = require('./lib/tenant-database-manager');

async function runMigration() {
  console.log('========================================');
  console.log('Tenant Database Migration Script');
  console.log('========================================\n');
  
  try {
    console.log('📦 Fetching all tenant databases...');
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    });
    
    if (tenants.length === 0) {
      console.log('⚠️  No tenant databases found.');
      return;
    }
    
    console.log(\`Found \${tenants.length} tenant database(s)\n\`);
    
    let successCount = 0;
    let errorCount = 0;
    
    for (const tenant of tenants) {
      try {
        console.log(\`\n🔄 Migrating tenant: \${tenant.name} (\${tenant.slug})\`);
        
        // Run the migration for this tenant
        await TenantDatabaseManager.migrateTenantDatabase(tenant.databaseUrl);
        
        console.log(\`✅ Successfully migrated: \${tenant.name}\`);
        successCount++;
        
      } catch (error) {
        console.error(\`❌ Failed to migrate \${tenant.name}:\`, error.message);
        errorCount++;
      }
    }
    
    console.log(\`\n========================================\`);
    console.log(\`Migration Summary:\`);
    console.log(\`  Total tenants: \${tenants.length}\`);
    console.log(\`  ✅ Successful: \${successCount}\`);
    console.log(\`  ❌ Failed: \${errorCount}\`);
    console.log(\`========================================\n\`);
    
    if (errorCount === 0) {
      console.log('🎉 All tenant databases migrated successfully!');
      process.exit(0);
    } else {
      console.log('⚠️  Some migrations failed. Please check the errors above.');
      process.exit(1);
    }
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await mainPrisma.\$disconnect();
  }
}

runMigration();
"@

# Write the migration script to a temporary file
$tempScriptPath = Join-Path $PSScriptRoot "temp-migrate.js"
$migrationScript | Out-File -FilePath $tempScriptPath -Encoding UTF8

try {
    # Run the migration script
    node $tempScriptPath
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Green
        Write-Host "Migration completed successfully!" -ForegroundColor Green
        Write-Host "========================================" -ForegroundColor Green
        Write-Host ""
        Write-Host "Next steps:" -ForegroundColor Cyan
        Write-Host "  1. Verify the changes in your database" -ForegroundColor White
        Write-Host "  2. Test the purchase order receive functionality" -ForegroundColor White
        Write-Host "  3. Check that inventory transactions are linked to PO items" -ForegroundColor White
        Write-Host ""
    } else {
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Red
        Write-Host "Migration failed!" -ForegroundColor Red
        Write-Host "========================================" -ForegroundColor Red
        Write-Host ""
        Write-Host "Please check the error messages above and:" -ForegroundColor Yellow
        Write-Host "  1. Verify database connections" -ForegroundColor White
        Write-Host "  2. Check database permissions" -ForegroundColor White
        Write-Host "  3. Review the tenant-database-manager.ts file" -ForegroundColor White
        Write-Host ""
    }
} catch {
    Write-Host "Error running migration: $_" -ForegroundColor Red
} finally {
    # Clean up temporary file
    if (Test-Path $tempScriptPath) {
        Remove-Item $tempScriptPath -Force
    }
}
