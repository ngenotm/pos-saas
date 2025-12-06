'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface Account {
  id: string
  code: string
  name: string
  type: string
  category: string
  debit: number
  credit: number
  balance: number
  isActive: boolean
  parentId: string | null
  hasChildren: boolean
}

interface TrialBalanceData {
  asOfDate: string
  accounts: Account[]
  accountsByType: {
    ASSET: Account[]
    LIABILITY: Account[]
    EQUITY: Account[]
    REVENUE: Account[]
    EXPENSE: Account[]
  }
  totals: {
    debit: number
    credit: number
    difference: number
  }
  summary: {
    totalAccounts: number
    activeAccounts: number
    inactiveAccounts: number
  }
}

export default function TrialBalancePage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<TrialBalanceData | null>(null)
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0])
  const [includeInactive, setIncludeInactive] = useState(false)
  const [includeZeroBalance, setIncludeZeroBalance] = useState(false)
  const [filterType, setFilterType] = useState<string>('all')

  const fetchTrialBalance = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        asOfDate,
        includeInactive: includeInactive.toString(),
        includeZeroBalance: includeZeroBalance.toString()
      })

      const response = await fetch(`/api/tenant/reports/trial-balance?${params}`)
      if (!response.ok) throw new Error('Failed to fetch trial balance')

      const result = await response.json()
      setData(result)
    } catch (error) {
      console.error('Error fetching trial balance:', error)
      alert('Failed to load trial balance')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTrialBalance()
  }, [])

  const handleRunReport = () => {
    fetchTrialBalance()
  }

  const getFilteredAccounts = () => {
    if (!data) return []
    if (filterType === 'all') return data.accounts

    return data.accountsByType[filterType as keyof typeof data.accountsByType] || []
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 2
    }).format(amount)
  }

  const filteredAccounts = getFilteredAccounts()

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Trial Balance</h1>
        <p className="text-muted-foreground mt-1">
          View account balances as of a specific date
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Report Parameters</CardTitle>
          <CardDescription>Configure the trial balance report</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="asOfDate">As of Date</Label>
              <Input
                id="asOfDate"
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="filterType">Account Type</Label>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger id="filterType">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="ASSET">Assets</SelectItem>
                  <SelectItem value="LIABILITY">Liabilities</SelectItem>
                  <SelectItem value="EQUITY">Equity</SelectItem>
                  <SelectItem value="REVENUE">Revenue</SelectItem>
                  <SelectItem value="EXPENSE">Expenses</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end space-x-4">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="includeInactive"
                  checked={includeInactive}
                  onCheckedChange={(checked) => setIncludeInactive(checked as boolean)}
                />
                <Label htmlFor="includeInactive" className="text-sm">
                  Include Inactive
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="includeZeroBalance"
                  checked={includeZeroBalance}
                  onCheckedChange={(checked) => setIncludeZeroBalance(checked as boolean)}
                />
                <Label htmlFor="includeZeroBalance" className="text-sm">
                  Include Zero Balance
                </Label>
              </div>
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
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Accounts</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{data.summary.totalAccounts}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {data.summary.activeAccounts} active, {data.summary.inactiveAccounts} inactive
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Debits</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {formatCurrency(data.totals.debit)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Sum of all debit balances
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Credits</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">
                  {formatCurrency(data.totals.credit)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Sum of all credit balances
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Balance Check */}
          {Math.abs(data.totals.difference) > 0.01 && (
            <Card className="border-destructive">
              <CardHeader>
                <CardTitle className="text-destructive">Out of Balance</CardTitle>
                <CardDescription>
                  The trial balance does not balance. Difference: {formatCurrency(data.totals.difference)}
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          {/* Trial Balance Table */}
          <Card>
            <CardHeader>
              <CardTitle>
                Trial Balance as of {new Date(data.asOfDate).toLocaleDateString('id-ID')}
              </CardTitle>
              <CardDescription>
                Showing {filteredAccounts.length} account{filteredAccounts.length !== 1 ? 's' : ''}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Account Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Debit</TableHead>
                    <TableHead className="text-right">Credit</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAccounts.map((account) => (
                    <TableRow key={account.id}>
                      <TableCell className="font-medium">{account.code}</TableCell>
                      <TableCell>
                        {account.name}
                        {account.hasChildren && (
                          <Badge variant="outline" className="ml-2 text-xs">
                            Parent
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{account.type}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {account.category.replace(/_/g, ' ')}
                      </TableCell>
                      <TableCell className="text-right text-green-600 font-mono">
                        {account.debit > 0 ? formatCurrency(account.debit) : '-'}
                      </TableCell>
                      <TableCell className="text-right text-red-600 font-mono">
                        {account.credit > 0 ? formatCurrency(account.credit) : '-'}
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold">
                        {formatCurrency(Math.abs(account.balance))}
                      </TableCell>
                      <TableCell>
                        {account.isActive ? (
                          <Badge variant="default" className="bg-green-600">Active</Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}
