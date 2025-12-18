/**
 * Account Balance Update Utilities
 * Handles updating account balances when journal entries are posted or voided
 */

import { AccountType } from '@prisma/client-tenant'

/**
 * Updates account balances based on journal entry lines
 * @param tenantPrisma - Tenant Prisma client
 * @param journalEntryId - ID of the journal entry
 * @param operation - 'post' to add amounts, 'void' to reverse amounts
 */
export async function updateAccountBalances(
  tenantPrisma: any,
  journalEntryId: string,
  operation: 'post' | 'void' = 'post'
): Promise<void> {
  // Get all lines for this journal entry
  const lines = await tenantPrisma.journalEntryLine.findMany({
    where: { journalEntryId },
    include: {
      account: true,
    },
  })

  if (lines.length === 0) {
    throw new Error('No journal entry lines found')
  }

  // Update each account's balance
  for (const line of lines) {
    const account = line.account
    const debit = parseFloat(line.debit.toString())
    const credit = parseFloat(line.credit.toString())

    // Calculate the change in balance based on account type
    let balanceChange = calculateBalanceChange(
      account.type,
      debit,
      credit
    )

    // If voiding, reverse the change
    if (operation === 'void') {
      balanceChange = -balanceChange
    }

    // Update the account balance
    await tenantPrisma.account.update({
      where: { id: account.id },
      data: {
        balance: {
          increment: balanceChange,
        },
      },
    })

    console.log(
      `${operation === 'post' ? '📝' : '🔄'} Updated ${account.code} - ${account.name}: ${balanceChange >= 0 ? '+' : ''}${balanceChange.toFixed(2)}`
    )
  }
}

/**
 * Calculates how much an account balance should change based on account type
 * 
 * Account Type Rules:
 * - ASSET: Debit increases (+), Credit decreases (-)
 * - EXPENSE: Debit increases (+), Credit decreases (-)
 * - LIABILITY: Credit increases (+), Debit decreases (-)
 * - EQUITY: Credit increases (+), Debit decreases (-)
 * - REVENUE: Credit increases (+), Debit decreases (-)
 */
export function calculateBalanceChange(
  accountType: AccountType,
  debit: number,
  credit: number
): number {
  switch (accountType) {
    case 'ASSET':
    case 'EXPENSE':
      // Debit increases, credit decreases
      return debit - credit

    case 'LIABILITY':
    case 'EQUITY':
    case 'REVENUE':
      // Credit increases, debit decreases
      return credit - debit

    default:
      throw new Error(`Unknown account type: ${accountType}`)
  }
}

/**
 * Recalculates an account's balance from scratch based on all posted journal entries
 * Useful for fixing balance discrepancies
 */
export async function recalculateAccountBalance(
  tenantPrisma: any,
  accountId: string
): Promise<number> {
  const account = await tenantPrisma.account.findUnique({
    where: { id: accountId },
  })

  if (!account) {
    throw new Error(`Account not found: ${accountId}`)
  }

  // Get all journal entry lines for this account from POSTED entries
  const lines = await tenantPrisma.journalEntryLine.findMany({
    where: {
      accountId,
      journalEntry: {
        status: 'POSTED',
      },
    },
  })

  let balance = 0

  for (const line of lines) {
    const debit = parseFloat(line.debit.toString())
    const credit = parseFloat(line.credit.toString())
    balance += calculateBalanceChange(account.type, debit, credit)
  }

  // Update the account with the recalculated balance
  await tenantPrisma.account.update({
    where: { id: accountId },
    data: { balance },
  })

  console.log(
    `✅ Recalculated balance for ${account.code} - ${account.name}: ${balance.toFixed(2)}`
  )

  return balance
}

/**
 * Recalculates balances for all accounts
 * WARNING: This can be slow for large datasets
 */
export async function recalculateAllAccountBalances(
  tenantPrisma: any
): Promise<void> {
  const accounts = await tenantPrisma.account.findMany({
    where: { isActive: true },
  })

  console.log(`🔄 Recalculating balances for ${accounts.length} accounts...`)

  for (const account of accounts) {
    await recalculateAccountBalance(tenantPrisma, account.id)
  }

  console.log('✅ All account balances recalculated')
}

/**
 * Gets the total debits and credits for an account
 */
export async function getAccountActivity(
  tenantPrisma: any,
  accountId: string,
  startDate?: Date,
  endDate?: Date
): Promise<{
  totalDebits: number
  totalCredits: number
  netChange: number
  transactionCount: number
}> {
  const account = await tenantPrisma.account.findUnique({
    where: { id: accountId },
  })

  if (!account) {
    throw new Error(`Account not found: ${accountId}`)
  }

  // Build date filter
  const dateFilter: any = {}
  if (startDate) {
    dateFilter.gte = startDate
  }
  if (endDate) {
    dateFilter.lte = endDate
  }

  const whereClause: any = {
    accountId,
    journalEntry: {
      status: 'POSTED',
    },
  }

  if (startDate || endDate) {
    whereClause.journalEntry.date = dateFilter
  }

  // Get all lines
  const lines = await tenantPrisma.journalEntryLine.findMany({
    where: whereClause,
  })

  let totalDebits = 0
  let totalCredits = 0

  for (const line of lines) {
    totalDebits += parseFloat(line.debit.toString())
    totalCredits += parseFloat(line.credit.toString())
  }

  const netChange = calculateBalanceChange(
    account.type,
    totalDebits,
    totalCredits
  )

  return {
    totalDebits,
    totalCredits,
    netChange,
    transactionCount: lines.length,
  }
}

/**
 * Validates that the accounting equation balances
 * Assets = Liabilities + Equity
 */
export async function validateAccountingEquation(
  tenantPrisma: any
): Promise<{
  isBalanced: boolean
  assets: number
  liabilities: number
  equity: number
  difference: number
}> {
  // Sum all asset account balances
  const assets = await tenantPrisma.account.aggregate({
    where: { type: 'ASSET', isActive: true },
    _sum: { balance: true },
  })

  // Sum all liability account balances
  const liabilities = await tenantPrisma.account.aggregate({
    where: { type: 'LIABILITY', isActive: true },
    _sum: { balance: true },
  })

  // Sum all equity account balances
  const equity = await tenantPrisma.account.aggregate({
    where: { type: 'EQUITY', isActive: true },
    _sum: { balance: true },
  })

  const totalAssets = parseFloat(assets._sum.balance?.toString() || '0')
  const totalLiabilities = parseFloat(liabilities._sum.balance?.toString() || '0')
  const totalEquity = parseFloat(equity._sum.balance?.toString() || '0')

  const difference = totalAssets - (totalLiabilities + totalEquity)
  const isBalanced = Math.abs(difference) < 0.01 // Allow for rounding errors

  return {
    isBalanced,
    assets: totalAssets,
    liabilities: totalLiabilities,
    equity: totalEquity,
    difference,
  }
}
