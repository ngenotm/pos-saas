/**
 * Verification Script: Check project_history table columns
 * 
 * This script verifies that the project_history table has the correct columns
 * matching the Prisma schema.
 */

import { PrismaClient as MainPrismaClient } from '@prisma/client-main'
import { Pool } from 'pg'
import 'dotenv-flow/config'

const mainPrisma = new MainPrismaClient()

interface Tenant {
  id: string
  name: string
  slug: string
  databaseUrl: string
}

interface ColumnInfo {
  column_name: string
  data_type: string
}

async function checkTableColumns(tenant: Tenant): Promise<void> {
  console.log(`\n📦 Checking tenant: ${tenant.name} (${tenant.slug})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    // Get current columns
    const result = await pool.query<ColumnInfo>(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'project_history'
      ORDER BY ordinal_position
    `)

    const columns = result.rows.map(r => r.column_name)
    
    console.log('  📋 Current columns:', columns.join(', '))
    
    // Expected columns based on schema
    const expectedColumns = ['id', 'project_id', 'employee_id', 'action', 'field', 'old_value', 'new_value', 'reason', 'created_at']
    
    // Check for missing columns
    const missingColumns = expectedColumns.filter(col => !columns.includes(col))
    
    if (missingColumns.length > 0) {
      console.log('  ⚠️  Missing columns:', missingColumns.join(', '))
    } else {
      console.log('  ✅ All required columns present')
    }
    
    // Check for unexpected columns
    const unexpectedColumns = columns.filter(col => !expectedColumns.includes(col))
    
    if (unexpectedColumns.length > 0) {
      console.log('  ⚠️  Unexpected columns:', unexpectedColumns.join(', '))
    }
    
  } catch (error) {
    console.error(`  ❌ Error checking ${tenant.name}:`, error)
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('========================================')
  console.log('🔍 Project History Table Column Verification')
  console.log('========================================\n')
  
  console.log('📋 Fetching active tenants...')
  
  const tenants = await mainPrisma.tenant.findMany({
    where: {
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      slug: true,
      databaseUrl: true,
    },
  })
  
  console.log(`✅ Found ${tenants.length} active tenant(s)\n`)
  
  if (tenants.length === 0) {
    console.log('⚠️  No active tenants found')
    return
  }
  
  // Check each tenant
  for (const tenant of tenants) {
    await checkTableColumns(tenant)
  }
  
  console.log('\n========================================')
  console.log('📊 Verification Complete')
  console.log('========================================')
}

main()
  .catch((error) => {
    console.error('❌ Fatal error during verification:', error)
    process.exit(1)
  })
  .finally(async () => {
    await mainPrisma.$disconnect()
  })
