# Appointment System Migration Script
# This script updates all existing tenant databases with the appointment system

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Appointment System Migration" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Load environment variables
if (Test-Path .env) {
    Get-Content .env | ForEach-Object {
        if ($_ -match '^\s*([^#][^=]*)\s*=\s*(.*)\s*$') {
            $name = $matches[1].Trim()
            $value = $matches[2].Trim()
            [Environment]::SetEnvironmentVariable($name, $value, "Process")
        }
    }
}

# Get main database URL
$mainDbUrl = $env:MAIN_DATABASE_URL
if (-not $mainDbUrl) {
    Write-Host "❌ MAIN_DATABASE_URL not found in .env" -ForegroundColor Red
    exit 1
}

Write-Host "📦 Installing required packages..." -ForegroundColor Yellow
npm install pg

Write-Host ""
Write-Host "🔄 Creating migration script..." -ForegroundColor Yellow

# Create a Node.js script to run the migration
$migrationScript = @"
const { Pool } = require('pg');
const { TenantDatabaseManager } = require('./dist/lib/tenant-database-manager.js');

async function migrate() {
    const mainPool = new Pool({
        connectionString: process.env.MAIN_DATABASE_URL
    });

    try {
        console.log('📊 Fetching all tenants...');
        const result = await mainPool.query('SELECT id, name, "databaseUrl" FROM tenants WHERE "isActive" = true');
        
        console.log(`Found ${result.rows.length} active tenant(s)\n`);

        for (const tenant of result.rows) {
            try {
                console.log(`🔄 Migrating tenant: ${tenant.name} (${tenant.id})`);
                
                // Run the migration for this tenant
                await TenantDatabaseManager.migrateTenantDatabase(tenant.databaseUrl);
                
                // Seed appointment system
                await TenantDatabaseManager.seedAppointmentSystem(tenant.databaseUrl);
                
                console.log(`✅ Successfully migrated tenant: ${tenant.name}\n`);
            } catch (error) {
                console.error(`❌ Error migrating tenant ${tenant.name}:`, error.message);
                console.error(`   Continuing with next tenant...\n`);
            }
        }

        console.log('✅ All tenant migrations completed!');
    } catch (error) {
        console.error('❌ Migration error:', error);
        process.exit(1);
    } finally {
        await mainPool.end();
    }
}

migrate();
"@

# Write the migration script to a temporary file
$migrationScript | Out-File -FilePath "temp-migrate-appointments.js" -Encoding UTF8

Write-Host ""
Write-Host "🔄 Running migration..." -ForegroundColor Yellow
Write-Host ""

# Build the TypeScript project first
Write-Host "🏗️  Building project..." -ForegroundColor Yellow
npm run build

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Build failed!" -ForegroundColor Red
    Remove-Item "temp-migrate-appointments.js" -ErrorAction SilentlyContinue
    exit 1
}

# Run the migration script
node temp-migrate-appointments.js

$exitCode = $LASTEXITCODE

# Clean up
Remove-Item "temp-migrate-appointments.js" -ErrorAction SilentlyContinue

if ($exitCode -ne 0) {
    Write-Host ""
    Write-Host "❌ Migration failed!" -ForegroundColor Red
    exit $exitCode
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "✅ Migration completed successfully!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""

exit 0
