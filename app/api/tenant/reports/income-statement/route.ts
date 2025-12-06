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
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate') || new Date().toISOString().split('T')[0]

    if (!startDate) {
      return NextResponse.json({ error: 'Start date is required' }, { status: 400 })
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Get all revenue and expense accounts
    const accounts = await prisma.account.findMany({
      where: {
        OR: [
          { type: 'REVENUE' },
          { type: 'EXPENSE' }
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

    // Calculate activity for each account in the period
    const accountsWithActivity = await Promise.all(
      accounts.map(async (account: any) => {
        const lines = await prisma.journalEntryLine.findMany({
          where: {
            accountId: account.id,
            journalEntry: {
              status: 'POSTED',
              date: {
                gte: new Date(startDate),
                lte: new Date(endDate)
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

        // Calculate net activity
        let netActivity = 0
        if (account.type === 'REVENUE') {
          // Revenue: credits increase, debits decrease
          netActivity = totalCredit - totalDebit
        } else {
          // Expense: debits increase, credits decrease
          netActivity = totalDebit - totalCredit
        }

        return {
          id: account.id,
          code: account.code,
          name: account.name,
          type: account.type,
          category: account.category,
          parentId: account.parentId,
          parent: account.parent,
          debit: totalDebit,
          credit: totalCredit,
          netActivity: netActivity
        }
      })
    )

    // Filter out accounts with no activity
    const activeAccounts = accountsWithActivity.filter((acc: any) => Math.abs(acc.netActivity) > 0.001)

    // Separate revenue and expenses
    const revenueAccounts = activeAccounts.filter((acc: any) => acc.type === 'REVENUE')
    const expenseAccounts = activeAccounts.filter((acc: any) => acc.type === 'EXPENSE')

    // Group by category
    const revenueByCategory = {
      OPERATING_REVENUE: revenueAccounts.filter((acc: any) => acc.category === 'OPERATING_REVENUE'),
      NON_OPERATING_REVENUE: revenueAccounts.filter((acc: any) => acc.category === 'NON_OPERATING_REVENUE'),
      OTHER: revenueAccounts.filter((acc: any) => !['OPERATING_REVENUE', 'NON_OPERATING_REVENUE'].includes(acc.category))
    }

    const expenseByCategory = {
      COST_OF_GOODS_SOLD: expenseAccounts.filter((acc: any) => acc.category === 'COST_OF_GOODS_SOLD'),
      OPERATING_EXPENSE: expenseAccounts.filter((acc: any) => acc.category === 'OPERATING_EXPENSE'),
      NON_OPERATING_EXPENSE: expenseAccounts.filter((acc: any) => acc.category === 'NON_OPERATING_EXPENSE'),
      OTHER: expenseAccounts.filter((acc: any) => !['COST_OF_GOODS_SOLD', 'OPERATING_EXPENSE', 'NON_OPERATING_EXPENSE'].includes(acc.category))
    }

    // Calculate totals
    const totalRevenue = revenueAccounts.reduce((sum: number, acc: any) => sum + acc.netActivity, 0)
    const totalCOGS = expenseByCategory.COST_OF_GOODS_SOLD.reduce((sum: number, acc: any) => sum + acc.netActivity, 0)
    const totalOperatingExpenses = expenseByCategory.OPERATING_EXPENSE.reduce((sum: number, acc: any) => sum + acc.netActivity, 0)
    const totalNonOperatingExpenses = expenseByCategory.NON_OPERATING_EXPENSE.reduce((sum: number, acc: any) => sum + acc.netActivity, 0)
    const totalOtherExpenses = expenseByCategory.OTHER.reduce((sum: number, acc: any) => sum + acc.netActivity, 0)
    const totalExpenses = expenseAccounts.reduce((sum: number, acc: any) => sum + acc.netActivity, 0)

    // Calculate profit metrics
    const grossProfit = totalRevenue - totalCOGS
    const operatingIncome = grossProfit - totalOperatingExpenses
    const netIncome = totalRevenue - totalExpenses

    return NextResponse.json({
      period: {
        startDate,
        endDate
      },
      revenue: {
        accounts: revenueAccounts,
        byCategory: revenueByCategory,
        total: totalRevenue
      },
      expenses: {
        accounts: expenseAccounts,
        byCategory: expenseByCategory,
        totals: {
          costOfGoodsSold: totalCOGS,
          operatingExpenses: totalOperatingExpenses,
          nonOperatingExpenses: totalNonOperatingExpenses,
          other: totalOtherExpenses,
          total: totalExpenses
        }
      },
      profitMetrics: {
        totalRevenue,
        totalCOGS,
        grossProfit,
        grossProfitMargin: totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0,
        totalOperatingExpenses,
        operatingIncome,
        operatingMargin: totalRevenue > 0 ? (operatingIncome / totalRevenue) * 100 : 0,
        totalExpenses,
        netIncome,
        netProfitMargin: totalRevenue > 0 ? (netIncome / totalRevenue) * 100 : 0
      },
      summary: {
        totalRevenueAccounts: revenueAccounts.length,
        totalExpenseAccounts: expenseAccounts.length,
        isProfitable: netIncome > 0
      }
    })

  } catch (error) {
    console.error('Income statement error:', error)
    return NextResponse.json(
      { error: 'Failed to generate income statement', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
