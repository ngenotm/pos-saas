'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Search, AlertCircle, Plus, Download, Filter, ChevronRight, ChevronDown, Edit } from 'lucide-react';
import { AccountForm } from '@/components/tenant/accounting/account-form';

interface Account {
  id: string;
  code: string;
  name: string;
  type: string;
  category: string;
  description: string | null;
  isActive: boolean;
  balance: string;
  parentId: string | null;
  parent: {
    code: string;
    name: string;
  } | null;
  children: Account[];
}

interface AccountWithChildren extends Account {
  children: AccountWithChildren[];
  isExpanded?: boolean;
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedAccounts, setExpandedAccounts] = useState<Set<string>>(new Set());

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [activeFilter, setActiveFilter] = useState<string>('all');

  // Load accounts
  useEffect(() => {
    fetchAccounts();
  }, [typeFilter, categoryFilter, activeFilter]);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (typeFilter !== 'all') params.append('type', typeFilter);
      if (categoryFilter !== 'all') params.append('category', categoryFilter);
      if (activeFilter !== 'all') params.append('isActive', activeFilter);

      const response = await fetch(`/api/tenant/accounts?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Failed to fetch accounts');
      }

      const data = await response.json();
      setAccounts(data.accounts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  // Handle form actions
  const handleNewAccount = () => {
    setSelectedAccount(null);
    setFormOpen(true);
  };

  const handleEditAccount = (account: Account) => {
    setSelectedAccount(account);
    setFormOpen(true);
  };

  const handleFormClose = () => {
    setFormOpen(false);
    setSelectedAccount(null);
  };

  const handleFormSuccess = () => {
    fetchAccounts(); // Refresh the accounts list
  };

  // Build account hierarchy
  const buildAccountHierarchy = (accounts: Account[]): AccountWithChildren[] => {
    const accountMap = new Map<string, AccountWithChildren>();
    const rootAccounts: AccountWithChildren[] = [];

    // First pass: create map of all accounts
    accounts.forEach((account) => {
      accountMap.set(account.id, { ...account, children: [], isExpanded: expandedAccounts.has(account.id) });
    });

    // Second pass: build hierarchy
    accounts.forEach((account) => {
      const accountWithChildren = accountMap.get(account.id)!;
      if (account.parentId && accountMap.has(account.parentId)) {
        const parent = accountMap.get(account.parentId)!;
        parent.children.push(accountWithChildren);
      } else {
        rootAccounts.push(accountWithChildren);
      }
    });

    // Third pass: calculate parent balances (sum of children)
    const calculateAccountBalance = (account: AccountWithChildren): number => {
      if (!account.children || account.children.length === 0) {
        // Leaf account - use its own balance
        return parseFloat(account.balance) || 0;
      }

      // Parent account - sum of all children
      const childrenTotal = account.children.reduce((sum, child) => {
        return sum + calculateAccountBalance(child);
      }, 0);

      // Update the parent's balance
      account.balance = childrenTotal.toFixed(2);
      return childrenTotal;
    };

    // Calculate balances for all root accounts (which will recursively calculate children)
    rootAccounts.forEach(account => calculateAccountBalance(account));

    return rootAccounts;
  };

  // Filter accounts
  const filterAccounts = (accounts: Account[]): Account[] => {
    if (!searchQuery) return accounts;

    const query = searchQuery.toLowerCase();
    return accounts.filter(
      (account) =>
        account.code.toLowerCase().includes(query) ||
        account.name.toLowerCase().includes(query) ||
        account.description?.toLowerCase().includes(query)
    );
  };

  const filteredAccounts = filterAccounts(accounts);
  const hierarchicalAccounts = buildAccountHierarchy(filteredAccounts);

  // Toggle account expansion
  const toggleExpand = (accountId: string) => {
    setExpandedAccounts((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(accountId)) {
        newSet.delete(accountId);
      } else {
        newSet.add(accountId);
      }
      return newSet;
    });
  };

  // Render account row with hierarchy
  const renderAccountRow = (account: AccountWithChildren, level: number = 0): React.ReactNode => {
    const hasChildren = account.children && account.children.length > 0;
    const isExpanded = expandedAccounts.has(account.id);
    const balance = parseFloat(account.balance);
    const isDebitBalance = balance >= 0;

    return (
      <>
        <TableRow key={account.id} className={level > 0 ? 'bg-muted/30' : ''}>
          <TableCell>
            <div className="flex items-center" style={{ paddingLeft: `${level * 24}px` }}>
              {hasChildren ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 mr-2"
                  onClick={() => toggleExpand(account.id)}
                >
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </Button>
              ) : (
                <span className="w-6 mr-2" />
              )}
              <span className="font-mono font-medium">{account.code}</span>
            </div>
          </TableCell>
          <TableCell>
            <div className="flex flex-col">
              <span className="font-medium">{account.name}</span>
              {account.description && (
                <span className="text-xs text-muted-foreground">{account.description}</span>
              )}
            </div>
          </TableCell>
          <TableCell>
            <Badge variant="outline">{account.type}</Badge>
          </TableCell>
          <TableCell>
            <span className="text-sm">{account.category.replace(/_/g, ' ')}</span>
          </TableCell>
          <TableCell className="text-right font-mono">
            <span className={balance !== 0 ? (isDebitBalance ? 'text-green-600' : 'text-red-600') : ''}>
              ${Math.abs(balance).toFixed(2)}
            </span>
          </TableCell>
          <TableCell>
            <Badge variant={account.isActive ? 'default' : 'secondary'}>
              {account.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </TableCell>
          <TableCell>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleEditAccount(account)}
              className="h-8 w-8 p-0"
            >
              <Edit className="h-4 w-4" />
            </Button>
          </TableCell>
        </TableRow>
        {hasChildren && isExpanded && account.children.map((child) => renderAccountRow(child, level + 1))}
      </>
    );
  };

  // Calculate totals by type
  const calculateTotals = () => {
    const totals = {
      ASSET: 0,
      LIABILITY: 0,
      EQUITY: 0,
      REVENUE: 0,
      EXPENSE: 0,
    };

    accounts.forEach((account) => {
      const balance = parseFloat(account.balance);
      totals[account.type as keyof typeof totals] += balance;
    });

    return totals;
  };

  const totals = calculateTotals();

  if (loading) {
    return (
      <div className="container mx-auto py-6">
        <Card>
          <CardContent className="py-6">
            <p className="text-center text-muted-foreground">Loading accounts...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Chart of Accounts</h1>
          <p className="text-muted-foreground">Manage your accounting accounts and view balances</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            New Account
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Account Totals Summary */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Assets</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">${totals.ASSET.toFixed(2)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Liabilities</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">${totals.LIABILITY.toFixed(2)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Equity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totals.EQUITY.toFixed(2)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">${totals.REVENUE.toFixed(2)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">${totals.EXPENSE.toFixed(2)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="search">Search</Label>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Search by code or name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="type">Account Type</Label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger id="type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="ASSET">Asset</SelectItem>
                  <SelectItem value="LIABILITY">Liability</SelectItem>
                  <SelectItem value="EQUITY">Equity</SelectItem>
                  <SelectItem value="REVENUE">Revenue</SelectItem>
                  <SelectItem value="EXPENSE">Expense</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger id="category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="CURRENT_ASSET">Current Asset</SelectItem>
                  <SelectItem value="NON_CURRENT_ASSET">Non-Current Asset</SelectItem>
                  <SelectItem value="CURRENT_LIABILITY">Current Liability</SelectItem>
                  <SelectItem value="NON_CURRENT_LIABILITY">Non-Current Liability</SelectItem>
                  <SelectItem value="EQUITY">Equity</SelectItem>
                  <SelectItem value="OPERATING_REVENUE">Operating Revenue</SelectItem>
                  <SelectItem value="NON_OPERATING_REVENUE">Non-Operating Revenue</SelectItem>
                  <SelectItem value="COST_OF_GOODS_SOLD">Cost of Goods Sold</SelectItem>
                  <SelectItem value="OPERATING_EXPENSE">Operating Expense</SelectItem>
                  <SelectItem value="NON_OPERATING_EXPENSE">Non-Operating Expense</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select value={activeFilter} onValueChange={setActiveFilter}>
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="true">Active</SelectItem>
                  <SelectItem value="false">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Accounts Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Accounts ({filteredAccounts.length})</CardTitle>
              <CardDescription>
                Hierarchical view of all accounts. Click the arrow to expand parent accounts.
              </CardDescription>
            </div>
            <Button onClick={handleNewAccount}>
              <Plus className="h-4 w-4 mr-2" />
              New Account
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {filteredAccounts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No accounts found matching your filters.</p>
            </div>
          ) : (
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[180px]">Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="w-[120px]">Type</TableHead>
                    <TableHead className="w-[200px]">Category</TableHead>
                    <TableHead className="w-[150px] text-right">Balance</TableHead>
                    <TableHead className="w-[100px]">Status</TableHead>
                    <TableHead className="w-20">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {hierarchicalAccounts.map((account) => renderAccountRow(account))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Account Form Dialog */}
      <AccountForm
        open={formOpen}
        onClose={handleFormClose}
        onSuccess={handleFormSuccess}
        account={selectedAccount}
        accounts={accounts}
      />

      {/* Legend */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-600" />
              <span>Debit Balance / Positive</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-600" />
              <span>Credit Balance / Negative</span>
            </div>
            <div className="flex items-center gap-2">
              <ChevronRight className="h-4 w-4" />
              <span>Collapsed (has children)</span>
            </div>
            <div className="flex items-center gap-2">
              <ChevronDown className="h-4 w-4" />
              <span>Expanded (showing children)</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
