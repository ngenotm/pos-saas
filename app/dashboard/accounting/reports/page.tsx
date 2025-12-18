'use client'

import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { FileText, TrendingUp, Scale, BarChart3 } from 'lucide-react'

export default function ReportsPage() {
  const reports = [
    {
      title: 'Trial Balance',
      description: 'View all account balances as of a specific date to verify that debits equal credits',
      icon: Scale,
      href: '/dashboard/accounting/reports/trial-balance',
      color: 'text-blue-600',
      bgColor: 'bg-blue-50 dark:bg-blue-950',
      features: [
        'View account balances by type',
        'Filter by active/inactive accounts',
        'Include/exclude zero balances',
        'Verify debit/credit equality'
      ]
    },
    {
      title: 'Income Statement',
      description: 'Profit and loss report showing revenue, expenses, and net income for a specific period',
      icon: TrendingUp,
      href: '/dashboard/accounting/reports/income-statement',
      color: 'text-green-600',
      bgColor: 'bg-green-50 dark:bg-green-950',
      features: [
        'Revenue by category',
        'Cost of goods sold (COGS)',
        'Operating expenses breakdown',
        'Gross profit and net income'
      ]
    },
    {
      title: 'Balance Sheet',
      description: 'Statement of financial position showing assets, liabilities, and equity as of a specific date',
      icon: FileText,
      href: '/dashboard/accounting/reports/balance-sheet',
      color: 'text-purple-600',
      bgColor: 'bg-purple-50 dark:bg-purple-950',
      features: [
        'Current and non-current assets',
        'Current and long-term liabilities',
        'Equity including net income',
        'Financial ratios (current ratio, debt-to-equity)'
      ]
    }
  ]

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Financial Reports</h1>
        <p className="text-muted-foreground mt-1">
          Generate comprehensive financial reports to analyze your business performance
        </p>
      </div>

      {/* Overview Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <BarChart3 className="mr-2 h-5 w-5" />
            Available Reports
          </CardTitle>
          <CardDescription>
            Select a report below to view your financial data. All reports are generated in real-time
            from your posted journal entries.
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Reports Grid */}
      <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-3">
        {reports.map((report) => {
          const Icon = report.icon
          return (
            <Card key={report.title} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className={`${report.bgColor} w-12 h-12 rounded-lg flex items-center justify-center mb-4`}>
                  <Icon className={`h-6 w-6 ${report.color}`} />
                </div>
                <CardTitle>{report.title}</CardTitle>
                <CardDescription className="min-h-12">
                  {report.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm font-medium mb-2">Key Features:</p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {report.features.map((feature, index) => (
                      <li key={index} className="flex items-start">
                        <span className="mr-2">•</span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link href={report.href}>
                  <Button className="w-full">
                    View Report
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Info Section */}
      <Card>
        <CardHeader>
          <CardTitle>About Financial Reports</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-semibold mb-2">Data Source</h4>
            <p className="text-sm text-muted-foreground">
              All reports are generated from posted journal entries in your accounting system. 
              Draft and voided entries are excluded from calculations.
            </p>
          </div>
          <div>
            <h4 className="font-semibold mb-2">Real-Time Updates</h4>
            <p className="text-sm text-muted-foreground">
              Reports reflect the current state of your accounts. When you post new journal entries,
              the changes are immediately reflected in all reports.
            </p>
          </div>
          <div>
            <h4 className="font-semibold mb-2">Accounting Standards</h4>
            <p className="text-sm text-muted-foreground">
              Reports follow standard accounting principles with double-entry bookkeeping. 
              The Trial Balance verifies that total debits equal total credits, while the Balance Sheet
              confirms that Assets = Liabilities + Equity.
            </p>
          </div>
          <div>
            <h4 className="font-semibold mb-2">Export Options</h4>
            <p className="text-sm text-muted-foreground">
              Use your browser's print function (Ctrl+P / Cmd+P) to save reports as PDF or print them
              for physical records.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Quick Access Links */}
      <Card>
        <CardHeader>
          <CardTitle>Related Pages</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 md:grid-cols-3">
            <Link href="/dashboard/accounting/journal-entries">
              <Button variant="outline" className="w-full justify-start">
                Journal Entries
              </Button>
            </Link>
            <Link href="/dashboard/accounting/accounts">
              <Button variant="outline" className="w-full justify-start">
                Chart of Accounts
              </Button>
            </Link>
            <Link href="/dashboard/accounting/journal-entries/lines">
              <Button variant="outline" className="w-full justify-start">
                Journal Entry Lines
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
