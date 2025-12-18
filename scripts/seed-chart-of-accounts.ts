import './load-env'
import mainPrisma from '../lib/prisma-main'
import { TenantDatabaseManager } from '../lib/tenant-database-manager'
import { AccountType, AccountCategory } from '@prisma/client-tenant'

interface Tenant {
  id: string
  name: string
  databaseUrl: string
}


interface AccountData {
  code: string
  name: string
  type: AccountType
  category: AccountCategory
  description?: string
  parentCode?: string
  isActive: boolean
}

const chartOfAccounts: AccountData[] = [
  // ============================================
  // ASSETS (1000-1999)
  // ============================================
  {
    code: '1000',
    name: 'Cash and Cash Equivalents',
    type: 'ASSET',
    category: 'CURRENT_ASSET',
    description: 'Cash in hand and in bank accounts',
    isActive: true,
  },
  {
    code: '1010',
    name: 'Cash on Hand',
    type: 'ASSET',
    category: 'CURRENT_ASSET',
    description: 'Physical cash in registers and safes',
    parentCode: '1000',
    isActive: true,
  },
  {
    code: '1020',
    name: 'Bank Account - Checking',
    type: 'ASSET',
    category: 'CURRENT_ASSET',
    description: 'Primary checking account',
    parentCode: '1000',
    isActive: true,
  },
  {
    code: '1030',
    name: 'Bank Account - Savings',
    type: 'ASSET',
    category: 'CURRENT_ASSET',
    description: 'Savings account',
    parentCode: '1000',
    isActive: true,
  },
  {
    code: '1200',
    name: 'Accounts Receivable',
    type: 'ASSET',
    category: 'CURRENT_ASSET',
    description: 'Money owed by customers',
    isActive: true,
  },
  {
    code: '1300',
    name: 'Inventory',
    type: 'ASSET',
    category: 'CURRENT_ASSET',
    description: 'Products available for sale',
    isActive: true,
  },
  {
    code: '1400',
    name: 'Prepaid Expenses',
    type: 'ASSET',
    category: 'CURRENT_ASSET',
    description: 'Expenses paid in advance',
    isActive: true,
  },
  {
    code: '1500',
    name: 'Property and Equipment',
    type: 'ASSET',
    category: 'NON_CURRENT_ASSET',
    description: 'Fixed assets',
    isActive: true,
  },
  {
    code: '1510',
    name: 'Furniture and Fixtures',
    type: 'ASSET',
    category: 'NON_CURRENT_ASSET',
    description: 'Office and store furniture',
    parentCode: '1500',
    isActive: true,
  },
  {
    code: '1520',
    name: 'Equipment',
    type: 'ASSET',
    category: 'NON_CURRENT_ASSET',
    description: 'POS systems, computers, machinery',
    parentCode: '1500',
    isActive: true,
  },
  {
    code: '1530',
    name: 'Vehicles',
    type: 'ASSET',
    category: 'NON_CURRENT_ASSET',
    description: 'Delivery vehicles',
    parentCode: '1500',
    isActive: true,
  },
  {
    code: '1600',
    name: 'Accumulated Depreciation',
    type: 'ASSET',
    category: 'NON_CURRENT_ASSET',
    description: 'Contra-asset account for depreciation',
    isActive: true,
  },

  // ============================================
  // LIABILITIES (2000-2999)
  // ============================================
  {
    code: '2000',
    name: 'Accounts Payable',
    type: 'LIABILITY',
    category: 'CURRENT_LIABILITY',
    description: 'Money owed to suppliers',
    isActive: true,
  },
  {
    code: '2100',
    name: 'Sales Tax Payable',
    type: 'LIABILITY',
    category: 'CURRENT_LIABILITY',
    description: 'Sales tax collected from customers',
    isActive: true,
  },
  {
    code: '2200',
    name: 'Wages Payable',
    type: 'LIABILITY',
    category: 'CURRENT_LIABILITY',
    description: 'Salaries and wages owed to employees',
    isActive: true,
  },
  {
    code: '2300',
    name: 'Unearned Revenue',
    type: 'LIABILITY',
    category: 'CURRENT_LIABILITY',
    description: 'Advance payments from customers',
    isActive: true,
  },
  {
    code: '2400',
    name: 'Short-term Loans',
    type: 'LIABILITY',
    category: 'CURRENT_LIABILITY',
    description: 'Loans due within one year',
    isActive: true,
  },
  {
    code: '2500',
    name: 'Long-term Debt',
    type: 'LIABILITY',
    category: 'NON_CURRENT_LIABILITY',
    description: 'Loans and mortgages',
    isActive: true,
  },

  // ============================================
  // EQUITY (3000-3999)
  // ============================================
  {
    code: '3000',
    name: "Owner's Equity",
    type: 'EQUITY',
    category: 'EQUITY',
    description: "Owner's investment in the business",
    isActive: true,
  },
  {
    code: '3100',
    name: 'Retained Earnings',
    type: 'EQUITY',
    category: 'EQUITY',
    description: 'Cumulative profits retained in the business',
    isActive: true,
  },
  {
    code: '3200',
    name: 'Drawings',
    type: 'EQUITY',
    category: 'EQUITY',
    description: 'Owner withdrawals from the business',
    isActive: true,
  },

  // ============================================
  // REVENUE (4000-4999)
  // ============================================
  {
    code: '4000',
    name: 'Sales Revenue',
    type: 'REVENUE',
    category: 'OPERATING_REVENUE',
    description: 'Revenue from product sales',
    isActive: true,
  },
  {
    code: '4100',
    name: 'Service Revenue',
    type: 'REVENUE',
    category: 'OPERATING_REVENUE',
    description: 'Revenue from services provided',
    isActive: true,
  },
  {
    code: '4200',
    name: 'Shipping and Handling Revenue',
    type: 'REVENUE',
    category: 'OPERATING_REVENUE',
    description: 'Revenue from delivery charges',
    isActive: true,
  },
  {
    code: '4900',
    name: 'Other Income',
    type: 'REVENUE',
    category: 'NON_OPERATING_REVENUE',
    description: 'Miscellaneous income',
    isActive: true,
  },
  {
    code: '4910',
    name: 'Interest Income',
    type: 'REVENUE',
    category: 'NON_OPERATING_REVENUE',
    description: 'Interest earned on bank accounts',
    isActive: true,
  },

  // ============================================
  // COST OF GOODS SOLD (5000-5999)
  // ============================================
  {
    code: '5000',
    name: 'Cost of Goods Sold',
    type: 'EXPENSE',
    category: 'COST_OF_GOODS_SOLD',
    description: 'Direct costs of products sold',
    isActive: true,
  },
  {
    code: '5100',
    name: 'Purchase Discounts',
    type: 'EXPENSE',
    category: 'COST_OF_GOODS_SOLD',
    description: 'Discounts received from suppliers',
    isActive: true,
  },
  {
    code: '5200',
    name: 'Freight and Shipping',
    type: 'EXPENSE',
    category: 'COST_OF_GOODS_SOLD',
    description: 'Shipping costs for inventory',
    isActive: true,
  },

  // ============================================
  // OPERATING EXPENSES (6000-6999)
  // ============================================
  {
    code: '6000',
    name: 'Salaries and Wages',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Employee compensation',
    isActive: true,
  },
  {
    code: '6100',
    name: 'Rent Expense',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Store and office rent',
    isActive: true,
  },
  {
    code: '6200',
    name: 'Utilities',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Electricity, water, gas, internet',
    isActive: true,
  },
  {
    code: '6300',
    name: 'Office Supplies',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Stationery, paper, pens, etc.',
    isActive: true,
  },
  {
    code: '6400',
    name: 'Advertising and Marketing',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Marketing campaigns and advertising',
    isActive: true,
  },
  {
    code: '6500',
    name: 'Insurance',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Business insurance premiums',
    isActive: true,
  },
  {
    code: '6600',
    name: 'Repairs and Maintenance',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Equipment and facility maintenance',
    isActive: true,
  },
  {
    code: '6700',
    name: 'Depreciation Expense',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Depreciation of fixed assets',
    isActive: true,
  },
  {
    code: '6800',
    name: 'Bank Fees',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Banking and transaction fees',
    isActive: true,
  },
  {
    code: '6900',
    name: 'Professional Fees',
    type: 'EXPENSE',
    category: 'OPERATING_EXPENSE',
    description: 'Legal and accounting services',
    isActive: true,
  },

  // ============================================
  // OTHER EXPENSES (7000-7999)
  // ============================================
  {
    code: '7000',
    name: 'Interest Expense',
    type: 'EXPENSE',
    category: 'NON_OPERATING_EXPENSE',
    description: 'Interest paid on loans',
    isActive: true,
  },
  {
    code: '7100',
    name: 'Loss on Asset Sale',
    type: 'EXPENSE',
    category: 'NON_OPERATING_EXPENSE',
    description: 'Losses from selling assets',
    isActive: true,
  },
  {
    code: '7900',
    name: 'Miscellaneous Expense',
    type: 'EXPENSE',
    category: 'NON_OPERATING_EXPENSE',
    description: 'Other non-operating expenses',
    isActive: true,
  },
]

