/**
 * Test script to verify POS order sync with cashDrawerSessionId
 * 
 * Run: npx tsx scripts/test-pos-order-sync.ts
 */

import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface TestResult {
  test: string
  status: 'PASS' | 'FAIL' | 'WARN'
  message: string
  details?: any
}

const results: TestResult[] = []

async function testTenantDatabase(tenantId: string, dbUrl: string) {
  const pool = new Pool({ connectionString: dbUrl })
  
  try {
    console.log(`\n🔍 Testing tenant: ${tenantId}`)
    
    // Test 1: Check if column exists
    const columnCheck = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'orders' 
        AND column_name = 'cashDrawerSessionId'
    `)
    
    if (columnCheck.rows.length === 0) {
      results.push({
        test: `${tenantId} - Column Exists`,
        status: 'FAIL',
        message: 'Column cashDrawerSessionId not found in orders table',
      })
      return
    }
    
    results.push({
      test: `${tenantId} - Column Exists`,
      status: 'PASS',
      message: `Column exists (type: ${columnCheck.rows[0].data_type}, nullable: ${columnCheck.rows[0].is_nullable})`,
    })
    
    // Test 2: Check if index exists
    const indexCheck = await pool.query(`
      SELECT indexname
      FROM pg_indexes
      WHERE tablename = 'orders'
        AND indexname = 'orders_cashDrawerSessionId_idx'
    `)
    
    results.push({
      test: `${tenantId} - Index Exists`,
      status: indexCheck.rows.length > 0 ? 'PASS' : 'WARN',
      message: indexCheck.rows.length > 0 ? 'Index exists' : 'Index not found',
    })
    
    // Test 3: Check if foreign key exists
    const fkCheck = await pool.query(`
      SELECT
        tc.constraint_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_name = 'orders'
        AND kcu.column_name = 'cashDrawerSessionId'
    `)
    
    results.push({
      test: `${tenantId} - Foreign Key`,
      status: fkCheck.rows.length > 0 ? 'PASS' : 'WARN',
      message: fkCheck.rows.length > 0 
        ? `FK exists: ${fkCheck.rows[0].constraint_name}`
        : 'Foreign key not found',
    })
    
    // Test 4: Check if cash_drawer_sessions table exists
    const sessionTableCheck = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_name = 'cash_drawer_sessions'
    `)
    
    results.push({
      test: `${tenantId} - Session Table`,
      status: sessionTableCheck.rows.length > 0 ? 'PASS' : 'FAIL',
      message: sessionTableCheck.rows.length > 0 
        ? 'cash_drawer_sessions table exists'
        : 'cash_drawer_sessions table not found',
    })
    
    // Test 5: Count orders with sessions
    const ordersWithSessions = await pool.query(`
      SELECT COUNT(*) as count
      FROM orders
      WHERE "cashDrawerSessionId" IS NOT NULL
    `)
    
    const totalOrders = await pool.query(`
      SELECT COUNT(*) as count
      FROM orders
    `)
    
    results.push({
      test: `${tenantId} - Orders Data`,
      status: 'PASS',
      message: `${ordersWithSessions.rows[0].count} orders with sessions out of ${totalOrders.rows[0].count} total`,
    })
    
    // Test 6: Check for orphaned session IDs (should not exist if FK is proper)
    const orphanCheck = await pool.query(`
      SELECT COUNT(*) as count
      FROM orders o
      WHERE o."cashDrawerSessionId" IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM cash_drawer_sessions cs
          WHERE cs.id = o."cashDrawerSessionId"
        )
    `)
    
    const orphanCount = parseInt(orphanCheck.rows[0].count)
    results.push({
      test: `${tenantId} - Data Integrity`,
      status: orphanCount === 0 ? 'PASS' : 'FAIL',
      message: orphanCount === 0 
        ? 'No orphaned session IDs found'
        : `Found ${orphanCount} orders with invalid session IDs`,
      details: orphanCount > 0 ? { orphanedOrders: orphanCount } : undefined,
    })
    
  } catch (error: any) {
    results.push({
      test: `${tenantId} - Database Test`,
      status: 'FAIL',
      message: error.message,
      details: error,
    })
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🧪 Testing Cash Drawer Session Integration with Orders')
  console.log('=' .repeat(70))
  
  try {
    // Get all tenants
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        slug: true,
        databaseUrl: true,
      },
    })
    
    console.log(`\n📊 Found ${tenants.length} tenant(s) to test\n`)
    
    // Test first 3 tenants (or all if less than 3)
    const tenantsToTest = tenants.slice(0, 3)
    
    for (const tenant of tenantsToTest) {
      if (!tenant.databaseUrl) {
        results.push({
          test: `${tenant.slug} - Database URL`,
          status: 'FAIL',
          message: 'No database URL found',
        })
        continue
      }
      
      await testTenantDatabase(tenant.slug, tenant.databaseUrl)
    }
    
    // Print summary
    console.log('\n' + '='.repeat(70))
    console.log('📋 TEST SUMMARY')
    console.log('='.repeat(70))
    
    const passed = results.filter(r => r.status === 'PASS').length
    const failed = results.filter(r => r.status === 'FAIL').length
    const warnings = results.filter(r => r.status === 'WARN').length
    
    console.log(`\n✅ Passed: ${passed}`)
    console.log(`❌ Failed: ${failed}`)
    console.log(`⚠️  Warnings: ${warnings}`)
    console.log(`📦 Total: ${results.length}`)
    
    // Show details
    console.log('\n' + '-'.repeat(70))
    console.log('DETAILED RESULTS')
    console.log('-'.repeat(70))
    
    for (const result of results) {
      const icon = result.status === 'PASS' ? '✅' : result.status === 'FAIL' ? '❌' : '⚠️'
      console.log(`\n${icon} ${result.test}`)
      console.log(`   ${result.message}`)
      if (result.details) {
        console.log(`   Details:`, result.details)
      }
    }
    
    // Recommendations
    console.log('\n' + '='.repeat(70))
    console.log('💡 RECOMMENDATIONS')
    console.log('='.repeat(70))
    
    if (failed > 0) {
      console.log('\n❌ CRITICAL: Some tests failed!')
      console.log('   - Review the failed tests above')
      console.log('   - Run migration script if column is missing')
      console.log('   - Check database connectivity')
    }
    
    if (warnings > 0) {
      console.log('\n⚠️  Some tests have warnings:')
      console.log('   - Missing indexes may affect performance')
      console.log('   - Missing foreign keys may allow invalid data')
      console.log('   - Consider running the migration script again')
    }
    
    if (failed === 0 && warnings === 0) {
      console.log('\n✅ All tests passed! Cash drawer session integration is ready.')
      console.log('\n📝 Next steps:')
      console.log('   1. Test POS sync API without cashDrawerSessionId (should work)')
      console.log('   2. Test POS sync API with valid session ID (should work)')
      console.log('   3. Test POS sync API with invalid session ID (should fail gracefully)')
    }
    
    console.log('\n' + '='.repeat(70))
    
  } catch (error) {
    console.error('\n❌ Test failed:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

main()
