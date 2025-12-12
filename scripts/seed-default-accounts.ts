/**
 * Script to seed default accounts for existing tenants
 * Run this once to add default chart of accounts to all existing tenant databases
 */

import { PrismaClient as MainPrismaClient } from '@prisma/client'
import TenantDatabaseManager from '../lib/tenant-database-manager'

const mainPrisma = new MainPrismaClient()

interface Tenant {
  id: string
  name: string
  databaseUrl: string
}

async function seedAllTenants() {
  console.log('🌱 Starting default accounts seeding for all tenants...\n')

  try {
    // Fetch all tenants
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    console.log(`📊 Found ${tenants.length} tenant(s) to process\n`)

    let successCount = 0
    let skipCount = 0
    let errorCount = 0

    for (const tenant of tenants) {
      console.log(`\n🏢 Processing tenant: ${tenant.name} (${tenant.id})`)
      console.log(`   Database: ${tenant.databaseUrl.split('@')[1]?.split('/')[1] || 'unknown'}`)

      try {
        await TenantDatabaseManager.seedDefaultAccounts(tenant.databaseUrl)
        successCount++
        console.log(`   ✅ Successfully seeded accounts`)
      } catch (error: any) {
        if (error.message?.includes('already exist')) {
          skipCount++
          console.log(`   ⏭️  Accounts already exist, skipped`)
        } else {
          errorCount++
          console.error(`   ❌ Error seeding accounts:`, error.message)
        }
      }
    }

    console.log('\n' + '='.repeat(60))
    console.log('📊 Seeding Summary:')
    console.log(`   ✅ Successfully seeded: ${successCount}`)
    console.log(`   ⏭️  Skipped (already exists): ${skipCount}`)
    console.log(`   ❌ Errors: ${errorCount}`)
    console.log('='.repeat(60))

    if (errorCount > 0) {
      console.log('\n⚠️  Some tenants encountered errors. Please check the logs above.')
      process.exit(1)
    } else {
      console.log('\n✅ All tenants processed successfully!')
      process.exit(0)
    }
  } catch (error) {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the script
seedAllTenants()
