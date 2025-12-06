'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, Save, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';

interface Account {
  id?: string;
  code: string;
  name: string;
  type: string;
  category: string;
  description: string | null;
  parentId: string | null;
  isActive: boolean;
}

interface AccountFormProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  account?: Account | null;
  accounts?: Array<{
    id: string;
    code: string;
    name: string;
    type: string;
    category: string;
  }>;
}

const ACCOUNT_TYPES = [
  { value: 'ASSET', label: 'Asset' },
  { value: 'LIABILITY', label: 'Liability' },
  { value: 'EQUITY', label: 'Equity' },
  { value: 'REVENUE', label: 'Revenue' },
  { value: 'EXPENSE', label: 'Expense' },
];

const ACCOUNT_CATEGORIES: Record<string, Array<{ value: string; label: string }>> = {
  ASSET: [
    { value: 'CURRENT_ASSET', label: 'Current Asset' },
    { value: 'FIXED_ASSET', label: 'Fixed Asset' },
    { value: 'OTHER_ASSET', label: 'Other Asset' },
  ],
  LIABILITY: [
    { value: 'CURRENT_LIABILITY', label: 'Current Liability' },
    { value: 'LONG_TERM_LIABILITY', label: 'Long-term Liability' },
    { value: 'OTHER_LIABILITY', label: 'Other Liability' },
  ],
  EQUITY: [
    { value: 'OWNERS_EQUITY', label: "Owner's Equity" },
    { value: 'RETAINED_EARNINGS', label: 'Retained Earnings' },
    { value: 'OTHER_EQUITY', label: 'Other Equity' },
  ],
  REVENUE: [
    { value: 'OPERATING_REVENUE', label: 'Operating Revenue' },
    { value: 'NON_OPERATING_REVENUE', label: 'Non-operating Revenue' },
    { value: 'OTHER_REVENUE', label: 'Other Revenue' },
  ],
  EXPENSE: [
    { value: 'OPERATING_EXPENSE', label: 'Operating Expense' },
    { value: 'COST_OF_GOODS_SOLD', label: 'Cost of Goods Sold' },
    { value: 'OTHER_EXPENSE', label: 'Other Expense' },
  ],
};

export function AccountForm({ open, onClose, onSuccess, account, accounts = [] }: AccountFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<Account>({
    code: '',
    name: '',
    type: 'ASSET',
    category: 'CURRENT_ASSET',
    description: '',
    parentId: null,
    isActive: true,
  });

  // Initialize form data when account prop changes
  useEffect(() => {
    if (account) {
      setFormData({
        id: account.id,
        code: account.code,
        name: account.name,
        type: account.type,
        category: account.category,
        description: account.description || '',
        parentId: account.parentId,
        isActive: account.isActive,
      });
    } else {
      setFormData({
        code: '',
        name: '',
        type: 'ASSET',
        category: 'CURRENT_ASSET',
        description: '',
        parentId: null,
        isActive: true,
      });
    }
    setError(null);
  }, [account, open]);

  // Update category when type changes
  const handleTypeChange = (type: string) => {
    const categories = ACCOUNT_CATEGORIES[type] || [];
    setFormData({
      ...formData,
      type,
      category: categories[0]?.value || '',
      parentId: null, // Reset parent when type changes
    });
  };

  // Get available parent accounts (same type, not self, not children)
  const getAvailableParents = () => {
    return accounts.filter(
      (acc) =>
        acc.type === formData.type && // Same type
        acc.id !== formData.id // Not self
      // TODO: Add logic to exclude children if needed
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Validate
      if (!formData.code.trim()) {
        throw new Error('Account code is required');
      }
      if (!formData.name.trim()) {
        throw new Error('Account name is required');
      }
      if (!formData.type) {
        throw new Error('Account type is required');
      }
      if (!formData.category) {
        throw new Error('Account category is required');
      }

      const url = formData.id
        ? `/api/tenant/accounts/${formData.id}`
        : '/api/tenant/accounts';
      const method = formData.id ? 'PATCH' : 'POST';

      const payload = {
        code: formData.code.trim(),
        name: formData.name.trim(),
        type: formData.type,
        category: formData.category,
        description: formData.description?.trim() || null,
        parentId: formData.parentId || null,
        isActive: formData.isActive,
      };

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save account');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const categories = ACCOUNT_CATEGORIES[formData.type] || [];

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{account ? 'Edit Account' : 'Create New Account'}</DialogTitle>
          <DialogDescription>
            {account
              ? 'Update the account details below.'
              : 'Fill in the details to create a new account.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-4">
            {/* Account Code */}
            <div className="space-y-2">
              <Label htmlFor="code">
                Account Code <span className="text-red-500">*</span>
              </Label>
              <Input
                id="code"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                placeholder="e.g., 1000"
                required
                disabled={loading}
              />
              <p className="text-xs text-muted-foreground">
                A unique numeric or alphanumeric code for this account
              </p>
            </div>

            {/* Account Name */}
            <div className="space-y-2">
              <Label htmlFor="name">
                Account Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Cash"
                required
                disabled={loading}
              />
            </div>

            {/* Account Type */}
            <div className="space-y-2">
              <Label htmlFor="type">
                Account Type <span className="text-red-500">*</span>
              </Label>
              <Select
                value={formData.type}
                onValueChange={handleTypeChange}
                disabled={loading}
              >
                <SelectTrigger id="type">
                  <SelectValue placeholder="Select account type" />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Account Category */}
            <div className="space-y-2">
              <Label htmlFor="category">
                Account Category <span className="text-red-500">*</span>
              </Label>
              <Select
                value={formData.category}
                onValueChange={(value) => setFormData({ ...formData, category: value })}
                disabled={loading}
              >
                <SelectTrigger id="category">
                  <SelectValue placeholder="Select account category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.value} value={category.value}>
                      {category.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Parent Account */}
            <div className="space-y-2">
              <Label htmlFor="parent">Parent Account (Optional)</Label>
              <Select
                value={formData.parentId || 'none'}
                onValueChange={(value) =>
                  setFormData({ ...formData, parentId: value === 'none' ? null : value })
                }
                disabled={loading}
              >
                <SelectTrigger id="parent">
                  <SelectValue placeholder="No parent (top-level account)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No parent (top-level account)</SelectItem>
                  {getAvailableParents().map((acc) => (
                    <SelectItem key={acc.id} value={acc.id}>
                      {acc.code} - {acc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Select a parent account to create a sub-account
              </p>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Description (Optional)</Label>
              <Textarea
                id="description"
                value={formData.description || ''}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter a description for this account"
                rows={3}
                disabled={loading}
              />
            </div>

            {/* Active Status */}
            <div className="flex items-center justify-between space-x-2 rounded-lg border p-4">
              <div className="flex-1 space-y-1">
                <Label htmlFor="active">Active Status</Label>
                <p className="text-sm text-muted-foreground">
                  Inactive accounts cannot be used in new transactions
                </p>
              </div>
              <Switch
                id="active"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                disabled={loading}
              />
            </div>
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              <Save className="h-4 w-4 mr-2" />
              {loading ? 'Saving...' : account ? 'Update Account' : 'Create Account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
