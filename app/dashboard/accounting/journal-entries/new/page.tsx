'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AccountCombobox } from '@/components/ui/account-combobox';
import { Plus, Trash2, AlertCircle, Save, Send } from 'lucide-react';
import { useSelectedStore } from '@/hooks/use-selected-store';

interface Account {
  id: string;
  code: string;
  name: string;
  type: string;
  category: string;
  isActive: boolean;
  balance: string;
}

interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  role: string;
}

interface JournalEntryLine {
  accountId: string;
  description: string;
  debit: string;
  credit: string;
  lineNumber: number;
}

interface FormErrors {
  [key: string]: string;
}

export default function NewJournalEntryPage() {
  const router = useRouter();
  const selectedStoreId = useSelectedStore();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  // Form state
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [reference, setReference] = useState('');
  const [lines, setLines] = useState<JournalEntryLine[]>([
    { accountId: '', description: '', debit: '', credit: '', lineNumber: 1 },
    { accountId: '', description: '', debit: '', credit: '', lineNumber: 2 },
  ]);

  // Load accounts and current employee
  useEffect(() => {
    if (!selectedStoreId) return;

    const fetchData = async () => {
      try {
        setLoadingAccounts(true);
        
        // Fetch accounts
        const accountsResponse = await fetch('/api/tenant/accounts?isActive=true');
        if (!accountsResponse.ok) {
          throw new Error('Failed to load accounts');
        }
        const accountsData = await accountsResponse.json();
        setAccounts(accountsData.accounts || []);

        // Fetch current employee info (from session)
        const employeeResponse = await fetch('/api/tenant/employees/me');
        if (employeeResponse.ok) {
          const employeeData = await employeeResponse.json();
          setCurrentEmployee(employeeData.employee);
        } else {
          console.error('Failed to fetch employee:', await employeeResponse.text());
          // Set a fallback if employee fetch fails
          setCurrentEmployee({
            id: 'unknown',
            firstName: 'Current',
            lastName: 'User',
            email: null,
            role: 'User',
          });
        }
      } catch (err) {
        console.error('Error fetching data:', err);
        setError(err instanceof Error ? err.message : 'Failed to load data');
        // Set fallback employee data
        setCurrentEmployee({
          id: 'unknown',
          firstName: 'Current',
          lastName: 'User',
          email: null,
          role: 'User',
        });
      } finally {
        setLoadingAccounts(false);
      }
    };

    fetchData();
  }, [selectedStoreId]);

  // Calculate totals
  const calculateTotals = () => {
    let totalDebit = 0;
    let totalCredit = 0;

    lines.forEach((line) => {
      const debit = parseFloat(line.debit) || 0;
      const credit = parseFloat(line.credit) || 0;
      totalDebit += debit;
      totalCredit += credit;
    });

    return {
      totalDebit: totalDebit.toFixed(2),
      totalCredit: totalCredit.toFixed(2),
      isBalanced: Math.abs(totalDebit - totalCredit) < 0.01,
    };
  };

  const totals = calculateTotals();

  // Add new line
  const addLine = () => {
    const newLineNumber = lines.length + 1;
    setLines([
      ...lines,
      { accountId: '', description: '', debit: '', credit: '', lineNumber: newLineNumber },
    ]);
  };

  // Remove line
  const removeLine = (index: number) => {
    if (lines.length <= 2) {
      setError('A journal entry must have at least 2 lines');
      return;
    }
    const newLines = lines.filter((_, i) => i !== index);
    // Renumber lines
    newLines.forEach((line, i) => {
      line.lineNumber = i + 1;
    });
    setLines(newLines);
  };

  // Update line
  const updateLine = (index: number, field: keyof JournalEntryLine, value: string) => {
    const newLines = [...lines];
    newLines[index] = { ...newLines[index], [field]: value };

    // If updating debit, clear credit (and vice versa)
    if (field === 'debit' && value) {
      newLines[index].credit = '';
    } else if (field === 'credit' && value) {
      newLines[index].debit = '';
    }

    setLines(newLines);
  };

  // Validate form
  const validateForm = (): boolean => {
    const errors: FormErrors = {};

    if (!date) {
      errors.date = 'Date is required';
    }

    if (!description.trim()) {
      errors.description = 'Description is required';
    }

    lines.forEach((line, index) => {
      if (!line.accountId) {
        errors[`line${index}Account`] = 'Account is required';
      }

      const debit = parseFloat(line.debit) || 0;
      const credit = parseFloat(line.credit) || 0;

      if (debit === 0 && credit === 0) {
        errors[`line${index}Amount`] = 'Either debit or credit must be greater than 0';
      }

      if (debit > 0 && credit > 0) {
        errors[`line${index}Amount`] = 'Cannot have both debit and credit on the same line';
      }

      if (debit < 0 || credit < 0) {
        errors[`line${index}Amount`] = 'Amounts cannot be negative';
      }
    });

    if (!totals.isBalanced) {
      errors.totals = 'Total debits must equal total credits';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit form
  const handleSubmit = async (postImmediately: boolean = false) => {
    setError(null);
    setFormErrors({});

    if (!validateForm()) {
      setError('Please fix the errors below');
      return;
    }

    setLoading(true);

    try {
      if (!selectedStoreId) {
        throw new Error('No store selected');
      }

      // Create journal entry
      const payload = {
        storeId: selectedStoreId,
        date: new Date(date).toISOString(),
        description,
        reference: reference || undefined,
        lines: lines.map((line) => ({
          accountId: line.accountId,
          description: line.description || description,
          debit: parseFloat(line.debit) || 0,
          credit: parseFloat(line.credit) || 0,
          lineNumber: line.lineNumber,
        })),
      };

      console.log('Creating journal entry with payload:', payload);

      const response = await fetch('/api/tenant/journal-entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error('API Error:', errorData);
        throw new Error(errorData.error || errorData.details || 'Failed to create journal entry');
      }

      const data = await response.json();
      console.log('Journal entry created successfully:', data);

      // If user wants to post immediately
      if (postImmediately) {
        const entryId = data.entry?.id || data.id;
        if (!entryId) {
          throw new Error('No journal entry ID returned from server');
        }

        const postResponse = await fetch(`/api/tenant/journal-entries/${entryId}/post`, {
          method: 'POST',
        });

        if (!postResponse.ok) {
          const errorData = await postResponse.json();
          throw new Error(errorData.error || 'Failed to post journal entry');
        }
      }

      // Redirect to journal entries list
      router.push('/dashboard/accounting/journal-entries');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  // Get account display name
  const getAccountName = (accountId: string) => {
    const account = accounts.find((a) => a.id === accountId);
    return account ? `${account.code} - ${account.name}` : '';
  };

  if (loadingAccounts) {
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

  if (!selectedStoreId) {
    return (
      <div className="container mx-auto py-6">
        <Card>
          <CardContent className="py-6">
            <p className="text-center text-muted-foreground">
              Please select a store to create a journal entry
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6">
      <Card>
        <CardHeader>
          <CardTitle>New Journal Entry</CardTitle>
          <CardDescription>
            Create a new journal entry. Ensure total debits equal total credits.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Header Information */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="space-y-2">
              <Label htmlFor="employee">
                Created By
              </Label>
              <Input
                id="employee"
                type="text"
                value={currentEmployee ? `${currentEmployee.firstName} ${currentEmployee.lastName}` : 'Loading...'}
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">
                Automatically set to current user
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="date">
                Date <span className="text-red-500">*</span>
              </Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={formErrors.date ? 'border-red-500' : ''}
              />
              {formErrors.date && (
                <p className="text-sm text-red-500">{formErrors.date}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="reference">Reference</Label>
              <Input
                id="reference"
                type="text"
                placeholder="Optional reference number"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2 mb-6">
            <Label htmlFor="description">
              Description <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="description"
              placeholder="Enter journal entry description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={formErrors.description ? 'border-red-500' : ''}
              rows={3}
            />
            {formErrors.description && (
              <p className="text-sm text-red-500">{formErrors.description}</p>
            )}
          </div>

          {/* Journal Entry Lines */}
          <div className="space-y-4 mb-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Journal Entry Lines</h3>
              <Button onClick={addLine} variant="outline" size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Add Line
              </Button>
            </div>

            {/* Lines Table Header */}
            <div className="hidden md:grid md:grid-cols-12 gap-2 text-sm font-medium text-muted-foreground pb-2 border-b">
              <div className="col-span-1">#</div>
              <div className="col-span-4">Account</div>
              <div className="col-span-2">Description</div>
              <div className="col-span-2">Debit</div>
              <div className="col-span-2">Credit</div>
              <div className="col-span-1"></div>
            </div>

            {/* Lines */}
            {lines.map((line, index) => (
              <div key={index} className="space-y-4 md:space-y-0">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-start">
                  {/* Line Number */}
                  <div className="hidden md:flex items-center col-span-1">
                    <span className="text-sm font-medium">{line.lineNumber}</span>
                  </div>

                  {/* Mobile Line Number */}
                  <div className="md:hidden flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Line {line.lineNumber}</span>
                    {lines.length > 2 && (
                      <Button
                        onClick={() => removeLine(index)}
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {/* Account */}
                  <div className="col-span-1 md:col-span-4 space-y-2">
                    <Label className="md:hidden">Account *</Label>
                    <AccountCombobox
                      accounts={accounts}
                      value={line.accountId}
                      onChange={(value) => updateLine(index, 'accountId', value)}
                      placeholder="Select account"
                      error={!!formErrors[`line${index}Account`]}
                    />
                    {formErrors[`line${index}Account`] && (
                      <p className="text-sm text-red-500">{formErrors[`line${index}Account`]}</p>
                    )}
                  </div>

                  {/* Description */}
                  <div className="col-span-1 md:col-span-2 space-y-2">
                    <Label className="md:hidden">Line Description</Label>
                    <Input
                      placeholder="Optional"
                      value={line.description}
                      onChange={(e) => updateLine(index, 'description', e.target.value)}
                    />
                  </div>

                  {/* Debit */}
                  <div className="col-span-1 md:col-span-2 space-y-2">
                    <Label className="md:hidden">Debit</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={line.debit}
                      onChange={(e) => updateLine(index, 'debit', e.target.value)}
                      className={formErrors[`line${index}Amount`] ? 'border-red-500' : ''}
                    />
                  </div>

                  {/* Credit */}
                  <div className="col-span-1 md:col-span-2 space-y-2">
                    <Label className="md:hidden">Credit</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={line.credit}
                      onChange={(e) => updateLine(index, 'credit', e.target.value)}
                      className={formErrors[`line${index}Amount`] ? 'border-red-500' : ''}
                    />
                    {formErrors[`line${index}Amount`] && (
                      <p className="text-sm text-red-500">{formErrors[`line${index}Amount`]}</p>
                    )}
                  </div>

                  {/* Remove Button (Desktop) */}
                  <div className="hidden md:flex items-center col-span-1">
                    {lines.length > 2 && (
                      <Button
                        onClick={() => removeLine(index)}
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="border-t pt-4 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
              <div className="md:col-span-7"></div>
              <div className="md:col-span-2">
                <div className="text-sm font-medium mb-1">Total Debit</div>
                <div className="text-lg font-bold">${totals.totalDebit}</div>
              </div>
              <div className="md:col-span-2">
                <div className="text-sm font-medium mb-1">Total Credit</div>
                <div className="text-lg font-bold">${totals.totalCredit}</div>
              </div>
              <div className="md:col-span-1"></div>
            </div>

            {!totals.isBalanced && (
              <Alert variant="destructive" className="mt-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {formErrors.totals || 'Total debits must equal total credits'}
                </AlertDescription>
              </Alert>
            )}

            {totals.isBalanced && parseFloat(totals.totalDebit) > 0 && (
              <Alert className="mt-4 border-green-500 text-green-700">
                <AlertDescription>✓ Journal entry is balanced</AlertDescription>
              </Alert>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 justify-end">
            <Button
              variant="outline"
              onClick={() => router.push('/dashboard/accounting/journal-entries')}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              onClick={() => handleSubmit(false)}
              disabled={loading || !totals.isBalanced}
            >
              <Save className="h-4 w-4 mr-2" />
              Save as Draft
            </Button>
            <Button
              onClick={() => handleSubmit(true)}
              disabled={loading || !totals.isBalanced}
            >
              <Send className="h-4 w-4 mr-2" />
              Save and Post
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
