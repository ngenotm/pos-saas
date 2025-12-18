/**
 * Script to seed default account mappings for existing tenants
 * Run this once to add default account mappings to all existing tenant databases
 * that don't already have account mappings configured
 */

/**
 * Load environment variables first
 */
import './load-env'
import { PrismaClient as MainPrismaClient } from '@prisma/client'
import TenantDatabaseManager from '../lib/tenant-database-manager'

const mainPrisma = new MainPrismaClient() as any // Type workaround for main schema

interface Tenant {
  id: string
  name: string
  databaseUrl: string
  status: string
}

async function seedAllTenants() {
  console.log('🗺️  Starting default account mappings seeding for all tenants...\n')

  try {
    // Fetch all active tenants
    const tenants = await mainPrisma.tenant.findMany({
      where: {
        status: {
          in: ['ACTIVE', 'TRIAL']
        }
      },
      select: {
        id: true,
        name: true,
        databaseUrl: true,
        status: true,
      },
      orderBy: {
        name: 'asc'
      }
    })

    console.log(`📊 Found ${tenants.length} active/trial tenant(s) to process\n`)

    if (tenants.length === 0) {
      console.log('⚠️  No active tenants found. Exiting...')
      process.exit(0)
    }

    let successCount = 0
    let skipCount = 0
    let errorCount = 0
    const successTenants: string[] = []
    const skipTenants: string[] = []
    const errorTenants: Array<{ name: string; error: string }> = []

    for (const tenant of tenants) {
      console.log(`\n🏢 Processing tenant: ${tenant.name} (${tenant.id})`)
      console.log(`   Status: ${tenant.status}`)
      console.log(`   Database: ${tenant.databaseUrl.split('@')[1]?.split('/')[1] || 'unknown'}`)

      try {
        await TenantDatabaseManager.seedDefaultAccountMapping(
          tenant.databaseUrl,
          tenant.id
        )
        successCount++
        successTenants.push(tenant.name)
        console.log(`   ✅ Successfully seeded account mappings`)
      } catch (error: any) {
        if (error.message?.includes('already exist')) {
          skipCount++
          skipTenants.push(tenant.name)
          console.log(`   ⏭️  Account mappings already exist, skipped`)
        } else if (error.message?.includes('No active connection')) {
          skipCount++
          skipTenants.push(tenant.name)
          console.log(`   ⏭️  Cannot connect to database, skipped`)
        } else {
          errorCount++
          errorTenants.push({ name: tenant.name, error: error.message })
          console.error(`   ❌ Error seeding account mappings:`, error.message)
        }
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(70))
    console.log('📊 Account Mapping Seeding Summary:')
    console.log('='.repeat(70))
    console.log(`   ✅ Successfully seeded: ${successCount}`)
    console.log(`   ⏭️  Skipped (already exists or no connection): ${skipCount}`)
    console.log(`   ❌ Errors: ${errorCount}`)
    console.log(`   📈 Total processed: ${tenants.length}`)
    console.log('='.repeat(70))

    if (successCount > 0) {
      console.log('\n✅ Successfully seeded tenants:')
      successTenants.forEach(name => console.log(`   - ${name}`))
    }

    if (skipCount > 0) {
      console.log('\n⏭️  Skipped tenants:')
      skipTenants.forEach(name => console.log(`   - ${name}`))
    }

    if (errorCount > 0) {
      console.log('\n❌ Failed tenants:')
      errorTenants.forEach(({ name, error }) => {
        console.log(`   - ${name}: ${error}`)
      })
    }

    console.log('\n' + '='.repeat(70))

    if (errorCount > 0) {
      console.log('\n⚠️  Some tenants encountered errors. Please check the logs above.')
      console.log('💡 You can re-run this script to retry failed tenants.')
      process.exit(1)
    } else {
      console.log('\n🎉 All tenants processed successfully!')
      console.log('\n📋 Next Steps:')
      console.log('   1. Verify account mappings in admin UI')
      console.log('   2. Test creating purchase orders, bills, and sales')
      console.log('   3. Confirm journal entries are created correctly')
      process.exit(0)
    }
  } catch (error) {
    console.error('\n❌ Fatal error:', error)
    console.error('\nStack trace:', (error as Error).stack)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the script
console.log('🚀 Account Mapping Seed Script v1.0')
console.log('=' .repeat(70))
console.log('This script will seed default account mappings for all active tenants.')
console.log('Tenants that already have account mappings will be skipped.')
console.log('=' .repeat(70) + '\n')

seedAllTenants()