async function seedChartOfAccounts(tenantDatabaseUrl: string, tenantId: string, tenantName: string) {
  console.log(`\n🌱 Seeding Chart of Accounts for: ${tenantName}`)
  console.log(`📊 Total accounts to create: ${chartOfAccounts.length}`)
  
  const tenantPrisma = TenantDatabaseManager.getTenantClient(tenantDatabaseUrl, tenantId)

  try {
    // Check if accounts already exist
    const existingCount = await tenantPrisma.account.count()
    if (existingCount > 0) {
      console.log(`⚠️  Found ${existingCount} existing accounts. Skipping seed to avoid duplicates.`)
      console.log('💡 To re-seed, delete all accounts first or modify this script.')
      return
    }

    // Create a map to store created accounts by code for parent-child relationships
    const accountMap = new Map<string, any>()

    // First pass: Create all accounts without parent relationships
    console.log('📝 Creating parent accounts...')
    const parentAccounts = chartOfAccounts.filter((acc) => !acc.parentCode)
    
    for (const accountData of parentAccounts) {
      const { parentCode, ...data } = accountData
      const account = await tenantPrisma.account.create({
        data: {
          ...data,
          balance: 0,
        },
      })
      accountMap.set(account.code, account)
      console.log(`  ✅ Created: ${account.code} - ${account.name}`)
    }

    // Second pass: Create child accounts with parent relationships
    console.log('📝 Creating child accounts...')
    const childAccounts = chartOfAccounts.filter((acc) => acc.parentCode)
    
    for (const accountData of childAccounts) {
      const { parentCode, ...data } = accountData
      
      if (!parentCode) continue

      const parentAccount = accountMap.get(parentCode)
      if (!parentAccount) {
        console.error(`  ❌ Parent account not found: ${parentCode} for ${accountData.code}`)
        continue
      }

      const account = await tenantPrisma.account.create({
        data: {
          ...data,
          balance: 0,
          parentId: parentAccount.id,
        },
      })
      accountMap.set(account.code, account)
      console.log(`  ✅ Created: ${account.code} - ${account.name} (parent: ${parentCode})`)
    }

    const finalCount = await tenantPrisma.account.count()
    console.log(`\n✅ Successfully seeded ${finalCount} accounts!`)
    
    // Print account summary by type
    console.log('\n📊 Account Summary:')
    const assets = await tenantPrisma.account.count({ where: { type: 'ASSET' } })
    const liabilities = await tenantPrisma.account.count({ where: { type: 'LIABILITY' } })
    const equity = await tenantPrisma.account.count({ where: { type: 'EQUITY' } })
    const revenue = await tenantPrisma.account.count({ where: { type: 'REVENUE' } })
    const expenses = await tenantPrisma.account.count({ where: { type: 'EXPENSE' } })
    
    console.log(`  Assets: ${assets}`)
    console.log(`  Liabilities: ${liabilities}`)
    console.log(`  Equity: ${equity}`)
    console.log(`  Revenue: ${revenue}`)
    console.log(`  Expenses: ${expenses}`)

  } catch (error) {
    console.error('❌ Error seeding chart of accounts:', error)
    throw error
  } finally {
    await tenantPrisma.$disconnect()
  }
}

