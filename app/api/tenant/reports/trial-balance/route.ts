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
    const includeInactive = searchParams.get('includeInactive') === 'true'
    const includeZeroBalance = searchParams.get('includeZeroBalance') === 'true'

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Get all accounts with their balances
    const accounts = await prisma.account.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true })
      },
      orderBy: [
        { code: 'asc' }
      ],
      include: {
        parent: {
          select: {
            id: true,
            code: true,
            name: true
          }
        },
        children: {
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
        // Get all posted journal entry lines for this account up to the date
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
        if (account.type === 'ASSET' || account.type === 'EXPENSE') {
          // Normal debit balance accounts
          balance = totalDebit - totalCredit
        } else {
          // Normal credit balance accounts (LIABILITY, EQUITY, REVENUE)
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
          hasChildren: account.children.length > 0,
          debit: totalDebit,
          credit: totalCredit,
          balance: balance,
          isActive: account.isActive
        }
      })
    )

    // Filter out zero balance accounts if requested
    const filteredAccounts = includeZeroBalance 
      ? accountsWithBalances 
      : accountsWithBalances.filter((acc: any) => Math.abs(acc.balance) > 0.001)

    // Calculate totals
    const totalDebits = filteredAccounts.reduce((sum: number, acc: any) => sum + acc.debit, 0)
    const totalCredits = filteredAccounts.reduce((sum: number, acc: any) => sum + acc.credit, 0)

    // Group accounts by type
    const accountsByType = {
      ASSET: filteredAccounts.filter((acc: any) => acc.type === 'ASSET'),
      LIABILITY: filteredAccounts.filter((acc: any) => acc.type === 'LIABILITY'),
      EQUITY: filteredAccounts.filter((acc: any) => acc.type === 'EQUITY'),
      REVENUE: filteredAccounts.filter((acc: any) => acc.type === 'REVENUE'),
      EXPENSE: filteredAccounts.filter((acc: any) => acc.type === 'EXPENSE')
    }

    return NextResponse.json({
      asOfDate,
      accounts: filteredAccounts,
      accountsByType,
      totals: {
        debit: totalDebits,
        credit: totalCredits,
        difference: totalDebits - totalCredits
      },
      summary: {
        totalAccounts: filteredAccounts.length,
        activeAccounts: filteredAccounts.filter((acc: any) => acc.isActive).length,
        inactiveAccounts: filteredAccounts.filter((acc: any) => !acc.isActive).length
      }
    })

  } catch (error) {
    console.error('Trial balance error:', error)
    return NextResponse.json(
      { error: 'Failed to generate trial balance', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
