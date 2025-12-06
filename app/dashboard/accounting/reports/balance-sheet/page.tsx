'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Separator } from '@/components/ui/separator'
import { AlertCircle, CheckCircle2 } from 'lucide-react'

interface Account {
  id: string
  code: string
  name: string
  type: string
  category: string
  balance: number
}

interface BalanceSheetData {
  asOfDate: string
  assets: {
    accounts: Account[]
    totals: {
      currentAssets: number
      nonCurrentAssets: number
      other: number
      total: number
    }
  }
  liabilities: {
    accounts: Account[]
    totals: {
      currentLiabilities: number
      nonCurrentLiabilities: number
      other: number
      total: number
    }
  }
  equity: {
    accounts: Account[]
    netIncome: number
    totals: {
      equity: number
      netIncome: number
      total: number
    }
  }
  totals: {
    totalAssets: number
    totalLiabilities: number
    totalEquity: number
    totalLiabilitiesAndEquity: number
    difference: number
  }
  ratios: {
    workingCapital: number
    currentRatio: number
    debtToEquityRatio: number
  }
  summary: {
    totalAssetAccounts: number
    totalLiabilityAccounts: number
    totalEquityAccounts: number
    isBalanced: boolean
  }
}

export default function BalanceSheetPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<BalanceSheetData | null>(null)
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0])

  const fetchBalanceSheet = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        asOfDate
      })

      const response = await fetch(`/api/tenant/reports/balance-sheet?${params}`)
      if (!response.ok) throw new Error('Failed to fetch balance sheet')

      const result = await response.json()
      setData(result)
    } catch (error) {
      console.error('Error fetching balance sheet:', error)
      alert('Failed to load balance sheet')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBalanceSheet()
  }, [])

  const handleRunReport = () => {
    fetchBalanceSheet()
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 2
    }).format(amount)
  }

  const formatRatio = (ratio: number) => {
    return ratio.toFixed(2)
  }

  // Group accounts by category
  const getAssetsByCategory = () => {
    if (!data) return { current: [], nonCurrent: [], other: [] }

    const current = data.assets.accounts.filter(acc => acc.category === 'CURRENT_ASSET')
    const nonCurrent = data.assets.accounts.filter(acc => acc.category === 'NON_CURRENT_ASSET')
    const other = data.assets.accounts.filter(acc => 
      !['CURRENT_ASSET', 'NON_CURRENT_ASSET'].includes(acc.category)
    )

    return { current, nonCurrent, other }
  }

  const getLiabilitiesByCategory = () => {
    if (!data) return { current: [], nonCurrent: [], other: [] }

    const current = data.liabilities.accounts.filter(acc => acc.category === 'CURRENT_LIABILITY')
    const nonCurrent = data.liabilities.accounts.filter(acc => acc.category === 'NON_CURRENT_LIABILITY')
    const other = data.liabilities.accounts.filter(acc => 
      !['CURRENT_LIABILITY', 'NON_CURRENT_LIABILITY'].includes(acc.category)
    )

    return { current, nonCurrent, other }
  }

  const assetCategories = getAssetsByCategory()
  const liabilityCategories = getLiabilitiesByCategory()

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Balance Sheet</h1>
        <p className="text-muted-foreground mt-1">
          Statement of financial position as of a specific date
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Report Date</CardTitle>
          <CardDescription>Select the date for the balance sheet</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="asOfDate">As of Date</Label>
              <Input
                id="asOfDate"
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
              />
            </div>

            <div className="flex items-end space-x-2">
              <Button
                variant="outline"
                onClick={() => {
                  const today = new Date()
                  const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 0)
                  setAsOfDate(lastMonth.toISOString().split('T')[0])
                }}
              >
                Last Month End
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const today = new Date()
                  const lastYear = new Date(today.getFullYear() - 1, 11, 31)
                  setAsOfDate(lastYear.toISOString().split('T')[0])
                }}
              >
                Last Year End
              </Button>
            </div>

            <div className="flex items-end">
              <Button onClick={handleRunReport} className="w-full">
                Run Report
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Assets</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {formatCurrency(data.totals.totalAssets)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {data.summary.totalAssetAccounts} accounts
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Liabilities</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">
                  {formatCurrency(data.totals.totalLiabilities)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {data.summary.totalLiabilityAccounts} accounts
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Equity</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">
                  {formatCurrency(data.totals.totalEquity)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Including net income: {formatCurrency(data.equity.netIncome)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Balance Status</CardTitle>
              </CardHeader>
              <CardContent>
                {data.summary.isBalanced ? (
                  <>
                    <div className="flex items-center text-2xl font-bold text-green-600">
                      <CheckCircle2 className="mr-2 h-6 w-6" />
                      Balanced
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Assets = Liabilities + Equity
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center text-2xl font-bold text-red-600">
                      <AlertCircle className="mr-2 h-6 w-6" />
                      Out of Balance
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Difference: {formatCurrency(data.totals.difference)}
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Financial Ratios */}
          <Card>
            <CardHeader>
              <CardTitle>Financial Ratios</CardTitle>
              <CardDescription>Key financial health indicators</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <p className="text-sm text-muted-foreground">Working Capital</p>
                  <p className="text-2xl font-bold mt-1">
                    {formatCurrency(data.ratios.workingCapital)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Current Assets - Current Liabilities
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Current Ratio</p>
                  <p className="text-2xl font-bold mt-1">
                    {formatRatio(data.ratios.currentRatio)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Current Assets / Current Liabilities
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Debt to Equity Ratio</p>
                  <p className="text-2xl font-bold mt-1">
                    {formatRatio(data.ratios.debtToEquityRatio)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Total Liabilities / Total Equity
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Balance Sheet */}
          <Card>
            <CardHeader>
              <CardTitle>Balance Sheet</CardTitle>
              <CardDescription>
                As of {new Date(data.asOfDate).toLocaleDateString('id-ID')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              {/* Assets Section */}
              <div>
                <h3 className="text-xl font-bold mb-4 flex items-center">
                  ASSETS
                  <Badge variant="secondary" className="ml-2">{data.summary.totalAssetAccounts} accounts</Badge>
                </h3>

                {/* Current Assets */}
                {assetCategories.current.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold mb-2 text-muted-foreground">Current Assets</h4>
                    <Table>
                      <TableBody>
                        {assetCategories.current.map((account) => (
                          <TableRow key={account.id}>
                            <TableCell className="pl-8">{account.name}</TableCell>
                            <TableCell className="font-mono text-sm">{account.code}</TableCell>
                            <TableCell className="text-right font-mono">
                              {formatCurrency(account.balance)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-muted/50">
                          <TableCell colSpan={2} className="font-semibold">Total Current Assets</TableCell>
                          <TableCell className="text-right font-semibold font-mono">
                            {formatCurrency(data.assets.totals.currentAssets)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* Non-Current Assets */}
                {assetCategories.nonCurrent.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold mb-2 text-muted-foreground">Non-Current Assets</h4>
                    <Table>
                      <TableBody>
                        {assetCategories.nonCurrent.map((account) => (
                          <TableRow key={account.id}>
                            <TableCell className="pl-8">{account.name}</TableCell>
                            <TableCell className="font-mono text-sm">{account.code}</TableCell>
                            <TableCell className="text-right font-mono">
                              {formatCurrency(account.balance)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-muted/50">
                          <TableCell colSpan={2} className="font-semibold">Total Non-Current Assets</TableCell>
                          <TableCell className="text-right font-semibold font-mono">
                            {formatCurrency(data.assets.totals.nonCurrentAssets)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* Total Assets */}
                <div className="bg-green-50 dark:bg-green-950 p-4 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold">TOTAL ASSETS</span>
                    <span className="text-2xl font-bold">
                      {formatCurrency(data.totals.totalAssets)}
                    </span>
                  </div>
                </div>
              </div>

              <Separator className="my-8" />

              {/* Liabilities & Equity Section */}
              <div>
                <h3 className="text-xl font-bold mb-4">LIABILITIES & EQUITY</h3>

                {/* Current Liabilities */}
                {liabilityCategories.current.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold mb-2 text-muted-foreground">Current Liabilities</h4>
                    <Table>
                      <TableBody>
                        {liabilityCategories.current.map((account) => (
                          <TableRow key={account.id}>
                            <TableCell className="pl-8">{account.name}</TableCell>
                            <TableCell className="font-mono text-sm">{account.code}</TableCell>
                            <TableCell className="text-right font-mono">
                              {formatCurrency(account.balance)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-muted/50">
                          <TableCell colSpan={2} className="font-semibold">Total Current Liabilities</TableCell>
                          <TableCell className="text-right font-semibold font-mono">
                            {formatCurrency(data.liabilities.totals.currentLiabilities)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* Non-Current Liabilities */}
                {liabilityCategories.nonCurrent.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold mb-2 text-muted-foreground">Non-Current Liabilities</h4>
                    <Table>
                      <TableBody>
                        {liabilityCategories.nonCurrent.map((account) => (
                          <TableRow key={account.id}>
                            <TableCell className="pl-8">{account.name}</TableCell>
                            <TableCell className="font-mono text-sm">{account.code}</TableCell>
                            <TableCell className="text-right font-mono">
                              {formatCurrency(account.balance)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-muted/50">
                          <TableCell colSpan={2} className="font-semibold">Total Non-Current Liabilities</TableCell>
                          <TableCell className="text-right font-semibold font-mono">
                            {formatCurrency(data.liabilities.totals.nonCurrentLiabilities)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* Total Liabilities */}
                <div className="bg-red-50 dark:bg-red-950 p-4 rounded-lg mb-6">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold">TOTAL LIABILITIES</span>
                    <span className="text-2xl font-bold">
                      {formatCurrency(data.totals.totalLiabilities)}
                    </span>
                  </div>
                </div>

                {/* Equity */}
                <div className="mb-6">
                  <h4 className="text-lg font-semibold mb-2 text-muted-foreground">Equity</h4>
                  <Table>
                    <TableBody>
                      {data.equity.accounts.map((account) => (
                        <TableRow key={account.id}>
                          <TableCell className="pl-8">{account.name}</TableCell>
                          <TableCell className="font-mono text-sm">{account.code}</TableCell>
                          <TableCell className="text-right font-mono">
                            {formatCurrency(account.balance)}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow>
                        <TableCell className="pl-8">Net Income (Current Period)</TableCell>
                        <TableCell className="font-mono text-sm">-</TableCell>
                        <TableCell className={`text-right font-mono ${data.equity.netIncome >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatCurrency(data.equity.netIncome)}
                        </TableCell>
                      </TableRow>
                      <TableRow className="bg-muted/50">
                        <TableCell colSpan={2} className="font-semibold">Total Equity</TableCell>
                        <TableCell className="text-right font-semibold font-mono">
                          {formatCurrency(data.totals.totalEquity)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                {/* Total Liabilities & Equity */}
                <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold">TOTAL LIABILITIES & EQUITY</span>
                    <span className="text-2xl font-bold">
                      {formatCurrency(data.totals.totalLiabilitiesAndEquity)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Balance Verification */}
              {!data.summary.isBalanced && (
                <div className="bg-destructive/10 border border-destructive p-4 rounded-lg mt-6">
                  <div className="flex items-start">
                    <AlertCircle className="h-5 w-5 text-destructive mt-0.5 mr-2" />
                    <div>
                      <h4 className="font-semibold text-destructive">Balance Sheet Out of Balance</h4>
                      <p className="text-sm mt-1">
                        Total Assets ({formatCurrency(data.totals.totalAssets)}) does not equal 
                        Total Liabilities + Equity ({formatCurrency(data.totals.totalLiabilitiesAndEquity)}).
                      </p>
                      <p className="text-sm mt-1 font-mono">
                        Difference: {formatCurrency(Math.abs(data.totals.difference))}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}
