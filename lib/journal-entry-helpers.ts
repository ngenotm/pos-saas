/**
 * Journal Entry Helper Functions
 * 
 * Provides utilities for creating automatic journal entries from business transactions.
 * Integrates with Account Mapping configuration to determine which accounts to use.
 */

import { PrismaClient as TenantPrismaClient, Prisma } from "@prisma/client-tenant"

// Use Prisma's Decimal type
type Decimal = Prisma.Decimal

interface AccountMappings {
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

/**
 * Get account mappings for a tenant
 */
export async function getAccountMappings(
  tenantDb: TenantPrismaClient,
  tenantId: string
): Promise<AccountMappings | null> {
  const mapping = await tenantDb.accountMapping.findFirst({
    where: { tenantId },
  })

  if (!mapping) {
    return null
  }

  return {
    purchaseOrder: mapping.purchaseOrderMappings as any,
    bill: mapping.billMappings as any,
    payment: mapping.paymentMappings as any,
    sales: mapping.salesMappings as any,
    inventory: mapping.inventoryMappings as any,
  }
}

/**
 * Generate next journal entry number
 */
async function generateJournalEntryNumber(
  tenantDb: TenantPrismaClient
): Promise<string> {
  const lastEntry = await tenantDb.journalEntry.findFirst({
    orderBy: { entryNumber: 'desc' },
  })

  if (!lastEntry) {
    return 'JE-00001'
  }

  const lastNumber = parseInt(lastEntry.entryNumber.split('-')[1] || '0')
  const nextNumber = lastNumber + 1
  return `JE-${String(nextNumber).padStart(5, '0')}`
}

/**
 * Create journal entry for goods receipt (Purchase Order)
 * 
 * When goods are received:
 * DR Inventory Asset Account    (cost of goods)
 * DR Input Tax Account           (tax amount)
 *   CR Accounts Payable Account  (total amount)
 */
export async function createGoodsReceiptEntry(
  tenantDb: TenantPrismaClient,
  tenantId: string,
  poId: string,
  employeeId: string,
  mappings?: AccountMappings | null
): Promise<{ success: boolean; entryId?: string; error?: string }> {
  try {
    // Get account mappings if not provided
    if (!mappings) {
      mappings = await getAccountMappings(tenantDb, tenantId)
    }

    // Check if mappings are configured
    if (!mappings?.purchaseOrder?.inventoryAssetAccountId ||
        !mappings?.purchaseOrder?.accountsPayableAccountId ||
        !mappings?.purchaseOrder?.inputTaxAccountId) {
      console.warn(`Account mappings not configured for tenant ${tenantId}. Skipping journal entry creation.`)
      return { success: false, error: 'Account mappings not configured' }
    }

    // Get purchase order with items
    const po = await tenantDb.purchaseOrder.findUnique({
      where: { id: poId },
      include: {
        items: {
          include: {
            taxes: true,
          },
        },
      },
    })

    if (!po) {
      return { success: false, error: 'Purchase order not found' }
    }

    // Only create entry for RECEIVED status
    if (po.status !== 'RECEIVED') {
      console.warn(`Purchase order ${poId} is not in RECEIVED status. Skipping journal entry.`)
      return { success: false, error: 'Purchase order not fully received' }
    }

    // Check if journal entry already exists for this PO
    const existingEntry = await tenantDb.journalEntry.findFirst({
      where: {
        reference: `PO-${po.poNumber}`,
      },
    })

    if (existingEntry) {
      console.warn(`Journal entry already exists for PO ${po.poNumber}`)
      return { success: false, error: 'Journal entry already exists' }
    }

    // Calculate amounts
    const subtotal = new Prisma.Decimal(po.subtotal.toString())
    const taxAmount = new Prisma.Decimal(po.taxAmount.toString())
    const total = new Prisma.Decimal(po.total.toString())

    // Generate entry number
    const entryNumber = await generateJournalEntryNumber(tenantDb)

    // Create journal entry with lines
    const journalEntry = await tenantDb.journalEntry.create({
      data: {
        entryNumber,
        date: po.receivedDate || new Date(),
        description: `Goods received from PO ${po.poNumber}`,
        reference: `PO-${po.poNumber}`,
        status: 'POSTED',
        storeId: po.storeId,
        createdById: employeeId,
        approvedById: employeeId,
        approvedAt: new Date(),
        lineItems: {
          create: [
            // DR Inventory Asset
            {
              accountId: mappings.purchaseOrder.inventoryAssetAccountId,
              description: `Inventory received - PO ${po.poNumber}`,
              debit: subtotal,
              credit: new Prisma.Decimal(0),
              lineNumber: 1,
              storeId: po.storeId,
            },
            // DR Input Tax
            {
              accountId: mappings.purchaseOrder.inputTaxAccountId,
              description: `Input tax - PO ${po.poNumber}`,
              debit: taxAmount,
              credit: new Prisma.Decimal(0),
              lineNumber: 2,
              storeId: po.storeId,
            },
            // CR Accounts Payable
            {
              accountId: mappings.purchaseOrder.accountsPayableAccountId,
              description: `Amount payable to supplier - PO ${po.poNumber}`,
              debit: new Prisma.Decimal(0),
              credit: total,
              lineNumber: 3,
              storeId: po.storeId,
            },
          ],
        },
      },
      include: {
        lineItems: true,
      },
    })

    // Update account balances
    await updateAccountBalances(tenantDb, journalEntry.lineItems as any)

    console.log(`✅ Created journal entry ${entryNumber} for PO ${po.poNumber}`)

    return { success: true, entryId: journalEntry.id }
  } catch (error) {
    console.error('Error creating goods receipt entry:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Create journal entry for sales order confirmation
 * 
 * When a sales order is confirmed:
 * DR Accounts Receivable Account  (total amount)
 *   CR Revenue Account             (subtotal)
 *   CR Output Tax Account          (tax amount)
 */
export async function createSalesOrderEntry(
  tenantDb: TenantPrismaClient,
  tenantId: string,
  soId: string,
  employeeId: string,
  mappings?: AccountMappings | null
): Promise<{ success: boolean; entryId?: string; error?: string }> {
  try {
    console.log('🔍 createSalesOrderEntry started')
    console.log('Parameters:', { tenantId, soId, employeeId })

    // Get account mappings if not provided
    if (!mappings) {
      console.log('📂 Loading account mappings...')
      mappings = await getAccountMappings(tenantDb, tenantId)
      console.log('Account mappings loaded:', mappings ? 'Yes' : 'No')
    }

    // Check if mappings are configured
    if (!mappings?.sales?.accountsReceivableAccountId ||
        !mappings?.sales?.revenueAccountId ||
        !mappings?.sales?.outputTaxAccountId) {
      console.warn(`⚠️ Sales account mappings not configured for tenant ${tenantId}. Skipping journal entry creation.`)
      console.log('Sales mappings:', mappings?.sales)
      return { success: false, error: 'Sales account mappings not configured' }
    }

    console.log('✅ Sales account mappings configured:')
    console.log('  - AR Account:', mappings.sales.accountsReceivableAccountId)
    console.log('  - Revenue Account:', mappings.sales.revenueAccountId)
    console.log('  - Output Tax Account:', mappings.sales.outputTaxAccountId)

    // Get sales order with items
    console.log('📄 Loading sales order...')
    const so = await tenantDb.salesOrder.findUnique({
      where: { id: soId },
      include: {
        items: {
          include: {
            taxes: true,
          },
        },
      },
    })

    if (!so) {
      console.error('❌ Sales order not found:', soId)
      return { success: false, error: 'Sales order not found' }
    }

    console.log('✅ Sales order found:', so.soNumber)

    // Only create entry for CONFIRMED status (or later)
    if (so.status === 'DRAFT') {
      console.warn(`⚠️ Sales order ${soId} is still in DRAFT status. Skipping journal entry.`)
      return { success: false, error: 'Sales order not confirmed' }
    }

    // Check if journal entry already exists for this SO
    const existingEntry = await tenantDb.journalEntry.findFirst({
      where: {
        reference: `SO-${so.soNumber}`,
      },
    })

    if (existingEntry) {
      console.warn(`⚠️ Journal entry already exists for SO ${so.soNumber}`)
      return { success: false, error: 'Journal entry already exists' }
    }

    // Calculate amounts
    const subtotal = new Prisma.Decimal(so.subtotal.toString())
    const taxAmount = new Prisma.Decimal(so.taxAmount.toString())
    const total = new Prisma.Decimal(so.total.toString())

    console.log('💰 Amounts:', {
      subtotal: subtotal.toString(),
      taxAmount: taxAmount.toString(),
      total: total.toString()
    })

    // Generate entry number
    console.log('🔢 Generating entry number...')
    const entryNumber = await generateJournalEntryNumber(tenantDb)
    console.log('✅ Entry number:', entryNumber)

    // Create journal entry with lines
    console.log('💾 Creating journal entry...')
    const journalEntry = await tenantDb.journalEntry.create({
      data: {
        entryNumber,
        date: so.orderDate,
        description: `Sales order confirmed - ${so.soNumber}`,
        reference: `SO-${so.soNumber}`,
        status: 'POSTED',
        storeId: so.storeId,
        createdById: employeeId,
        approvedById: employeeId,
        approvedAt: new Date(),
        lineItems: {
          create: [
            // DR Accounts Receivable
            {
              accountId: mappings.sales.accountsReceivableAccountId,
              description: `Amount receivable from customer - SO ${so.soNumber}`,
              debit: total,
              credit: new Prisma.Decimal(0),
              lineNumber: 1,
              storeId: so.storeId,
            },
            // CR Revenue Account
            {
              accountId: mappings.sales.revenueAccountId,
              description: `Sales revenue - SO ${so.soNumber}`,
              debit: new Prisma.Decimal(0),
              credit: subtotal,
              lineNumber: 2,
              storeId: so.storeId,
            },
            // CR Output Tax
            {
              accountId: mappings.sales.outputTaxAccountId,
              description: `Output tax - SO ${so.soNumber}`,
              debit: new Prisma.Decimal(0),
              credit: taxAmount,
              lineNumber: 3,
              storeId: so.storeId,
            },
          ],
        },
      },
      include: {
        lineItems: true,
      },
    })

    console.log('✅ Journal entry created:', journalEntry.id)

    // Update account balances
    console.log('💰 Updating account balances...')
    await updateAccountBalances(tenantDb, journalEntry.lineItems as any)
    console.log('✅ Account balances updated')

    console.log(`✅ Created journal entry ${entryNumber} for SO ${so.soNumber}`)

    return { success: true, entryId: journalEntry.id }
  } catch (error) {
    console.error('❌ Error creating sales order entry:', error)
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace')
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
/**
 * Update account balances based on journal entry lines
 */
async function updateAccountBalances(
  tenantDb: TenantPrismaClient,
  lines: Array<{
    accountId: string
    debit: Prisma.Decimal
    credit: Prisma.Decimal
  }>
): Promise<void> {
  for (const line of lines) {
    const account = await tenantDb.account.findUnique({
      where: { id: line.accountId },
    })

    if (!account) {
      console.warn(`Account ${line.accountId} not found`)
      continue
    }

    // Calculate new balance based on account type
    // For ASSET and EXPENSE accounts: increase on debit, decrease on credit
    // For LIABILITY, EQUITY, and REVENUE accounts: increase on credit, decrease on debit
    let balanceChange = new Prisma.Decimal(0)

    if (account.type === 'ASSET' || account.type === 'EXPENSE') {
      balanceChange = new Prisma.Decimal(line.debit.toString()).minus(new Prisma.Decimal(line.credit.toString()))
    } else {
      balanceChange = new Prisma.Decimal(line.credit.toString()).minus(new Prisma.Decimal(line.debit.toString()))
    }

    // Update account balance
    await tenantDb.account.update({
      where: { id: line.accountId },
      data: {
        balance: {
          increment: balanceChange,
        },
      },
    })
  }
}

/**
 * Create journal entry for bill payment
 * 
 * When a bill is paid:
 * DR Accounts Payable Account    (bill amount)
 *   CR Bank/Cash Account         (payment amount)
 */
export async function createBillPaymentEntry(
  tenantDb: TenantPrismaClient,
  tenantId: string,
  billId: string,
  paymentMethodId: string,
  amount: Prisma.Decimal,
  employeeId: string,
  mappings?: AccountMappings | null
): Promise<{ success: boolean; entryId?: string; error?: string }> {
  try {
    console.log('🔍 createBillPaymentEntry started')
    console.log('Parameters:', { tenantId, billId, paymentMethodId, amount: amount.toString(), employeeId })
    
    // Get account mappings if not provided
    if (!mappings) {
      console.log('📂 Loading account mappings...')
      mappings = await getAccountMappings(tenantDb, tenantId)
      console.log('Account mappings loaded:', mappings ? 'Yes' : 'No')
    }

    // Check if mappings are configured
    if (!mappings?.bill?.accountsPayableAccountId ||
        !mappings?.payment?.methodMappings) {
      console.warn(`⚠️ Account mappings not configured for tenant ${tenantId}. Skipping journal entry creation.`)
      console.log('Bill mappings:', mappings?.bill)
      console.log('Payment mappings:', mappings?.payment)
      return { success: false, error: 'Account mappings not configured' }
    }

    console.log('✅ Account mappings configured:')
    console.log('  - AP Account:', mappings.bill.accountsPayableAccountId)
    console.log('  - Payment methods count:', mappings.payment.methodMappings.length)

    // Find payment method account mapping
    const paymentMapping = mappings.payment.methodMappings.find(
      (m) => m.paymentMethodId === paymentMethodId
    )

    if (!paymentMapping) {
      console.warn(`⚠️ Payment method ${paymentMethodId} not mapped to an account`)
      console.log('Available payment method mappings:', mappings.payment.methodMappings.map(m => ({
        id: m.paymentMethodId,
        name: m.paymentMethodName,
        accountId: m.accountId
      })))
      return { success: false, error: 'Payment method not mapped' }
    }

    console.log('✅ Payment method mapping found:')
    console.log('  - Method:', paymentMapping.paymentMethodName)
    console.log('  - Account:', paymentMapping.accountId)

    // Get bill
    console.log('📄 Loading bill...')
    const bill = await tenantDb.bill.findUnique({
      where: { id: billId },
    })

    if (!bill) {
      console.error('❌ Bill not found:', billId)
      return { success: false, error: 'Bill not found' }
    }

    console.log('✅ Bill found:', bill.billNumber)

    // Generate entry number
    console.log('🔢 Generating entry number...')
    const entryNumber = await generateJournalEntryNumber(tenantDb)
    console.log('✅ Entry number:', entryNumber)

    // Create journal entry
    console.log('💾 Creating journal entry...')
    const journalEntry = await tenantDb.journalEntry.create({
      data: {
        entryNumber,
        date: new Date(),
        description: `Payment for bill ${bill.billNumber}`,
        reference: `BILL-PAY-${bill.billNumber}`,
        status: 'POSTED',
        storeId: bill.storeId,
        createdById: employeeId,
        approvedById: employeeId,
        approvedAt: new Date(),
        lineItems: {
          create: [
            // DR Accounts Payable
            {
              accountId: mappings.bill.accountsPayableAccountId,
              description: `Payment for bill ${bill.billNumber}`,
              debit: amount,
              credit: new Prisma.Decimal(0),
              lineNumber: 1,
              storeId: bill.storeId,
            },
            // CR Bank/Cash Account
            {
              accountId: paymentMapping.accountId,
              description: `Payment via ${paymentMapping.paymentMethodName}`,
              debit: new Prisma.Decimal(0),
              credit: amount,
              lineNumber: 2,
              storeId: bill.storeId,
            },
          ],
        },
      },
      include: {
        lineItems: true,
      },
    })

    console.log('✅ Journal entry created:', journalEntry.id)

    // Update account balances
    console.log('💰 Updating account balances...')
    await updateAccountBalances(tenantDb, journalEntry.lineItems as any)
    console.log('✅ Account balances updated')

    console.log(`✅ Created journal entry ${entryNumber} for bill payment ${bill.billNumber}`)

    return { success: true, entryId: journalEntry.id }
  } catch (error) {
    console.error('❌ Error creating bill payment entry:', error)
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace')
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Create journal entry for sales order delivery
 * 
 * When goods are delivered (inventory OUT):
 * DR Cost of Goods Sold (COGS)    (cost based on product costs)
 *   CR Inventory Asset Account     (cost of goods delivered)
 * 
 * This recognizes the cost of goods sold when inventory is delivered to customers.
 */
export async function createSalesOrderDeliveryEntry(
  tenantDb: TenantPrismaClient,
  tenantId: string,
  soId: string,
  employeeId: string,
  mappings?: AccountMappings | null
): Promise<{ success: boolean; entryId?: string; error?: string }> {
  try {
    console.log('🔍 createSalesOrderDeliveryEntry started')
    console.log('Parameters:', { tenantId, soId, employeeId })

    // Get account mappings if not provided
    if (!mappings) {
      console.log('📂 Loading account mappings...')
      mappings = await getAccountMappings(tenantDb, tenantId)
      console.log('Account mappings loaded:', mappings ? 'Yes' : 'No')
    }

    // Check if inventory mappings are configured
    if (!mappings?.inventory) {
      console.log('⚠️ No inventory mappings found')
      return {
        success: false,
        error: 'Inventory account mappings not configured',
      }
    }

    if (!mappings.inventory.cogsAccountId || !mappings.inventory.inventoryAssetAccountId) {
      console.log('⚠️ Missing required inventory accounts')
      console.log('COGS Account:', mappings.inventory.cogsAccountId || 'NOT SET')
      console.log('Inventory Asset Account:', mappings.inventory.inventoryAssetAccountId || 'NOT SET')
      return {
        success: false,
        error: 'COGS or Inventory Asset account not configured in inventory mappings',
      }
    }

    console.log('✅ Inventory account mappings configured:')
    console.log('  - COGS Account:', mappings.inventory.cogsAccountId)
    console.log('  - Inventory Asset Account:', mappings.inventory.inventoryAssetAccountId)

    // Load sales order with items and their products
    console.log('📄 Loading sales order...')
    const salesOrder = await tenantDb.salesOrder.findUnique({
      where: { id: soId },
      include: {
        items: {
          include: {
            product: true,
            variantCombination: true,
          }
        }
      }
    })

    if (!salesOrder) {
      console.log('❌ Sales order not found')
      return {
        success: false,
        error: 'Sales order not found',
      }
    }

    console.log('✅ Sales order found:', salesOrder.soNumber)

    // Check if SO is in a valid state (should be DELIVERED or PARTIALLY_DELIVERED)
    if (!['DELIVERED', 'PARTIALLY_DELIVERED', 'PROCESSING'].includes(salesOrder.status)) {
      console.log(`⚠️ Sales order status is ${salesOrder.status}, skipping journal entry`)
      return {
        success: false,
        error: `Sales order must be DELIVERED, PARTIALLY_DELIVERED, or PROCESSING to create journal entry (current: ${salesOrder.status})`,
      }
    }

    // Check if journal entry already exists for this SO
    const existingEntry = await tenantDb.journalEntry.findFirst({
      where: {
        reference: `SO-DELIVERY-${salesOrder.soNumber}`,
      }
    })

    if (existingEntry) {
      console.log('⚠️ Journal entry already exists for this delivery')
      return {
        success: false,
        error: 'Journal entry already exists for this sales order delivery',
      }
    }

    // Calculate total COGS (cost of goods sold)
    // For now, we'll use the average cost or unit price as cost
    // In a real system, you'd use FIFO, LIFO, or weighted average costing
    let totalCOGS = new Prisma.Decimal(0)
    
    for (const item of salesOrder.items) {
      if (item.deliveredQty && Number(item.deliveredQty) > 0 && item.product) {
        // Use product cost if available, otherwise use unit price as approximation
        const costPerUnit = item.product.cost || item.unitPrice
        const deliveredQty = new Prisma.Decimal(item.deliveredQty.toString())
        const itemCOGS = new Prisma.Decimal(costPerUnit.toString()).mul(deliveredQty)
        totalCOGS = totalCOGS.add(itemCOGS)
        
        console.log(`  Item: ${item.description}`)
        console.log(`    Delivered: ${item.deliveredQty}, Cost/Unit: ${costPerUnit}, COGS: ${itemCOGS}`)
      }
    }

    console.log('💰 Total COGS:', totalCOGS.toString())

    // If no COGS calculated (no items with costs), skip journal entry
    if (totalCOGS.lte(0)) {
      console.log('⚠️ No COGS calculated (zero or negative), skipping journal entry')
      return {
        success: false,
        error: 'No cost of goods sold calculated for delivered items',
      }
    }

    // Generate entry number
    console.log('🔢 Generating entry number...')
    const entryNumber = await generateJournalEntryNumber(tenantDb)
    console.log('✅ Entry number:', entryNumber)

    // Create journal entry
    console.log('💾 Creating journal entry...')
    const journalEntry = await tenantDb.journalEntry.create({
      data: {
        entryNumber,
        date: new Date(),
        description: `Cost of goods sold for ${salesOrder.soNumber} delivery`,
        reference: `SO-DELIVERY-${salesOrder.soNumber}`,
        status: 'POSTED',
        storeId: salesOrder.storeId,
        createdById: employeeId,
        approvedById: employeeId,
        approvedAt: new Date(),
        lineItems: {
          create: [
            // DR Cost of Goods Sold
            {
              accountId: mappings.inventory.cogsAccountId,
              description: `COGS for ${salesOrder.soNumber} delivery`,
              debit: totalCOGS,
              credit: new Prisma.Decimal(0),
              lineNumber: 1,
              storeId: salesOrder.storeId,
            },
            // CR Inventory Asset
            {
              accountId: mappings.inventory.inventoryAssetAccountId,
              description: `Inventory reduction for ${salesOrder.soNumber} delivery`,
              debit: new Prisma.Decimal(0),
              credit: totalCOGS,
              lineNumber: 2,
              storeId: salesOrder.storeId,
            },
          ],
        },
      },
      include: {
        lineItems: true,
      },
    })

    console.log('✅ Journal entry created:', journalEntry.id)

    // Update account balances
    console.log('💰 Updating account balances...')
    await updateAccountBalances(tenantDb, journalEntry.lineItems as any)
    console.log('✅ Account balances updated')

    console.log(`✅ Created journal entry ${entryNumber} for SO ${salesOrder.soNumber} delivery`)

    return { success: true, entryId: journalEntry.id }
  } catch (error) {
    console.error('❌ Error creating sales order delivery entry:', error)
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace')
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
