/**
 * Diagnostic Script: Check appointments table schema across all tenants
 * 
 * This script checks if any tenant database still has resourceId column on appointments
 */

import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface Tenant {
  id: string
  name: string
  slug: string
  databaseUrl: string
}

async function checkTenantSchema(tenant: Tenant): Promise<void> {
  console.log(`\n📦 Checking tenant: ${tenant.name} (${tenant.slug})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    // Check if appointments table has resource_id column
    const result = await pool.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns 
      WHERE table_name = 'appointments' 
      AND column_name = 'resource_id'
    `)
    
    if (result.rows.length > 0) {
      console.log('  ❌ FOUND resource_id column on appointments:')
      console.log('     Column:', result.rows[0].column_name)
      console.log('     Type:', result.rows[0].data_type)
      console.log('     Nullable:', result.rows[0].is_nullable)
      console.log('     Default:', result.rows[0].column_default || 'none')
      return
    }
    
    console.log('  ✅ No resource_id column on appointments (correct)')
    
    // Check if appointment_service_items has resource_id
    const serviceItemResult = await pool.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable
      FROM information_schema.columns 
      WHERE table_name = 'appointment_service_items' 
      AND column_name = 'resource_id'
    `)
    
    if (serviceItemResult.rows.length > 0) {
      console.log('  ✅ Has resource_id on appointment_service_items')
      console.log('     Nullable:', serviceItemResult.rows[0].is_nullable)
    } else {
      console.log('  ℹ️  No appointment_service_items table or no resource_id column')
    }
    
  } catch (error) {
    console.error(`  ❌ Error checking ${tenant.name}:`, error)
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('\n🔍 Checking Appointments Schema Across All Tenants...\n')
  console.log('='.repeat(60))
  
  try {
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    console.log(`\n📊 Found ${tenants.length} tenant(s)\n`)

    let tenantsWithResourceId = 0
    const problematicTenants: string[] = []

    for (const tenant of tenants) {
      await checkTenantSchema(tenant)
      
      // Count if it's problematic
      const pool = new Pool({ connectionString: tenant.databaseUrl })
      try {
        const result = await pool.query(`
          SELECT EXISTS (
            SELECT 1 
            FROM information_schema.columns 
            WHERE table_name = 'appointments' 
            AND column_name = 'resource_id'
          ) as exists
        `)
        
        if (result.rows[0].exists) {
          tenantsWithResourceId++
          problematicTenants.push(tenant.name)
        }
      } finally {
        await pool.end()
      }
    }

    console.log('\n' + '='.repeat(60))
    console.log('\n📋 SUMMARY')
    console.log('='.repeat(60))
    console.log(`Total tenants: ${tenants.length}`)
    console.log(`Tenants with resource_id on appointments: ${tenantsWithResourceId}`)
    console.log(`Tenants correctly migrated: ${tenants.length - tenantsWithResourceId}`)
    
    if (problematicTenants.length > 0) {
      console.log('\n❌ Problematic tenants (still have resource_id on appointments):')
      problematicTenants.forEach(name => console.log(`   - ${name}`))
      console.log('\n⚠️  Run the migration script again to fix these tenants!')
    } else {
      console.log('\n✅ All tenants are correctly migrated!')
    }
    
    console.log('\n' + '='.repeat(60))
    
  } catch (error) {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

main()
  .then(() => {
    console.log('\n✅ Check complete')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Check failed:', error)
    process.exit(1)
  })
