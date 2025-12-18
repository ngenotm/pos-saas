/**
 * Diagnostic Script: Check Bill Payment Journal Entry Configuration
 * 
 * This script checks all prerequisites for bill payment journal entries:
 * 1. Account mappings exist and are configured
 * 2. Payment methods are mapped to accounts
 * 3. Employee records exist for users
 * 4. Required accounts exist in chart of accounts
 * 
 * Usage: npx tsx scripts/diagnose-bill-payment-journal-entry.ts [tenantId]
 */

import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

async function diagnoseBillPaymentJournalEntry(tenantId: string) {
  console.log('🔍 Diagnosing Bill Payment Journal Entry Configuration')
  console.log('='.repeat(60))
  console.log(`Tenant ID: ${tenantId}`)
  console.log()

  let pool: Pool | null = null

  try {
    // Get tenant info
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId }
    })

    if (!tenant) {
      console.error('❌ Tenant not found:', tenantId)
      return
    }

    console.log('✅ Tenant found:', tenant.name)
    console.log('Database URL:', tenant.databaseUrl.split('@')[1]) // Hide credentials
    console.log()

    // Connect to tenant database
    pool = new Pool({ connectionString: tenant.databaseUrl })

    // Check 1: Account Mappings
    console.log('📋 Check 1: Account Mappings')
    console.log('-'.repeat(60))
    
    const accountMappingResult = await pool.query(
      `SELECT * FROM account_mappings WHERE "tenantId" = $1`,
      [tenantId]
    )

    if (accountMappingResult.rows.length === 0) {
      console.error('❌ No account mappings found for this tenant')
      console.log('   Action: Configure account mappings at /dashboard/accounting/account-mapping')
      console.log()
    } else {
      const accountMapping = accountMappingResult.rows[0]
      console.log('✅ Account mappings exist')
      
      // Check bill mappings
      const billMappings = accountMapping.billMappings || accountMapping.bill_mappings
      console.log('\n📄 Bill Mappings:')
      if (billMappings?.accountsPayableAccountId) {
        console.log(`  ✅ Accounts Payable Account: ${billMappings.accountsPayableAccountId}`)
        
        // Verify account exists
        const apAccountResult = await pool.query(
          `SELECT * FROM accounts WHERE id = $1`,
          [billMappings.accountsPayableAccountId]
        )
        if (apAccountResult.rows.length > 0) {
          const apAccount = apAccountResult.rows[0]
          console.log(`     Account: ${apAccount.code} - ${apAccount.name}`)
        } else {
          console.error(`     ❌ Account not found in chart of accounts!`)
        }
      } else {
        console.error('  ❌ Accounts Payable Account not configured')
        console.log('     Action: Go to /dashboard/accounting/account-mapping → Bills tab')
      }

      // Check payment method mappings
      const paymentMappings = accountMapping.paymentMappings || accountMapping.payment_mappings
      console.log('\n💳 Payment Method Mappings:')
      if (paymentMappings?.methodMappings && Array.isArray(paymentMappings.methodMappings)) {
        console.log(`  ✅ ${paymentMappings.methodMappings.length} payment method(s) mapped`)
        
        for (const mapping of paymentMappings.methodMappings) {
          console.log(`\n  Payment Method: ${mapping.paymentMethodName}`)
          console.log(`    - Method ID: ${mapping.paymentMethodId}`)
          console.log(`    - Account ID: ${mapping.accountId}`)
          
          // Verify payment method exists
          const paymentMethodResult = await pool.query(
            `SELECT * FROM payment_methods WHERE id = $1`,
            [mapping.paymentMethodId]
          )
          if (paymentMethodResult.rows.length > 0) {
            const paymentMethod = paymentMethodResult.rows[0]
            console.log(`    ✅ Payment method exists: ${paymentMethod.name}`)
          } else {
            console.error(`    ❌ Payment method not found!`)
          }
          
          // Verify account exists
          const accountResult = await pool.query(
            `SELECT * FROM accounts WHERE id = $1`,
            [mapping.accountId]
          )
          if (accountResult.rows.length > 0) {
            const account = accountResult.rows[0]
            console.log(`    ✅ Account exists: ${account.code} - ${account.name}`)
          } else {
            console.error(`    ❌ Account not found in chart of accounts!`)
          }
        }
      } else {
        console.error('  ❌ No payment method mappings configured')
        console.log('     Action: Go to /dashboard/accounting/account-mapping → Payments tab')
      }
    }

    console.log()

    // Check 2: Payment Methods
    console.log('📋 Check 2: Payment Methods')
    console.log('-'.repeat(60))
    
    const paymentMethodsResult = await pool.query(
      `SELECT * FROM payment_methods WHERE "isActive" = true`
    )

    if (paymentMethodsResult.rows.length === 0) {
      console.error('❌ No active payment methods found')
      console.log('   Action: Create payment methods in the system')
    } else {
      console.log(`✅ ${paymentMethodsResult.rows.length} active payment method(s) found:`)
      for (const pm of paymentMethodsResult.rows) {
        console.log(`  - ${pm.name} (ID: ${pm.id})`)
      }
    }

    console.log()

    // Check 3: Employees
    console.log('📋 Check 3: Employee Records')
    console.log('-'.repeat(60))
    
    const employeesResult = await pool.query(
      `SELECT * FROM employees LIMIT 10`
    )

    if (employeesResult.rows.length === 0) {
      console.error('❌ No employee records found')
      console.log('   Action: Ensure users have employee records in the tenant database')
    } else {
      console.log(`✅ ${employeesResult.rows.length} employee record(s) found:`)
      for (const emp of employeesResult.rows.slice(0, 5)) {
        const name = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'N/A'
        console.log(`  - ${name} (${emp.email || 'No email'})`)
        console.log(`    User ID: ${emp.userId || 'N/A'}, Employee ID: ${emp.id}`)
      }
      if (employeesResult.rows.length > 5) {
        console.log(`  ... and ${employeesResult.rows.length - 5} more`)
      }
    }

    console.log()

    // Check 4: Chart of Accounts
    console.log('📋 Check 4: Chart of Accounts')
    console.log('-'.repeat(60))
    
    const accountsResult = await pool.query(`
      SELECT * FROM accounts
      WHERE type IN ('LIABILITY', 'ASSET')
        AND category IN ('CURRENT_LIABILITY', 'CURRENT_ASSET')
      ORDER BY code
    `)

    console.log(`✅ Found ${accountsResult.rows.length} relevant account(s):`)
    
    const liabilityAccounts = accountsResult.rows.filter((a: any) => a.type === 'LIABILITY')
    const assetAccounts = accountsResult.rows.filter((a: any) => a.type === 'ASSET')
    
    console.log(`\n  Liability Accounts (for Accounts Payable):`)
    if (liabilityAccounts.length === 0) {
      console.error('  ❌ No liability accounts found')
    } else {
      for (const acc of liabilityAccounts.slice(0, 5)) {
        console.log(`    ${acc.code} - ${acc.name} (Balance: ${acc.balance})`)
      }
    }
    
    console.log(`\n  Asset Accounts (for Bank/Cash):`)
    if (assetAccounts.length === 0) {
      console.error('  ❌ No asset accounts found')
    } else {
      for (const acc of assetAccounts.slice(0, 5)) {
        console.log(`    ${acc.code} - ${acc.name} (Balance: ${acc.balance})`)
      }
    }

    console.log()

    // Check 5: Recent Bills
    console.log('📋 Check 5: Recent Bills & Payments')
    console.log('-'.repeat(60))
    
    const recentBillsResult = await pool.query(`
      SELECT b.*, 
        json_agg(
          json_build_object(
            'id', bp.id,
            'amount', bp.amount,
            'paymentMethodId', bp."paymentMethodId",
            'paymentDate', bp."paymentDate"
          )
        ) FILTER (WHERE bp.id IS NOT NULL) as payments
      FROM bills b
      LEFT JOIN bill_payments bp ON b.id = bp."billId"
      GROUP BY b.id
      ORDER BY b."createdAt" DESC
      LIMIT 5
    `)

    if (recentBillsResult.rows.length === 0) {
      console.log('ℹ️  No bills found')
    } else {
      console.log(`✅ ${recentBillsResult.rows.length} recent bill(s) found:`)
      for (const bill of recentBillsResult.rows) {
        console.log(`\n  Bill: ${bill.billNumber}`)
        console.log(`    Total: ${bill.total}, Paid: ${bill.paidAmount}, Due: ${bill.balanceDue}`)
        console.log(`    Status: ${bill.status}`)
        
        const payments = bill.payments || []
        console.log(`    Payments: ${payments.length}`)
        
        for (const payment of payments) {
          console.log(`      - Amount: ${payment.amount}`)
          console.log(`        Payment Method ID: ${payment.paymentMethodId || 'Not set'}`)
        }
      }
    }

    console.log()

    // Check 6: Journal Entries
    console.log('📋 Check 6: Journal Entries')
    console.log('-'.repeat(60))
    
    const journalEntriesResult = await pool.query(`
      SELECT je.*,
        json_agg(
          json_build_object(
            'lineNumber', jel."lineNumber",
            'accountId', jel."accountId",
            'accountCode', a.code,
            'accountName', a.name,
            'debit', jel.debit,
            'credit', jel.credit
          ) ORDER BY jel."lineNumber"
        ) as line_items
      FROM journal_entries je
      LEFT JOIN journal_entry_lines jel ON je.id = jel."journalEntryId"
      LEFT JOIN accounts a ON jel."accountId" = a.id
      WHERE je.reference LIKE 'BILL-PAY-%'
      GROUP BY je.id
      ORDER BY je."createdAt" DESC
      LIMIT 5
    `)

    if (journalEntriesResult.rows.length === 0) {
      console.log('ℹ️  No bill payment journal entries found yet')
    } else {
      console.log(`✅ ${journalEntriesResult.rows.length} bill payment journal entry(ies) found:`)
      for (const entry of journalEntriesResult.rows) {
        console.log(`\n  Entry: ${entry.entryNumber}`)
        console.log(`    Reference: ${entry.reference}`)
        console.log(`    Date: ${entry.date}`)
        console.log(`    Status: ${entry.status}`)
        console.log(`    Lines:`)
        for (const line of entry.line_items) {
          const dr = line.debit !== '0' && line.debit !== 0 ? `DR ${line.debit}` : ''
          const cr = line.credit !== '0' && line.credit !== 0 ? `CR ${line.credit}` : ''
          console.log(`      ${line.accountCode} - ${line.accountName}: ${dr}${cr}`)
        }
      }
    }

    console.log()
    console.log('='.repeat(60))
    console.log('✅ Diagnosis Complete!')
    console.log()

    // Summary
    console.log('📊 SUMMARY:')
    console.log('-'.repeat(60))
    
    const issues: string[] = []
    
    if (accountMappingResult.rows.length === 0) {
      issues.push('❌ Account mappings not configured')
    } else {
      const accountMapping = accountMappingResult.rows[0]
      const billMappings = accountMapping.billMappings || accountMapping.bill_mappings
      const paymentMappings = accountMapping.paymentMappings || accountMapping.payment_mappings
      
      if (!billMappings?.accountsPayableAccountId) {
        issues.push('❌ Accounts Payable account not configured')
      }
      
      if (!paymentMappings?.methodMappings || paymentMappings.methodMappings.length === 0) {
        issues.push('❌ Payment method mappings not configured')
      }
    }
    
    if (paymentMethodsResult.rows.length === 0) {
      issues.push('❌ No active payment methods')
    }
    
    if (employeesResult.rows.length === 0) {
      issues.push('❌ No employee records')
    }

    if (issues.length === 0) {
      console.log('✅ All checks passed! Journal entries should be created automatically.')
      console.log()
      console.log('🔬 To test:')
      console.log('1. Create a bill or use an existing bill')
      console.log('2. Record a payment with a payment method')
      console.log('3. Check the terminal/console logs for journal entry creation messages')
      console.log('4. Query: SELECT * FROM journal_entries WHERE reference LIKE \'BILL-PAY-%\'')
    } else {
      console.log('⚠️  Issues found that may prevent journal entry creation:')
      issues.forEach(issue => console.log(`   ${issue}`))
      console.log()
      console.log('📝 Action Items:')
      console.log('1. Configure account mappings at: /dashboard/accounting/account-mapping')
      console.log('   - Bills tab: Set Accounts Payable account')
      console.log('   - Payments tab: Map payment methods to bank/cash accounts')
      console.log('2. Ensure users have employee records')
      console.log('3. Create payment methods if needed')
    }

  } catch (error) {
    console.error('❌ Error during diagnosis:', error)
    if (error instanceof Error) {
      console.error('Error details:', error.message)
      console.error('Stack trace:', error.stack)
    }
  } finally {
    if (pool) {
      await pool.end()
    }
    await mainPrisma.$disconnect()
  }
}

// Main execution
const args = process.argv.slice(2)

if (args.length === 0) {
  console.error('Usage: npx tsx scripts/diagnose-bill-payment-journal-entry.ts [tenantId]')
  console.error('\nTo get tenant ID, run: npx tsx scripts/list-tenants.ts')
  process.exit(1)
}

const tenantId = args[0]
diagnoseBillPaymentJournalEntry(tenantId)
  .then(() => {
    console.log('Done!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('Fatal error:', error)
    process.exit(1)
  })
