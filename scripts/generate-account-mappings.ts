/**
 * Generate Account Mappings Script
 * 
 * This script creates default account mappings for existing tenant databases.
 * It analyzes the chart of accounts and suggests appropriate mappings for:
 * - Purchase Orders (Inventory Asset, Accounts Payable, Input Tax)
 * - Bills (Expense, Accounts Payable, Input Tax)
 * - Payments (Bank/Cash accounts for each payment method)
 * - Sales (Revenue, Accounts Receivable, Output Tax)
 * - Inventory (Inventory Asset, COGS, Adjustment)
 * 
 * Usage:
 *   npx tsx scripts/generate-account-mappings.ts <tenantId>
 *   npx tsx scripts/generate-account-mappings.ts all  # Process all tenants
 */

import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from "pg"

interface AccountMapping {
  purchaseOrder?: {
    inventoryAssetAccountId?: string
    accountsPayableAccountId?: string
    inputTaxAccountId?: string
  }
  bill?: {
    expenseAccountId?: string
    accountsPayableAccountId?: string
    inputTaxAccountId?: string
  }
  payment?: {
    methodMappings: Array<{
      paymentMethodId: string
      paymentMethodName: string
      accountId: string
    }>
  }
  sales?: {
    revenueAccountId?: string
    accountsReceivableAccountId?: string
    outputTaxAccountId?: string
  }
  inventory?: {
    inventoryAssetAccountId?: string
    cogsAccountId?: string
    adjustmentAccountId?: string
  }
}

interface Account {
  id: string
  code: string
  name: string
  type: string
  category: string
}

interface PaymentMethod {
  id: string
  name: string
  isCash: boolean
}

interface TenantInfo {
  id: string
  name: string
  databaseUrl: string
}

/**
 * Find the best matching account by keyword search
 */
function findAccountByKeywords(
  accounts: Account[],
  keywords: string[],
  type: string,
  category?: string
): Account | null {
  // First, filter by type and category
  let filtered = accounts.filter((acc) => acc.type === type)
  if (category) {
    filtered = filtered.filter((acc) => acc.category === category)
  }

  // Then search by keywords
  for (const keyword of keywords) {
    const found = filtered.find(
      (acc) =>
        acc.name.toLowerCase().includes(keyword.toLowerCase()) ||
        acc.code.toLowerCase().includes(keyword.toLowerCase())
    )
    if (found) return found
  }

  // If no keyword match, return first account of the type
  return filtered[0] || null
}

/**
 * Generate account mappings for a tenant
 */
