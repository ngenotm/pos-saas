'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  AlertCircle, 
  ArrowLeft, 
  Edit, 
  Send, 
  Ban, 
  Trash2,
  Calendar,
  User,
  FileText,
  Hash
} from 'lucide-react';

interface JournalEntry {
  id: string;
  entryNumber: string;
  date: string;
  description: string;
  reference: string | null;
  status: 'DRAFT' | 'POSTED' | 'VOID';
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  approvedBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  lines: {
    id: string;
    lineNumber: number;
    account: {
      id: string;
      code: string;
      name: string;
      type: string;
      category: string;
    };
    description: string;
    debit: string;
    credit: string;
  }[];
  createdAt: string;
  updatedAt: string;
  postedAt: string | null;
  voidedAt: string | null;
}

export default function JournalEntryDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchEntry();
  }, [id]);

  const fetchEntry = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/tenant/journal-entries/${id}`);
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Journal entry not found');
        }
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to load journal entry');
      }

      const data = await response.json();
      setEntry(data);
    } catch (err) {
      console.error('Error fetching journal entry:', err);
      setError(err instanceof Error ? err.message : 'Failed to load journal entry');
    } finally {
      setLoading(false);
    }
  };

  const handlePost = async () => {
    if (!entry || !confirm('Are you sure you want to post this journal entry? This action cannot be undone.')) {
      return;
    }

    try {
      setActionLoading(true);
      setError(null);

      const response = await fetch(`/api/tenant/journal-entries/${id}/post`, {
        method: 'POST',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to post journal entry');
      }

      // Refresh the entry
      await fetchEntry();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post journal entry');
    } finally {
      setActionLoading(false);
    }
  };

  const handleVoid = async () => {
    if (!entry || !confirm('Are you sure you want to void this journal entry? This action cannot be undone.')) {
      return;
    }

    try {
      setActionLoading(true);
      setError(null);

      const response = await fetch(`/api/tenant/journal-entries/${id}/void`, {
        method: 'POST',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to void journal entry');
      }

      // Refresh the entry
      await fetchEntry();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to void journal entry');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!entry || !confirm('Are you sure you want to delete this journal entry? This action cannot be undone.')) {
      return;
    }

    try {
      setActionLoading(true);
      setError(null);

      const response = await fetch(`/api/tenant/journal-entries/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete journal entry');
      }

      // Redirect to list
      router.push('/dashboard/accounting/journal-entries');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete journal entry');
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DRAFT':
        return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-300">Draft</Badge>;
      case 'POSTED':
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">Posted</Badge>;
      case 'VOID':
        return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-300">Void</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const calculateTotals = () => {
    if (!entry || !entry.lines || entry.lines.length === 0) {
      return { totalDebit: '0.00', totalCredit: '0.00' };
    }

    const totalDebit = entry.lines.reduce((sum, line) => sum + parseFloat(line.debit), 0);
    const totalCredit = entry.lines.reduce((sum, line) => sum + parseFloat(line.credit), 0);

    return {
      totalDebit: totalDebit.toFixed(2),
      totalCredit: totalCredit.toFixed(2),
    };
  };

  const totals = entry ? calculateTotals() : { totalDebit: '0.00', totalCredit: '0.00' };

  if (loading) {
    return (
      <div className="container mx-auto py-6">
        <Card>
          <CardContent className="py-6">
            <p className="text-center text-muted-foreground">Loading journal entry...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error && !entry) {
    return (
      <div className="container mx-auto py-6">
        <Card>
          <CardHeader>
            <CardTitle>Error</CardTitle>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <Button 
              variant="outline" 
              onClick={() => router.push('/dashboard/accounting/journal-entries')}
              className="mt-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Journal Entries
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6">
      <div className="mb-6">
        <Button 
          variant="outline" 
          onClick={() => router.push('/dashboard/accounting/journal-entries')}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Journal Entries
        </Button>
      </div>

      {!entry ? (
        <Card>
          <CardContent className="py-6">
            <p className="text-center text-muted-foreground">Loading journal entry...</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-3">
                  Journal Entry {entry.entryNumber}
                  {getStatusBadge(entry.status)}
                </CardTitle>
                <CardDescription className="mt-2">
                  Created {new Date(entry.createdAt).toLocaleDateString()} by {entry.createdBy ? `${entry.createdBy.firstName} ${entry.createdBy.lastName}` : 'Unknown'}
                </CardDescription>
              </div>

            <div className="flex gap-2">
              {entry.status === 'DRAFT' && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => router.push(`/dashboard/accounting/journal-entries/${id}/edit`)}
                    disabled={actionLoading}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                  <Button
                    onClick={handlePost}
                    disabled={actionLoading}
                  >
                    <Send className="h-4 w-4 mr-2" />
                    Post
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={actionLoading}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                </>
              )}

              {entry.status === 'POSTED' && (
                <Button
                  variant="destructive"
                  onClick={handleVoid}
                  disabled={actionLoading}
                >
                  <Ban className="h-4 w-4 mr-2" />
                  Void
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Entry Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Date</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(entry.date).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {entry.reference && (
                <div className="flex items-start gap-3">
                  <Hash className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Reference</p>
                    <p className="text-sm text-muted-foreground">{entry.reference}</p>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3">
                <User className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Created By</p>
                  <p className="text-sm text-muted-foreground">
                    {entry.createdBy ? `${entry.createdBy.firstName} ${entry.createdBy.lastName}` : 'Unknown'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {entry.approvedBy && (
                <div className="flex items-start gap-3">
                  <User className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Approved By</p>
                    <p className="text-sm text-muted-foreground">
                      {entry.approvedBy.firstName} {entry.approvedBy.lastName}
                    </p>
                  </div>
                </div>
              )}

              {entry.postedAt && (
                <div className="flex items-start gap-3">
                  <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Posted At</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(entry.postedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              )}

              {entry.voidedAt && (
                <div className="flex items-start gap-3">
                  <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Voided At</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(entry.voidedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3 mb-6">
            <FileText className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium">Description</p>
              <p className="text-sm text-muted-foreground">{entry.description}</p>
            </div>
          </div>

          <Separator className="my-6" />

          {/* Journal Entry Lines */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Journal Entry Lines</h3>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground w-12">#</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Account</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Description</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Debit</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {entry.lines.map((line) => (
                    <tr key={line.id} className="border-b last:border-0">
                      <td className="py-3 px-4 text-sm">{line.lineNumber}</td>
                      <td className="py-3 px-4">
                        <div className="text-sm font-medium">{line.account.code} - {line.account.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {line.account.type} • {line.account.category}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm">{line.description}</td>
                      <td className="py-3 px-4 text-sm text-right font-mono">
                        {parseFloat(line.debit) > 0 ? `$${parseFloat(line.debit).toFixed(2)}` : '-'}
                      </td>
                      <td className="py-3 px-4 text-sm text-right font-mono">
                        {parseFloat(line.credit) > 0 ? `$${parseFloat(line.credit).toFixed(2)}` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 font-bold">
                    <td colSpan={3} className="py-3 px-4 text-sm text-right">Total</td>
                    <td className="py-3 px-4 text-sm text-right font-mono">${totals.totalDebit}</td>
                    <td className="py-3 px-4 text-sm text-right font-mono">${totals.totalCredit}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-4">
              {entry.lines.map((line) => (
                <Card key={line.id}>
                  <CardContent className="pt-6">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <span className="text-sm font-medium text-muted-foreground">Line {line.lineNumber}</span>
                      </div>
                      <div>
                        <p className="text-sm font-medium">{line.account.code} - {line.account.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {line.account.type} • {line.account.category}
                        </p>
                      </div>
                      <p className="text-sm text-muted-foreground">{line.description}</p>
                      <div className="grid grid-cols-2 gap-4 pt-2 border-t">
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Debit</p>
                          <p className="text-sm font-mono font-medium">
                            {parseFloat(line.debit) > 0 ? `$${parseFloat(line.debit).toFixed(2)}` : '-'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Credit</p>
                          <p className="text-sm font-mono font-medium">
                            {parseFloat(line.credit) > 0 ? `$${parseFloat(line.credit).toFixed(2)}` : '-'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}

              {/* Mobile Totals */}
              <Card className="bg-muted">
                <CardContent className="pt-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm font-medium mb-1">Total Debit</p>
                      <p className="text-lg font-mono font-bold">${totals.totalDebit}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium mb-1">Total Credit</p>
                      <p className="text-lg font-mono font-bold">${totals.totalCredit}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
