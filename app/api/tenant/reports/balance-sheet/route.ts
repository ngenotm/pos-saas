import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant selected' }, { status: 400 })
    }

    const searchParams = request.nextUrl.searchParams
    const asOfDate = searchParams.get('asOfDate') || new Date().toISOString().split('T')[0]

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Get all asset, liability, and equity accounts
    const accounts = await prisma.account.findMany({
      where: {
        OR: [
          { type: 'ASSET' },
          { type: 'LIABILITY' },
          { type: 'EQUITY' }
        ],
        isActive: true
      },
      orderBy: [
        { type: 'asc' },
        { category: 'asc' },
        { code: 'asc' }
      ],
      include: {
        parent: {
          select: {
            id: true,
            code: true,
            name: true
          }
        }
      }
    })

    // Calculate balances as of the specified date
    const accountsWithBalances = await Promise.all(
      accounts.map(async (account: any) => {
        const lines = await prisma.journalEntryLine.findMany({
          where: {
            accountId: account.id,
            journalEntry: {
              status: 'POSTED',
              date: {
                lte: new Date(asOfDate)
              }
            }
          },
          select: {
            debit: true,
            credit: true
          }
        })

        const totalDebit = lines.reduce((sum: number, line: any) => sum + parseFloat(line.debit.toString()), 0)
        const totalCredit = lines.reduce((sum: number, line: any) => sum + parseFloat(line.credit.toString()), 0)

        // Calculate balance based on account type
        let balance = 0
        if (account.type === 'ASSET') {
          balance = totalDebit - totalCredit
        } else {
          // LIABILITY and EQUITY have normal credit balances
          balance = totalCredit - totalDebit
        }

        return {
          id: account.id,
          code: account.code,
          name: account.name,
          type: account.type,
          category: account.category,
          parentId: account.parentId,
          parent: account.parent,
          balance: balance
        }
      })
    )

    // Filter out zero balance accounts
    const activeAccounts = accountsWithBalances.filter((acc: any) => Math.abs(acc.balance) > 0.001)

    // Separate by type
    const assetAccounts = activeAccounts.filter((acc: any) => acc.type === 'ASSET')
    const liabilityAccounts = activeAccounts.filter((acc: any) => acc.type === 'LIABILITY')
    const equityAccounts = activeAccounts.filter((acc: any) => acc.type === 'EQUITY')

    // Group assets by category
    const assetsByCategory = {
      CURRENT_ASSET: assetAccounts.filter((acc: any) => acc.category === 'CURRENT_ASSET'),
      NON_CURRENT_ASSET: assetAccounts.filter((acc: any) => acc.category === 'NON_CURRENT_ASSET'),
      OTHER: assetAccounts.filter((acc: any) => !['CURRENT_ASSET', 'NON_CURRENT_ASSET'].includes(acc.category))
    }

    // Group liabilities by category
    const liabilitiesByCategory = {
      CURRENT_LIABILITY: liabilityAccounts.filter((acc: any) => acc.category === 'CURRENT_LIABILITY'),
      NON_CURRENT_LIABILITY: liabilityAccounts.filter((acc: any) => acc.category === 'NON_CURRENT_LIABILITY'),
      OTHER: liabilityAccounts.filter((acc: any) => !['CURRENT_LIABILITY', 'NON_CURRENT_LIABILITY'].includes(acc.category))
    }

    // Calculate totals
    const totalCurrentAssets = assetsByCategory.CURRENT_ASSET.reduce((sum: number, acc: any) => sum + acc.balance, 0)
    const totalNonCurrentAssets = assetsByCategory.NON_CURRENT_ASSET.reduce((sum: number, acc: any) => sum + acc.balance, 0)
    const totalOtherAssets = assetsByCategory.OTHER.reduce((sum: number, acc: any) => sum + acc.balance, 0)
    const totalAssets = assetAccounts.reduce((sum: number, acc: any) => sum + acc.balance, 0)

    const totalCurrentLiabilities = liabilitiesByCategory.CURRENT_LIABILITY.reduce((sum: number, acc: any) => sum + acc.balance, 0)
    const totalNonCurrentLiabilities = liabilitiesByCategory.NON_CURRENT_LIABILITY.reduce((sum: number, acc: any) => sum + acc.balance, 0)
    const totalOtherLiabilities = liabilitiesByCategory.OTHER.reduce((sum: number, acc: any) => sum + acc.balance, 0)
    const totalLiabilities = liabilityAccounts.reduce((sum: number, acc: any) => sum + acc.balance, 0)

    const totalEquity = equityAccounts.reduce((sum: number, acc: any) => sum + acc.balance, 0)

    // Calculate net income from the beginning of time to asOfDate
    const revenueAccounts = await prisma.account.findMany({
      where: { type: 'REVENUE', isActive: true }
    })
    const expenseAccounts = await prisma.account.findMany({
      where: { type: 'EXPENSE', isActive: true }
    })

    const allIncomeAccounts = [...revenueAccounts, ...expenseAccounts]
    const netIncomeCalculation = await Promise.all(
      allIncomeAccounts.map(async (account: any) => {
        const lines = await prisma.journalEntryLine.findMany({
          where: {
            accountId: account.id,
            journalEntry: {
              status: 'POSTED',
              date: { lte: new Date(asOfDate) }
            }
          },
          select: { debit: true, credit: true }
        })

        const totalDebit = lines.reduce((sum: number, line: any) => sum + parseFloat(line.debit.toString()), 0)
        const totalCredit = lines.reduce((sum: number, line: any) => sum + parseFloat(line.credit.toString()), 0)

        if (account.type === 'REVENUE') {
          return totalCredit - totalDebit
        } else {
          return totalDebit - totalCredit
        }
      })
    )

    const totalRevenue = netIncomeCalculation.slice(0, revenueAccounts.length).reduce((sum: number, val: number) => sum + val, 0)
    const totalExpenses = netIncomeCalculation.slice(revenueAccounts.length).reduce((sum: number, val: number) => sum + val, 0)
    const netIncome = totalRevenue - totalExpenses

    // Total equity including net income
    const totalEquityWithNetIncome = totalEquity + netIncome

    // Calculate financial ratios
    const workingCapital = totalCurrentAssets - totalCurrentLiabilities
    const currentRatio = totalCurrentLiabilities > 0 ? totalCurrentAssets / totalCurrentLiabilities : 0
    const debtToEquityRatio = totalEquityWithNetIncome > 0 ? totalLiabilities / totalEquityWithNetIncome : 0

    return NextResponse.json({
      asOfDate,
      assets: {
        accounts: assetAccounts,
        byCategory: assetsByCategory,
        totals: {
          currentAssets: totalCurrentAssets,
          nonCurrentAssets: totalNonCurrentAssets,
          other: totalOtherAssets,
          total: totalAssets
        }
      },
      liabilities: {
        accounts: liabilityAccounts,
        byCategory: liabilitiesByCategory,
        totals: {
          currentLiabilities: totalCurrentLiabilities,
          nonCurrentLiabilities: totalNonCurrentLiabilities,
          other: totalOtherLiabilities,
          total: totalLiabilities
        }
      },
      equity: {
        accounts: equityAccounts,
        netIncome: netIncome,
        totals: {
          equity: totalEquity,
          netIncome: netIncome,
          total: totalEquityWithNetIncome
        }
      },
      totals: {
        totalAssets,
        totalLiabilities,
        totalEquity: totalEquityWithNetIncome,
        totalLiabilitiesAndEquity: totalLiabilities + totalEquityWithNetIncome,
        difference: totalAssets - (totalLiabilities + totalEquityWithNetIncome)
      },
      ratios: {
        workingCapital,
        currentRatio,
        debtToEquityRatio
      },
      summary: {
        totalAssetAccounts: assetAccounts.length,
        totalLiabilityAccounts: liabilityAccounts.length,
        totalEquityAccounts: equityAccounts.length,
        isBalanced: Math.abs(totalAssets - (totalLiabilities + totalEquityWithNetIncome)) < 0.01
      }
    })

  } catch (error) {
    console.error('Balance sheet error:', error)
    return NextResponse.json(
      { error: 'Failed to generate balance sheet', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
