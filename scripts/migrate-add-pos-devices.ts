// Script to add pos_devices table to existing tenant databases
import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

async function addPosDevicesToTenants() {
  try {
    console.log('🔍 Finding all tenants...')
    
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    console.log(`📦 Found ${tenants.length} tenant(s)\n`)

    for (const tenant of tenants) {
      console.log(`🔄 Migrating tenant: ${tenant.name} (${tenant.id})`)
      
      try {
        await addPosDevicesTable(tenant.databaseUrl)
        console.log(`✅ Successfully migrated: ${tenant.name}\n`)
      } catch (error: any) {
        console.error(`❌ Failed to migrate ${tenant.name}:`, error.message)
        console.error(`   Database URL: ${tenant.databaseUrl}\n`)
      }
    }

    console.log('🎉 Migration complete!')
  } catch (error) {
    console.error('❌ Error during migration:', error)
    throw error
  } finally {
    await mainPrisma.$disconnect()
  }
}

async function addPosDevicesTable(databaseUrl: string): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl })
  
  try {
    console.log('  📝 Creating pos_devices table...')
    
    // Create pos_devices table if not exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pos_devices (
        id TEXT PRIMARY KEY,
        "storeId" TEXT NOT NULL,
        "deviceName" TEXT NOT NULL,
        "deviceCode" TEXT UNIQUE NOT NULL,
        "deviceType" TEXT,
        "macAddress" TEXT,
        "ipAddress" TEXT,
        "allowedUserIds" TEXT[] DEFAULT '{}',
        "allowPayment" BOOLEAN NOT NULL DEFAULT true,
        "allowRefund" BOOLEAN NOT NULL DEFAULT false,
        "allowDiscount" BOOLEAN NOT NULL DEFAULT true,
        "allowVoid" BOOLEAN NOT NULL DEFAULT false,
        "requirePin" BOOLEAN NOT NULL DEFAULT false,
        pin TEXT,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "lastActiveAt" TIMESTAMP(3),
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "pos_devices_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
      )
    `)

    // Create indexes
    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_devices_storeId_idx" ON pos_devices("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_devices_deviceCode_idx" ON pos_devices("deviceCode")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_devices_isActive_idx" ON pos_devices("isActive")
    `)

    console.log('  ✅ pos_devices table created successfully')
  } catch (error) {
    console.error('  ❌ Error creating pos_devices table:', error)
    throw error
  } finally {
    await pool.end()
  }
}

// Run migration
addPosDevicesToTenants()
  .then(() => {
    console.log('✅ All migrations completed successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('❌ Migration failed:', error)
    process.exit(1)
  })
