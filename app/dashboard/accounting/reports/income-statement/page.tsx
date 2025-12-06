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

interface Account {
  id: string
  code: string
  name: string
  type: string
  category: string
  netActivity: number
}

interface IncomeStatementData {
  period: {
    startDate: string
    endDate: string
  }
  revenue: {
    accounts: Account[]
    total: number
  }
  expenses: {
    accounts: Account[]
    totals: {
      costOfGoodsSold: number
      operatingExpenses: number
      nonOperatingExpenses: number
      other: number
      total: number
    }
  }
  profitMetrics: {
    totalRevenue: number
    totalCOGS: number
    grossProfit: number
    grossProfitMargin: number
    totalOperatingExpenses: number
    operatingIncome: number
    operatingMargin: number
    totalExpenses: number
    netIncome: number
    netProfitMargin: number
  }
  summary: {
    totalRevenueAccounts: number
    totalExpenseAccounts: number
    isProfitable: boolean
  }
}

export default function IncomeStatementPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<IncomeStatementData | null>(null)
  
  // Default to current month
  const today = new Date()
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1)
  const [startDate, setStartDate] = useState(firstDay.toISOString().split('T')[0])
  const [endDate, setEndDate] = useState(today.toISOString().split('T')[0])

  const fetchIncomeStatement = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        startDate,
        endDate
      })

      const response = await fetch(`/api/tenant/reports/income-statement?${params}`)
      if (!response.ok) throw new Error('Failed to fetch income statement')

      const result = await response.json()
      setData(result)
    } catch (error) {
      console.error('Error fetching income statement:', error)
      alert('Failed to load income statement')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchIncomeStatement()
  }, [])

  const handleRunReport = () => {
    fetchIncomeStatement()
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 2
    }).format(amount)
  }

  const formatPercentage = (value: number) => {
    return `${value.toFixed(2)}%`
  }

  // Group expenses by category
  const getExpensesByCategory = () => {
    if (!data) return { cogs: [], operating: [], nonOperating: [], other: [] }

    const cogs = data.expenses.accounts.filter(acc => acc.category === 'COST_OF_GOODS_SOLD')
    const operating = data.expenses.accounts.filter(acc => acc.category === 'OPERATING_EXPENSE')
    const nonOperating = data.expenses.accounts.filter(acc => acc.category === 'NON_OPERATING_EXPENSE')
    const other = data.expenses.accounts.filter(acc => 
      !['COST_OF_GOODS_SOLD', 'OPERATING_EXPENSE', 'NON_OPERATING_EXPENSE'].includes(acc.category)
    )

    return { cogs, operating, nonOperating, other }
  }

  const expenseCategories = getExpensesByCategory()

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Income Statement</h1>
        <p className="text-muted-foreground mt-1">
          Profit and loss report for a specific period
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Report Period</CardTitle>
          <CardDescription>Select the date range for the income statement</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="startDate">Start Date</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="endDate">End Date</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div className="flex items-end space-x-2">
              <Button
                variant="outline"
                onClick={() => {
                  const today = new Date()
                  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1)
                  setStartDate(firstDay.toISOString().split('T')[0])
                  setEndDate(today.toISOString().split('T')[0])
                }}
              >
                This Month
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const today = new Date()
                  const firstDay = new Date(today.getFullYear(), 0, 1)
                  setStartDate(firstDay.toISOString().split('T')[0])
                  setEndDate(today.toISOString().split('T')[0])
                }}
              >
                This Year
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
                <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {formatCurrency(data.profitMetrics.totalRevenue)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {data.summary.totalRevenueAccounts} revenue accounts
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Gross Profit</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatCurrency(data.profitMetrics.grossProfit)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Margin: {formatPercentage(data.profitMetrics.grossProfitMargin)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Operating Income</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatCurrency(data.profitMetrics.operatingIncome)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Margin: {formatPercentage(data.profitMetrics.operatingMargin)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Net Income</CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${data.profitMetrics.netIncome >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {formatCurrency(data.profitMetrics.netIncome)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Margin: {formatPercentage(data.profitMetrics.netProfitMargin)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Income Statement */}
          <Card>
            <CardHeader>
              <CardTitle>
                Income Statement
              </CardTitle>
              <CardDescription>
                For the period {new Date(data.period.startDate).toLocaleDateString('id-ID')} to{' '}
                {new Date(data.period.endDate).toLocaleDateString('id-ID')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Revenue Section */}
              <div>
                <h3 className="text-lg font-semibold mb-3 flex items-center">
                  Revenue
                  <Badge variant="secondary" className="ml-2">{data.revenue.accounts.length} accounts</Badge>
                </h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Account</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.revenue.accounts.map((account) => (
                      <TableRow key={account.id}>
                        <TableCell>{account.name}</TableCell>
                        <TableCell className="font-mono text-sm">{account.code}</TableCell>
                        <TableCell className="text-right font-mono">
                          {formatCurrency(account.netActivity)}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-muted/50">
                      <TableCell colSpan={2} className="font-semibold">Total Revenue</TableCell>
                      <TableCell className="text-right font-semibold font-mono">
                        {formatCurrency(data.profitMetrics.totalRevenue)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>

              <Separator />

              {/* Cost of Goods Sold */}
              {expenseCategories.cogs.length > 0 && (
                <>
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Cost of Goods Sold</h3>
                    <Table>
                      <TableBody>
                        {expenseCategories.cogs.map((account) => (
                          <TableRow key={account.id}>
                            <TableCell>{account.name}</TableCell>
                            <TableCell className="font-mono text-sm">{account.code}</TableCell>
                            <TableCell className="text-right font-mono">
                              {formatCurrency(account.netActivity)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-muted/50">
                          <TableCell colSpan={2} className="font-semibold">Total COGS</TableCell>
                          <TableCell className="text-right font-semibold font-mono">
                            {formatCurrency(data.profitMetrics.totalCOGS)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>

                  <div className="bg-green-50 dark:bg-green-950 p-4 rounded-lg">
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-bold">Gross Profit</span>
                      <span className="text-2xl font-bold">
                        {formatCurrency(data.profitMetrics.grossProfit)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Gross Profit Margin: {formatPercentage(data.profitMetrics.grossProfitMargin)}
                    </p>
                  </div>

                  <Separator />
                </>
              )}

              {/* Operating Expenses */}
              {expenseCategories.operating.length > 0 && (
                <>
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Operating Expenses</h3>
                    <Table>
                      <TableBody>
                        {expenseCategories.operating.map((account) => (
                          <TableRow key={account.id}>
                            <TableCell>{account.name}</TableCell>
                            <TableCell className="font-mono text-sm">{account.code}</TableCell>
                            <TableCell className="text-right font-mono">
                              {formatCurrency(account.netActivity)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-muted/50">
                          <TableCell colSpan={2} className="font-semibold">Total Operating Expenses</TableCell>
                          <TableCell className="text-right font-semibold font-mono">
                            {formatCurrency(data.profitMetrics.totalOperatingExpenses)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>

                  <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-bold">Operating Income</span>
                      <span className="text-2xl font-bold">
                        {formatCurrency(data.profitMetrics.operatingIncome)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Operating Margin: {formatPercentage(data.profitMetrics.operatingMargin)}
                    </p>
                  </div>

                  <Separator />
                </>
              )}

              {/* Non-Operating Expenses */}
              {expenseCategories.nonOperating.length > 0 && (
                <>
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Non-Operating Expenses</h3>
                    <Table>
                      <TableBody>
                        {expenseCategories.nonOperating.map((account) => (
                          <TableRow key={account.id}>
                            <TableCell>{account.name}</TableCell>
                            <TableCell className="font-mono text-sm">{account.code}</TableCell>
                            <TableCell className="text-right font-mono">
                              {formatCurrency(account.netActivity)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-muted/50">
                          <TableCell colSpan={2} className="font-semibold">Total Non-Operating Expenses</TableCell>
                          <TableCell className="text-right font-semibold font-mono">
                            {formatCurrency(data.expenses.totals.nonOperatingExpenses)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                  <Separator />
                </>
              )}

              {/* Net Income */}
              <div className={`${data.profitMetrics.netIncome >= 0 ? 'bg-green-50 dark:bg-green-950' : 'bg-red-50 dark:bg-red-950'} p-6 rounded-lg`}>
                <div className="flex justify-between items-center">
                  <span className="text-xl font-bold">Net Income</span>
                  <span className={`text-3xl font-bold ${data.profitMetrics.netIncome >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrency(data.profitMetrics.netIncome)}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  Net Profit Margin: {formatPercentage(data.profitMetrics.netProfitMargin)}
                </p>
                <div className="mt-2">
                  {data.summary.isProfitable ? (
                    <Badge className="bg-green-600">Profitable</Badge>
                  ) : (
                    <Badge variant="destructive">Loss</Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}