// Main execution
async function main() {
  console.log('🚀 Starting Chart of Accounts Seed Script')
  console.log('=' .repeat(60))

  try {
    // Get all tenants
    console.log('📋 Fetching all tenants...')
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        databaseUrl: true,
      },
    })

    if (tenants.length === 0) {
      console.log('\n⚠️  No tenants found. Nothing to seed.')
      return
    }

    console.log(`✅ Found ${tenants.length} tenant(s)`)

    // Seed each tenant
    let successCount = 0
    let skipCount = 0
    let errorCount = 0

    for (const tenant of tenants) {
      try {
        await seedChartOfAccounts(tenant.databaseUrl, tenant.id, tenant.name)
        successCount++
      } catch (error: any) {
        if (error.message && error.message.includes('existing accounts')) {
          skipCount++
        } else {
          errorCount++
          console.error(`❌ Error seeding tenant ${tenant.name}:`, error.message)
        }
      }
    }

    console.log('\n' + '='.repeat(60))
    console.log('📊 Summary:')
    console.log(`  ✅ Successfully seeded: ${successCount} tenant(s)`)
    console.log(`  ⏭️  Skipped (already seeded): ${skipCount} tenant(s)`)
    console.log(`  ❌ Errors: ${errorCount} tenant(s)`)
    console.log('='.repeat(60))

    if (errorCount > 0) {
      process.exit(1)
    }
  } finally {
    await mainPrisma.$disconnect()
  }
}

main()
  .catch((error) => {
    console.error('Fatal error:', error)
    process.exit(1)
  })