async function generateAccountMappingsForTenant(
  tenantId: string,
  databaseUrl: string
): Promise<void> {
  console.log(`\n📊 Processing tenant: ${tenantId}`)
  console.log(`   Database: ${databaseUrl.split("@")[1]}`)

  const pool = new Pool({ connectionString: databaseUrl })

  try {
    // Check if account mappings already exist
    const existingResult = await pool.query(
      `SELECT id FROM account_mappings WHERE "tenantId" = $1 LIMIT 1`,
      [tenantId]
    )

    if (existingResult.rows.length > 0) {
      console.log(`   ⚠️  Account mappings already exist for this tenant`)
      console.log(`   ℹ️  Skipping... (use --force to overwrite)`)
      return
    }

    // Fetch all accounts
    const accountsResult = await pool.query<Account>(`
      SELECT id, code, name, type, category
      FROM accounts
      WHERE "isActive" = true
      ORDER BY code
    `)
    const accounts = accountsResult.rows

    if (accounts.length === 0) {
      console.log(`   ⚠️  No accounts found in chart of accounts`)
      console.log(`   ℹ️  Please create accounts first`)
      return
    }

    console.log(`   ✓ Found ${accounts.length} accounts`)

    // Fetch all payment methods
    const paymentMethodsResult = await pool.query<PaymentMethod>(`
      SELECT id, name, "isCash"
      FROM payment_methods
      WHERE "isActive" = true
    `)
    const paymentMethods = paymentMethodsResult.rows

    console.log(`   ✓ Found ${paymentMethods.length} payment methods`)

    // Build account mappings
    const mappings: AccountMapping = {
      payment: { methodMappings: [] },
    }

    // Purchase Order Mappings
    console.log(`   🔍 Searching for purchase order accounts...`)
    const inventoryAsset = findAccountByKeywords(
      accounts,
      ["inventory", "stock", "merchandise"],
      "ASSET",
      "CURRENT_ASSET"
    )
    const accountsPayable = findAccountByKeywords(
      accounts,
      ["accounts payable", "payable", "ap", "creditors"],
      "LIABILITY",
      "CURRENT_LIABILITY"
    )
    const inputTax = findAccountByKeywords(
      accounts,
      ["input tax", "input vat", "vat input", "tax receivable", "gst input"],
      "ASSET",
      "CURRENT_ASSET"
    )

    if (inventoryAsset && accountsPayable && inputTax) {
      mappings.purchaseOrder = {
        inventoryAssetAccountId: inventoryAsset.id,
        accountsPayableAccountId: accountsPayable.id,
        inputTaxAccountId: inputTax.id,
      }
      console.log(
        `      ✓ Inventory Asset: ${inventoryAsset.code} - ${inventoryAsset.name}`
      )
      console.log(
        `      ✓ Accounts Payable: ${accountsPayable.code} - ${accountsPayable.name}`
      )
      console.log(`      ✓ Input Tax: ${inputTax.code} - ${inputTax.name}`)
    } else {
      console.log(`      ⚠️  Could not find all required accounts`)
    }

    // Bill Mappings
    console.log(`   🔍 Searching for bill accounts...`)
    const expense = findAccountByKeywords(
      accounts,
      ["expense", "operating expense", "cost", "opex"],
      "EXPENSE",
      "OPERATING_EXPENSE"
    )

    if (expense && accountsPayable && inputTax) {
      mappings.bill = {
        expenseAccountId: expense.id,
        accountsPayableAccountId: accountsPayable.id,
        inputTaxAccountId: inputTax.id,
      }
      console.log(`      ✓ Expense: ${expense.code} - ${expense.name}`)
      console.log(
        `      ✓ Accounts Payable: ${accountsPayable.code} - ${accountsPayable.name}`
      )
      console.log(`      ✓ Input Tax: ${inputTax.code} - ${inputTax.name}`)
    } else {
      console.log(`      ⚠️  Could not find all required accounts`)
    }

    // Payment Mappings (map each payment method to a bank/cash account)
    console.log(`   🔍 Mapping payment methods to accounts...`)
    for (const method of paymentMethods) {
      let account: Account | null = null

      if (method.isCash) {
        // Find cash account
        account = findAccountByKeywords(
          accounts,
          ["cash", "petty cash", "cash on hand"],
          "ASSET",
          "CURRENT_ASSET"
        )
      } else {
        // Find bank account
        account = findAccountByKeywords(
          accounts,
          ["bank", "checking", "savings", method.name.toLowerCase()],
          "ASSET",
          "CURRENT_ASSET"
        )
      }

      if (account) {
        mappings.payment?.methodMappings.push({
          paymentMethodId: method.id,
          paymentMethodName: method.name,
          accountId: account.id,
        })
        console.log(
          `      ✓ ${method.name} → ${account.code} - ${account.name}`
        )
      } else {
        console.log(`      ⚠️  No account found for ${method.name}`)
      }
    }

    // Sales Mappings
    console.log(`   🔍 Searching for sales accounts...`)
    const revenue = findAccountByKeywords(
      accounts,
      ["revenue", "sales", "income", "sales revenue"],
      "REVENUE",
      "OPERATING_REVENUE"
    )
    const accountsReceivable = findAccountByKeywords(
      accounts,
      ["accounts receivable", "receivable", "ar", "debtors", "trade receivables"],
      "ASSET",
      "CURRENT_ASSET"
    )
    const outputTax = findAccountByKeywords(
      accounts,
      ["output tax", "output vat", "vat output", "tax payable", "gst output", "sales tax"],
      "LIABILITY",
      "CURRENT_LIABILITY"
    )

    if (revenue && accountsReceivable && outputTax) {
      mappings.sales = {
        revenueAccountId: revenue.id,
        accountsReceivableAccountId: accountsReceivable.id,
        outputTaxAccountId: outputTax.id,
      }
      console.log(`      ✓ Revenue: ${revenue.code} - ${revenue.name}`)
      console.log(
        `      ✓ Accounts Receivable: ${accountsReceivable.code} - ${accountsReceivable.name}`
      )
      console.log(`      ✓ Output Tax: ${outputTax.code} - ${outputTax.name}`)
    } else {
      console.log(`      ⚠️  Could not find all required accounts`)
    }

    // Inventory Mappings
    console.log(`   🔍 Searching for inventory accounts...`)
    const cogs = findAccountByKeywords(
      accounts,
      ["cost of goods sold", "cogs", "cost of sales", "cos"],
      "EXPENSE",
      "COST_OF_GOODS_SOLD"
    )
    const adjustment = findAccountByKeywords(
      accounts,
      [
        "inventory adjustment",
        "shrinkage",
        "write off",
        "stock adjustment",
        "inventory variance",
      ],
      "EXPENSE",
      "OPERATING_EXPENSE"
    )

    if (inventoryAsset && cogs && adjustment) {
      mappings.inventory = {
        inventoryAssetAccountId: inventoryAsset.id,
        cogsAccountId: cogs.id,
        adjustmentAccountId: adjustment.id,
      }
      console.log(
        `      ✓ Inventory Asset: ${inventoryAsset.code} - ${inventoryAsset.name}`
      )
      console.log(`      ✓ COGS: ${cogs.code} - ${cogs.name}`)
      console.log(`      ✓ Adjustment: ${adjustment.code} - ${adjustment.name}`)
    } else {
      console.log(`      ⚠️  Could not find all required accounts`)
    }

    // Save account mappings
    console.log(`   💾 Saving account mappings...`)
    
    const id = `am_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    await pool.query(
      `
      INSERT INTO account_mappings (
        id,
        "tenantId",
        "purchaseOrderMappings",
        "billMappings",
        "paymentMappings",
        "salesMappings",
        "inventoryMappings",
        "createdAt",
        "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
    `,
      [
        id,
        tenantId,
        JSON.stringify(mappings.purchaseOrder || {}),
        JSON.stringify(mappings.bill || {}),
        JSON.stringify(mappings.payment || { methodMappings: [] }),
        JSON.stringify(mappings.sales || {}),
        JSON.stringify(mappings.inventory || {}),
      ]
    )

    console.log(`   ✅ Account mappings created successfully!`)

    // Summary
    const completedSections = [
      mappings.purchaseOrder ? "Purchase Orders" : null,
      mappings.bill ? "Bills" : null,
      mappings.payment?.methodMappings.length ? "Payments" : null,
      mappings.sales ? "Sales" : null,
      mappings.inventory ? "Inventory" : null,
    ].filter(Boolean)

    console.log(
      `   📊 Configured ${completedSections.length}/5 sections: ${completedSections.join(", ")}`
    )
  } catch (error) {
    console.error(`   ❌ Error processing tenant ${tenantId}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

/**
 * Main execution
 */
async function main() {
  console.log("🚀 Account Mapping Generator")
  console.log("=" .repeat(50))

  const args = process.argv.slice(2)
  const tenantIdArg = args[0]
  const forceOverwrite = args.includes("--force")

  if (!tenantIdArg) {
    console.error("\n❌ Error: Tenant ID required")
    console.log("\nUsage:")
    console.log("  npx tsx scripts/generate-account-mappings.ts <tenantId>")
    console.log("  npx tsx scripts/generate-account-mappings.ts all")
    console.log("\nOptions:")
    console.log("  --force    Overwrite existing mappings")
    process.exit(1)
  }

  try {
    if (tenantIdArg === "all") {
      // Process all tenants
      console.log("\n📋 Fetching all tenants...")
      const tenants = await mainPrisma.tenant.findMany({
        select: { id: true, name: true, databaseUrl: true },
      })

      console.log(`✓ Found ${tenants.length} tenants\n`)

      let successCount = 0
      let skipCount = 0
      let errorCount = 0

      for (const tenant of tenants) {
        try {
          await generateAccountMappingsForTenant(tenant.id, tenant.databaseUrl)
          successCount++
        } catch (error) {
          if (
            error instanceof Error &&
            error.message.includes("already exist")
          ) {
            skipCount++
          } else {
            errorCount++
          }
        }
      }

      console.log("\n" + "=".repeat(50))
      console.log("📊 Summary:")
      console.log(`   ✅ Successfully processed: ${successCount}`)
      console.log(`   ⏭️  Skipped (already exists): ${skipCount}`)
      console.log(`   ❌ Errors: ${errorCount}`)
    } else {
      // Process single tenant
      const tenant = await mainPrisma.tenant.findUnique({
        where: { id: tenantIdArg },
        select: { id: true, name: true, databaseUrl: true },
      })

      if (!tenant) {
        console.error(`\n❌ Error: Tenant '${tenantIdArg}' not found`)
        process.exit(1)
      }

      await generateAccountMappingsForTenant(tenant.id, tenant.databaseUrl)
    }

    console.log("\n✅ Done!")
  } catch (error) {
    console.error("\n❌ Fatal error:", error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the script
main()
