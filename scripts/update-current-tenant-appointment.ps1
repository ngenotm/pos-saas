# Update Current Tenant Database - Appointment System
# This script updates the current tenant database with the appointment system

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Update Current Tenant - Appointment System" -ForegroundColor Cyan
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

# Get current tenant database URL
$currentTenantDbUrl = $env:CURRENT_TENANT_DB
if (-not $currentTenantDbUrl) {
    Write-Host "❌ CURRENT_TENANT_DB not found in .env" -ForegroundColor Red
    Write-Host ""
    Write-Host "Please add CURRENT_TENANT_DB to your .env file:" -ForegroundColor Yellow
    Write-Host "CURRENT_TENANT_DB=postgresql://username:password@localhost:5432/tenant_database_name" -ForegroundColor Yellow
    Write-Host ""
    exit 1
}

Write-Host "📦 Current tenant database: $currentTenantDbUrl" -ForegroundColor Green
Write-Host ""

Write-Host "📦 Installing required packages..." -ForegroundColor Yellow
npm install pg

Write-Host ""
Write-Host "🔄 Creating update script..." -ForegroundColor Yellow

# Create a Node.js script to run the update
$updateScript = @"
const { Pool } = require('pg');

async function updateCurrentTenant() {
    const pool = new Pool({
        connectionString: process.env.CURRENT_TENANT_DB
    });

    try {
        console.log('🔄 Updating current tenant database with appointment system...\n');

        // Create appointment enums
        console.log('📋 Creating enums...');
        
        await pool.query(`
            DO \$\$ BEGIN
                CREATE TYPE "ResourceType" AS ENUM (
                    'STAFF',
                    'ROOM',
                    'EQUIPMENT',
                    'VEHICLE',
                    'OTHER'
                );
            EXCEPTION
                WHEN duplicate_object THEN 
                    RAISE NOTICE 'ResourceType enum already exists, skipping';
            END \$\$;
        `);

        await pool.query(`
            DO \$\$ BEGIN
                CREATE TYPE "AppointmentStatus" AS ENUM (
                    'SCHEDULED',
                    'CONFIRMED',
                    'CHECKED_IN',
                    'IN_PROGRESS',
                    'COMPLETED',
                    'NO_SHOW',
                    'CANCELLED',
                    'RESCHEDULED'
                );
            EXCEPTION
                WHEN duplicate_object THEN 
                    RAISE NOTICE 'AppointmentStatus enum already exists, skipping';
            END \$\$;
        `);

        await pool.query(`
            DO \$\$ BEGIN
                CREATE TYPE "AppointmentPaymentStatus" AS ENUM (
                    'UNPAID',
                    'DEPOSIT_PAID',
                    'PAID',
                    'REFUNDED'
                );
            EXCEPTION
                WHEN duplicate_object THEN 
                    RAISE NOTICE 'AppointmentPaymentStatus enum already exists, skipping';
            END \$\$;
        `);

        console.log('✅ Enums created\n');

        // Create appointment_services table
        console.log('📋 Creating appointment_services table...');
        await pool.query(`
            CREATE TABLE IF NOT EXISTS appointment_services (
                id TEXT PRIMARY KEY,
                "storeId" TEXT NOT NULL,
                name TEXT NOT NULL,
                description TEXT,
                category TEXT,
                duration INTEGER NOT NULL,
                "bufferTime" INTEGER NOT NULL DEFAULT 0,
                "allowBooking" BOOLEAN NOT NULL DEFAULT true,
                "advanceBookingDays" INTEGER,
                price DECIMAL(10, 2) NOT NULL,
                currency TEXT NOT NULL DEFAULT 'IDR',
                deposit DECIMAL(10, 2),
                "maxCapacity" INTEGER NOT NULL DEFAULT 1,
                "displayOrder" INTEGER NOT NULL DEFAULT 0,
                "isActive" BOOLEAN NOT NULL DEFAULT true,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "appointment_services_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
            )
        `);

        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_services_storeId_idx" ON appointment_services("storeId")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_services_isActive_idx" ON appointment_services("isActive")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_services_category_idx" ON appointment_services(category)`);
        console.log('✅ appointment_services table created\n');

        // Create appointment_resources table
        console.log('📋 Creating appointment_resources table...');
        await pool.query(`
            CREATE TABLE IF NOT EXISTS appointment_resources (
                id TEXT PRIMARY KEY,
                "storeId" TEXT NOT NULL,
                type "ResourceType" NOT NULL,
                name TEXT NOT NULL,
                description TEXT,
                "employeeId" TEXT,
                "isActive" BOOLEAN NOT NULL DEFAULT true,
                "defaultStartTime" TEXT,
                "defaultEndTime" TEXT,
                "displayOrder" INTEGER NOT NULL DEFAULT 0,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "appointment_resources_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
                CONSTRAINT "appointment_resources_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE SET NULL
            )
        `);

        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resources_storeId_idx" ON appointment_resources("storeId")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resources_type_idx" ON appointment_resources(type)`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resources_isActive_idx" ON appointment_resources("isActive")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resources_employeeId_idx" ON appointment_resources("employeeId")`);
        console.log('✅ appointment_resources table created\n');

        // Create appointment_service_resources junction table
        console.log('📋 Creating appointment_service_resources table...');
        await pool.query(`
            CREATE TABLE IF NOT EXISTS appointment_service_resources (
                id TEXT PRIMARY KEY,
                "serviceId" TEXT NOT NULL,
                "resourceId" TEXT NOT NULL,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "appointment_service_resources_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES appointment_services(id) ON DELETE CASCADE,
                CONSTRAINT "appointment_service_resources_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES appointment_resources(id) ON DELETE CASCADE,
                CONSTRAINT "appointment_service_resources_serviceId_resourceId_key" UNIQUE ("serviceId", "resourceId")
            )
        `);

        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_service_resources_serviceId_idx" ON appointment_service_resources("serviceId")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_service_resources_resourceId_idx" ON appointment_service_resources("resourceId")`);
        console.log('✅ appointment_service_resources table created\n');

        // Create appointment_resource_time_off table
        console.log('📋 Creating appointment_resource_time_off table...');
        await pool.query(`
            CREATE TABLE IF NOT EXISTS appointment_resource_time_off (
                id TEXT PRIMARY KEY,
                "resourceId" TEXT NOT NULL,
                "startTime" TIMESTAMP(3) NOT NULL,
                "endTime" TIMESTAMP(3) NOT NULL,
                reason TEXT,
                "isRecurring" BOOLEAN NOT NULL DEFAULT false,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "appointment_resource_time_off_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES appointment_resources(id) ON DELETE CASCADE
            )
        `);

        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resource_time_off_resourceId_idx" ON appointment_resource_time_off("resourceId")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resource_time_off_startTime_idx" ON appointment_resource_time_off("startTime")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resource_time_off_endTime_idx" ON appointment_resource_time_off("endTime")`);
        console.log('✅ appointment_resource_time_off table created\n');

        // Create appointments table
        console.log('📋 Creating appointments table...');
        await pool.query(`
            CREATE TABLE IF NOT EXISTS appointments (
                id TEXT PRIMARY KEY,
                "storeId" TEXT NOT NULL,
                "serviceId" TEXT NOT NULL,
                "resourceId" TEXT NOT NULL,
                "customerId" TEXT NOT NULL,
                "employeeId" TEXT,
                "appointmentNumber" TEXT NOT NULL,
                "startTime" TIMESTAMP(3) NOT NULL,
                "endTime" TIMESTAMP(3) NOT NULL,
                "actualStartTime" TIMESTAMP(3),
                "actualEndTime" TIMESTAMP(3),
                status "AppointmentStatus" NOT NULL DEFAULT 'SCHEDULED',
                "paymentStatus" "AppointmentPaymentStatus" NOT NULL DEFAULT 'UNPAID',
                "customerName" TEXT NOT NULL,
                "customerPhone" TEXT NOT NULL,
                "customerEmail" TEXT,
                price DECIMAL(10, 2) NOT NULL,
                "depositPaid" DECIMAL(10, 2),
                "totalPaid" DECIMAL(10, 2) NOT NULL DEFAULT 0,
                notes TEXT,
                "cancelReason" TEXT,
                "noShowReason" TEXT,
                "internalNotes" TEXT,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "appointments_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
                CONSTRAINT "appointments_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES appointment_services(id) ON DELETE CASCADE,
                CONSTRAINT "appointments_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES appointment_resources(id) ON DELETE CASCADE,
                CONSTRAINT "appointments_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE CASCADE,
                CONSTRAINT "appointments_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE SET NULL,
                CONSTRAINT "appointments_appointmentNumber_storeId_key" UNIQUE ("appointmentNumber", "storeId")
            )
        `);

        await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_storeId_idx" ON appointments("storeId")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_serviceId_idx" ON appointments("serviceId")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_resourceId_idx" ON appointments("resourceId")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_customerId_idx" ON appointments("customerId")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_employeeId_idx" ON appointments("employeeId")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_startTime_idx" ON appointments("startTime")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_endTime_idx" ON appointments("endTime")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_status_idx" ON appointments(status)`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_paymentStatus_idx" ON appointments("paymentStatus")`);
        console.log('✅ appointments table created\n');

        // Create appointment_history table
        console.log('📋 Creating appointment_history table...');
        await pool.query(`
            CREATE TABLE IF NOT EXISTS appointment_history (
                id TEXT PRIMARY KEY,
                "appointmentId" TEXT NOT NULL,
                action TEXT NOT NULL,
                "oldValue" TEXT,
                "newValue" TEXT,
                reason TEXT,
                "changedBy" TEXT,
                "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "appointment_history_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES appointments(id) ON DELETE CASCADE
            )
        `);

        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_history_appointmentId_idx" ON appointment_history("appointmentId")`);
        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_history_changedAt_idx" ON appointment_history("changedAt")`);
        console.log('✅ appointment_history table created\n');

        // Create appointment_settings table
        console.log('📋 Creating appointment_settings table...');
        await pool.query(`
            CREATE TABLE IF NOT EXISTS appointment_settings (
                id TEXT PRIMARY KEY,
                "storeId" TEXT NOT NULL UNIQUE,
                "allowOnlineBooking" BOOLEAN NOT NULL DEFAULT true,
                "advanceBookingDays" INTEGER NOT NULL DEFAULT 30,
                "minAdvanceBookingHours" INTEGER NOT NULL DEFAULT 2,
                "maxDailyAppointments" INTEGER,
                "slotInterval" INTEGER NOT NULL DEFAULT 30,
                "startTime" TEXT NOT NULL DEFAULT '09:00',
                "endTime" TEXT NOT NULL DEFAULT '17:00',
                "workingDays" TEXT NOT NULL DEFAULT '1,2,3,4,5',
                "allowDoubleBooking" BOOLEAN NOT NULL DEFAULT false,
                "autoConfirm" BOOLEAN NOT NULL DEFAULT false,
                "sendReminderEmail" BOOLEAN NOT NULL DEFAULT true,
                "sendReminderSMS" BOOLEAN NOT NULL DEFAULT false,
                "reminderHoursBefore" INTEGER NOT NULL DEFAULT 24,
                "allowCancellation" BOOLEAN NOT NULL DEFAULT true,
                "cancellationHoursBefore" INTEGER NOT NULL DEFAULT 24,
                "chargeNoShowFee" BOOLEAN NOT NULL DEFAULT false,
                "noShowFeePercentage" DECIMAL(5, 2) NOT NULL DEFAULT 0,
                "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "appointment_settings_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
            )
        `);

        await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_settings_storeId_idx" ON appointment_settings("storeId")`);
        console.log('✅ appointment_settings table created\n');

        // Seed default data
        console.log('🌱 Seeding default appointment data...');
        
        const storeResult = await pool.query('SELECT id FROM stores LIMIT 1');
        if (storeResult.rows.length === 0) {
            console.log('⚠️  No store found, skipping seeding');
        } else {
            const storeId = storeResult.rows[0].id;
            
            // Check if settings already exist
            const settingsResult = await pool.query(
                'SELECT COUNT(*) as count FROM appointment_settings WHERE "storeId" = \$1',
                [storeId]
            );
            
            if (parseInt(settingsResult.rows[0].count) === 0) {
                // Insert default appointment settings
                const settingsId = `appsetting_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
                await pool.query(`
                    INSERT INTO appointment_settings (
                        id, "storeId", "allowOnlineBooking", "advanceBookingDays", "minAdvanceBookingHours",
                        "slotInterval", "startTime", "endTime", "workingDays", "allowDoubleBooking",
                        "autoConfirm", "sendReminderEmail", "sendReminderSMS", "reminderHoursBefore",
                        "allowCancellation", "cancellationHoursBefore", "chargeNoShowFee", "noShowFeePercentage",
                        "createdAt", "updatedAt"
                    )
                    VALUES (
                        \$1, \$2, true, 30, 2,
                        30, '09:00', '17:00', '1,2,3,4,5', false,
                        false, true, false, 24,
                        true, 24, false, 0,
                        NOW(), NOW()
                    )
                `, [settingsId, storeId]);
                console.log('✅ Default appointment settings created');

                // Insert a sample service
                const serviceId = `service_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
                await pool.query(`
                    INSERT INTO appointment_services (
                        id, "storeId", name, description, category,
                        duration, "bufferTime", "allowBooking", "advanceBookingDays",
                        price, currency, "maxCapacity", "displayOrder", "isActive",
                        "createdAt", "updatedAt"
                    )
                    VALUES (
                        \$1, \$2, 'General Consultation', 'Standard consultation service', 'Consultation',
                        30, 5, true, NULL,
                        100000, 'IDR', 1, 1, true,
                        NOW(), NOW()
                    )
                `, [serviceId, storeId]);
                console.log('✅ Sample service created');
            } else {
                console.log('⏭️  Appointment settings already exist, skipping seeding');
            }
        }

        console.log('\n========================================');
        console.log('✅ Current tenant database updated successfully!');
        console.log('========================================\n');

    } catch (error) {
        console.error('\n❌ Update error:', error.message);
        console.error('\nFull error:', error);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

updateCurrentTenant();
"@

# Write the update script to a temporary file
$updateScript | Out-File -FilePath "temp-update-current-tenant.js" -Encoding UTF8

Write-Host ""
Write-Host "🔄 Running update..." -ForegroundColor Yellow
Write-Host ""

# Run the update script
node temp-update-current-tenant.js

$exitCode = $LASTEXITCODE

# Clean up
Remove-Item "temp-update-current-tenant.js" -ErrorAction SilentlyContinue

if ($exitCode -ne 0) {
    Write-Host ""
    Write-Host "❌ Update failed!" -ForegroundColor Red
    exit $exitCode
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "✅ Update completed successfully!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "You can now use the appointment system in your current tenant database." -ForegroundColor Cyan
Write-Host ""

exit 0
