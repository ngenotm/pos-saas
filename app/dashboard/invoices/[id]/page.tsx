"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import {
  IconArrowLeft,
  IconEdit,
  IconTrash,
  IconSend,
  IconBan,
  IconDownload,
  IconPrinter,
  IconCash,
} from "@tabler/icons-react"
import { ModuleGuard } from "@/components/auth/ModuleGuard"
import { PermissionGuard } from "@/components/auth/PermissionGuard"
import { PaymentDialog } from "@/components/tenant/invoices/payment-dialog"
import { format } from "date-fns"

interface Invoice {
  id: string
  invoiceNumber: string
  invoiceDate: string
  dueDate?: string
  billTo?: string
  billToEmail?: string
  billToPhone?: string
  billToAddress?: string
  billToCity?: string
  billToState?: string
  billToPostalCode?: string
  billToCountry?: string
  shipTo?: string
  shipToAddress?: string
  shipToCity?: string
  shipToState?: string
  shipToPostalCode?: string
  shipToCountry?: string
  subtotal: number
  taxAmount: number
  discountAmount: number
  total: number
  amountPaid: number
  amountDue: number
  status: string
  paymentStatus: string
  notes?: string
  terms?: string
  sentAt?: string
  paidAt?: string
  voidedAt?: string
  voidReason?: string
  customer?: {
    id: string
    firstName: string
    lastName: string
    email?: string
    phone?: string
  }
  order?: {
    id: string
    orderNumber: string
  }
  items: Array<{
    id: string
    lineNumber: number
    productName: string
    description?: string
    quantity: number
    unitPrice: number
    taxRate: number
    taxAmount: number
    discountAmount: number
    total: number
    product?: {
      name: string
      sku?: string
    }
    variantCombination?: {
      attributeValues: string
    }
  }>
  payments: Array<{
    id: string
    amount: number
    paymentDate: string
    paymentMethod?: string
    transactionId?: string
    referenceNumber?: string
    notes?: string
  }>
}

export default function InvoiceDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const response = await fetch("/api/tenant/current")
        if (response.ok) {
          const tenant = await response.json()
          console.log("Tenant loaded:", tenant)
          setTenantId(tenant.id)
        } else {
          console.error("Failed to fetch tenant:", response.status)
          setError("Failed to load tenant information")
          setLoading(false)
        }
      } catch (error) {
        console.error("Error loading tenant:", error)
        setError("Error loading tenant information")
        setLoading(false)
      }
    }
    fetchTenant()
  }, [])

  useEffect(() => {
    const fetchInvoice = async () => {
      if (!tenantId || !params.id) {
        console.log("Missing tenantId or params.id:", { tenantId, paramId: params.id })
        return
      }

      console.log("Fetching invoice:", params.id, "for tenant:", tenantId)
      setLoading(true)
      setError(null)
      
      try {
        const url = `/api/tenant/invoices/${params.id}?tenantId=${tenantId}`
        console.log("Fetching from URL:", url)
        
        const response = await fetch(url)
        console.log("Response status:", response.status)
        
        if (response.ok) {
          const data = await response.json()
          console.log("Invoice data received:", data)
          // API returns invoice directly, not wrapped in {invoice: ...}
          setInvoice(data)
        } else {
          const errorData = await response.json().catch(() => ({ error: "Unknown error" }))
          console.error("Failed to load invoice:", response.status, errorData)
          setError(`Failed to load invoice: ${errorData.error || response.statusText}`)
          toast.error("Failed to load invoice")
        }
      } catch (error) {
        console.error("Error loading invoice:", error)
        setError("Error loading invoice")
        toast.error("Error loading invoice")
      } finally {
        setLoading(false)
      }
    }

    if (tenantId && params.id) {
      fetchInvoice()
    }
  }, [tenantId, params.id])

  const refetchInvoice = async () => {
    if (!tenantId) return

    setLoading(true)
    try {
      const response = await fetch(
        `/api/tenant/invoices/${params.id}?tenantId=${tenantId}`
      )
      if (response.ok) {
        const data = await response.json()
        // API returns invoice directly, not wrapped in {invoice: ...}
        setInvoice(data)
      } else {
        toast.error("Failed to load invoice")
      }
    } catch (error) {
      console.error("Error loading invoice:", error)
      toast.error("Error loading invoice")
    } finally {
      setLoading(false)
    }
  }

  const handleSend = async () => {
    if (!tenantId || !invoice) return

    try {
      const response = await fetch(
        `/api/tenant/invoices/${invoice.id}/send`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ tenantId }),
        }
      )

      if (response.ok) {
        toast.success("Invoice sent successfully")
        refetchInvoice()
      } else {
        const error = await response.json()
        toast.error("Failed to send invoice", {
          description: error.error,
        })
      }
    } catch (error) {
      console.error("Error sending invoice:", error)
      toast.error("Error sending invoice")
    }
  }

  const handleVoid = async () => {
    if (!tenantId || !invoice) return

    const reason = prompt("Enter reason for voiding this invoice:")
    if (!reason) return

    try {
      const response = await fetch(
        `/api/tenant/invoices/${invoice.id}/void`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ tenantId, reason }),
        }
      )

      if (response.ok) {
        toast.success("Invoice voided successfully")
        refetchInvoice()
      } else {
        const error = await response.json()
        toast.error("Failed to void invoice", {
          description: error.error,
        })
      }
    } catch (error) {
      console.error("Error voiding invoice:", error)
      toast.error("Error voiding invoice")
    }
  }

  const handleDelete = async () => {
    if (!tenantId || !invoice) return

    if (!confirm("Are you sure you want to delete this invoice?")) return

    try {
      const response = await fetch(
        `/api/tenant/invoices/${invoice.id}?tenantId=${tenantId}`,
        {
          method: "DELETE",
        }
      )

      if (response.ok) {
        toast.success("Invoice deleted successfully")
        router.push("/dashboard/invoices")
      } else {
        const error = await response.json()
        toast.error("Failed to delete invoice", {
          description: error.error,
        })
      }
    } catch (error) {
      console.error("Error deleting invoice:", error)
      toast.error("Error deleting invoice")
    }
  }

  const handlePrint = (format: 'a4' | 'a5' | 'thermal') => {
    // Set print format attribute on body
    document.body.setAttribute('data-print-format', format)
    
    // Create a style element for page size based on format
    const styleId = 'print-page-size-style'
    let existingStyle = document.getElementById(styleId)
    if (existingStyle) {
      existingStyle.remove()
    }
    
    const style = document.createElement('style')
    style.id = styleId
    
    if (format === 'a5') {
      style.textContent = '@media print { @page { size: A5 portrait; margin: 10mm; } }'
    } else if (format === 'thermal') {
      style.textContent = '@media print { @page { size: 80mm auto; margin: 5mm; } }'
    } else {
      style.textContent = '@media print { @page { size: A4 portrait; margin: 15mm; } }'
    }
    
    document.head.appendChild(style)
    
    // Trigger print
    window.print()
    
    // Clean up after print dialog closes
    setTimeout(() => {
      document.body.removeAttribute('data-print-format')
      const styleToRemove = document.getElementById(styleId)
      if (styleToRemove) {
        styleToRemove.remove()
      }
    }, 100)
  }

  const handleDownloadPDF = async (format: 'a4' | 'a5' | 'thermal' = 'a4') => {
    // Set print format attribute on body
    document.body.setAttribute('data-print-format', format)
    
    // Create a style element for page size based on format
    const styleId = 'pdf-page-size-style'
    let existingStyle = document.getElementById(styleId)
    if (existingStyle) {
      existingStyle.remove()
    }
    
    const style = document.createElement('style')
    style.id = styleId
    
    if (format === 'a5') {
      style.textContent = '@media print { @page { size: A5 portrait; margin: 10mm; } }'
    } else if (format === 'thermal') {
      style.textContent = '@media print { @page { size: 80mm auto; margin: 5mm; } }'
    } else {
      style.textContent = '@media print { @page { size: A4 portrait; margin: 15mm; } }'
    }
    
    document.head.appendChild(style)
    
    // Show instruction toast
    toast.info("Use your browser's print dialog to save as PDF", {
      description: "Select 'Save as PDF' or 'Microsoft Print to PDF' as the printer",
      duration: 5000,
    })
    
    // Small delay to ensure toast is visible before print dialog
    setTimeout(() => {
      // Trigger print dialog (user can choose "Save as PDF")
      window.print()
      
      // Clean up after print dialog closes
      setTimeout(() => {
        document.body.removeAttribute('data-print-format')
        const styleToRemove = document.getElementById(styleId)
        if (styleToRemove) {
          styleToRemove.remove()
        }
      }, 100)
    }, 500)
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      DRAFT: "secondary",
      SENT: "outline",
      VIEWED: "outline",
      PARTIALLY_PAID: "default",
      PAID: "default",
      OVERDUE: "destructive",
      VOID: "destructive",
      REFUNDED: "destructive",
    }
    return colors[status] || "outline"
  }

  const getPaymentStatusColor = (status: string) => {
    const colors: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      UNPAID: "secondary",
      PARTIALLY_PAID: "default",
      PAID: "default",
      OVERDUE: "destructive",
      REFUNDED: "destructive",
    }
    return colors[status] || "outline"
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="space-y-4 text-center">
          <div className="text-lg">Loading invoice...</div>
          <div className="text-sm text-muted-foreground">
            TenantId: {tenantId || "Loading..."}
          </div>
          <div className="text-sm text-muted-foreground">
            Invoice ID: {params.id}
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="space-y-4 text-center">
          <div className="text-lg text-red-600">Error loading invoice</div>
          <div className="text-sm text-muted-foreground">{error}</div>
          <Button onClick={() => router.push("/dashboard/invoices")}>
            Back to Invoices
          </Button>
        </div>
      </div>
    )
  }

  if (!invoice) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="space-y-4 text-center">
          <div className="text-lg">Invoice not found</div>
          <Button onClick={() => router.push("/dashboard/invoices")}>
            Back to Invoices
          </Button>
        </div>
      </div>
    )
  }

  return (
    <ModuleGuard moduleId="financial">
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        {/* Header */}
        <div className="flex items-center justify-between print:hidden">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={() => router.push("/dashboard/invoices")}
            >
              <IconArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h2 className="text-3xl font-bold tracking-tight">
                Invoice {invoice.invoiceNumber}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant={getStatusColor(invoice.status)}>
                  {invoice.status.replace("_", " ")}
                </Badge>
                <Badge variant={getPaymentStatusColor(invoice.paymentStatus)}>
                  {invoice.paymentStatus.replace("_", " ")}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <IconPrinter className="h-4 w-4 mr-2" />
                  Print
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handlePrint('a4')}>
                  Print A4 Paper
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handlePrint('a5')}>
                  Print A5 Paper
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handlePrint('thermal')}>
                  Print Thermal Receipt (80mm)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <IconDownload className="h-4 w-4 mr-2" />
                  PDF
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleDownloadPDF('a4')}>
                  Download PDF (A4)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDownloadPDF('a5')}>
                  Download PDF (A5)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDownloadPDF('thermal')}>
                  Download PDF (Thermal 80mm)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <PermissionGuard moduleId="financial" action="update">
              {invoice.status === "DRAFT" && (
                <Button onClick={handleSend}>
                  <IconSend className="h-4 w-4 mr-2" />
                  Send
                </Button>
              )}
              {invoice.status !== "VOID" && invoice.status !== "PAID" && (
                <Button
                  variant="outline"
                  onClick={() => router.push(`/dashboard/invoices/${invoice.id}/edit`)}
                >
                  <IconEdit className="h-4 w-4 mr-2" />
                  Edit
                </Button>
              )}
              {invoice.paymentStatus !== "PAID" && invoice.status !== "VOID" && (
                <Button variant="outline" onClick={handleVoid}>
                  <IconBan className="h-4 w-4 mr-2" />
                  Void
                </Button>
              )}
            </PermissionGuard>
            <PermissionGuard moduleId="financial" action="delete">
              {invoice.status === "DRAFT" && (
                <Button variant="destructive" onClick={handleDelete}>
                  <IconTrash className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              )}
            </PermissionGuard>
          </div>
        </div>

        {/* Invoice Content */}
        <Card className="invoice-container">
          <CardContent className="p-8">
            {/* Header Info */}
            <div className="invoice-header flex justify-between mb-8">
              <div>
                <h1 className="text-4xl font-bold mb-3 tracking-wide">INVOICE</h1>
                <div className="text-sm space-y-1.5">
                  <p>
                    <span className="font-semibold">Invoice #:</span>{" "}
                    {invoice.invoiceNumber}
                  </p>
                  <p>
                    <span className="font-semibold">Date:</span>{" "}
                    {format(new Date(invoice.invoiceDate), "MMM dd, yyyy")}
                  </p>
                  {invoice.dueDate && (
                    <p>
                      <span className="font-semibold">Due Date:</span>{" "}
                      {format(new Date(invoice.dueDate), "MMM dd, yyyy")}
                    </p>
                  )}
                  {invoice.order && (
                    <p>
                      <span className="font-semibold">Order #:</span>{" "}
                      {invoice.order.orderNumber}
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <div className="text-3xl font-bold mb-2">
                  ${parseFloat(invoice.total.toString()).toFixed(2)}
                </div>
                {invoice.amountDue > 0 && (
                  <div className="text-lg text-orange-600 dark:text-orange-500 font-semibold">
                    Balance Due: ${parseFloat(invoice.amountDue.toString()).toFixed(2)}
                  </div>
                )}
              </div>
            </div>

            <Separator className="my-6" />

            {/* Billing & Shipping Info */}
            <div className="invoice-section grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
              <div>
                <h3 className="font-semibold text-base mb-3 uppercase tracking-wide">Bill To</h3>
                <div className="text-sm space-y-1 leading-relaxed">
                  <p className="font-semibold text-base">{invoice.billTo}</p>
                  {invoice.billToEmail && <p>{invoice.billToEmail}</p>}
                  {invoice.billToPhone && <p>{invoice.billToPhone}</p>}
                  {invoice.billToAddress && <p>{invoice.billToAddress}</p>}
                  {(invoice.billToCity || invoice.billToState || invoice.billToPostalCode) && (
                    <p>
                      {[invoice.billToCity, invoice.billToState, invoice.billToPostalCode]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                  {invoice.billToCountry && <p>{invoice.billToCountry}</p>}
                </div>
              </div>

              {invoice.shipTo && (
                <div>
                  <h3 className="font-semibold text-base mb-3 uppercase tracking-wide">Ship To</h3>
                  <div className="text-sm space-y-1 leading-relaxed">
                    <p className="font-semibold text-base">{invoice.shipTo}</p>
                    {invoice.shipToAddress && <p>{invoice.shipToAddress}</p>}
                    {(invoice.shipToCity || invoice.shipToState || invoice.shipToPostalCode) && (
                      <p>
                        {[invoice.shipToCity, invoice.shipToState, invoice.shipToPostalCode]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    )}
                    {invoice.shipToCountry && <p>{invoice.shipToCountry}</p>}
                  </div>
                </div>
              )}
            </div>

            {/* Items Table */}
            <div className="invoice-section mb-8">
              <h3 className="font-semibold text-base mb-4 uppercase tracking-wide">Items</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right w-20">Qty</TableHead>
                    <TableHead className="text-right w-28">Unit Price</TableHead>
                    <TableHead className="text-right w-24">Tax</TableHead>
                    <TableHead className="text-right w-28">Discount</TableHead>
                    <TableHead className="text-right w-32 font-semibold">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.lineNumber}</TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{item.productName}</div>
                          {item.description && (
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {item.description}
                            </div>
                          )}
                          {item.variantCombination && (
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {item.variantCombination.attributeValues}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">{item.quantity}</TableCell>
                      <TableCell className="text-right">
                        ${parseFloat(item.unitPrice.toString()).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.taxRate > 0 ? (
                          <div>
                            <div className="font-medium">{item.taxRate}%</div>
                            <div className="text-xs text-muted-foreground">
                              ${parseFloat(item.taxAmount.toString()).toFixed(2)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.discountAmount > 0 ? (
                          <span className="text-red-600 dark:text-red-500 font-medium">
                            -${parseFloat(item.discountAmount.toString()).toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        ${parseFloat(item.total.toString()).toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Totals */}
            <div className="totals-section flex justify-end mb-8">
              <div className="w-full md:w-96 space-y-3 bg-muted/30 dark:bg-muted/10 p-6 rounded-lg print:bg-white print:border print:border-gray-300">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal:</span>
                  <span className="font-medium">
                    ${parseFloat(invoice.subtotal.toString()).toFixed(2)}
                  </span>
                </div>
                {invoice.taxAmount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax:</span>
                    <span className="font-medium">
                      ${parseFloat(invoice.taxAmount.toString()).toFixed(2)}
                    </span>
                  </div>
                )}
                {invoice.discountAmount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Discount:</span>
                    <span className="font-medium text-red-600 dark:text-red-500">
                      -${parseFloat(invoice.discountAmount.toString()).toFixed(2)}
                    </span>
                  </div>
                )}
                <Separator className="my-2" />
                <div className="flex justify-between text-xl font-bold pt-2">
                  <span>Total:</span>
                  <span>${parseFloat(invoice.total.toString()).toFixed(2)}</span>
                </div>
                {invoice.amountPaid > 0 && (
                  <>
                    <div className="flex justify-between text-sm text-green-600 dark:text-green-500 font-medium">
                      <span>Amount Paid:</span>
                      <span>-${parseFloat(invoice.amountPaid.toString()).toFixed(2)}</span>
                    </div>
                    <Separator className="my-2" />
                    <div className="flex justify-between text-lg font-bold text-orange-600 dark:text-orange-500">
                      <span>Balance Due:</span>
                      <span>${parseFloat(invoice.amountDue.toString()).toFixed(2)}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Notes & Terms */}
            {(invoice.notes || invoice.terms) && (
              <>
                <Separator className="my-6" />
                <div className="invoice-section grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
                  {invoice.notes && (
                    <div>
                      <h3 className="font-semibold text-base mb-3 uppercase tracking-wide">Notes</h3>
                      <p className="text-sm whitespace-pre-wrap leading-relaxed text-muted-foreground">
                        {invoice.notes}
                      </p>
                    </div>
                  )}
                  {invoice.terms && (
                    <div>
                      <h3 className="font-semibold text-base mb-3 uppercase tracking-wide">
                        Terms & Conditions
                      </h3>
                      <p className="text-sm whitespace-pre-wrap leading-relaxed text-muted-foreground">
                        {invoice.terms}
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Print Footer */}
            <div className="hidden print:block mt-12 pt-6 border-t border-gray-300 text-center text-xs text-muted-foreground">
              <p>Thank you for your business!</p>
              <p className="mt-1">This is a computer-generated invoice.</p>
            </div>
          </CardContent>
        </Card>

        {/* Payment History */}
        {invoice.payments.length > 0 && (
          <Card className="print:hidden">
            <CardHeader>
              <CardTitle>Payment History</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Payment Method</TableHead>
                    <TableHead>Transaction ID</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>
                        {format(new Date(payment.paymentDate), "MMM dd, yyyy")}
                      </TableCell>
                      <TableCell className="font-medium">
                        ${parseFloat(payment.amount.toString()).toFixed(2)}
                      </TableCell>
                      <TableCell>{payment.paymentMethod || "-"}</TableCell>
                      <TableCell className="font-mono text-sm">
                        {payment.transactionId || "-"}
                      </TableCell>
                      <TableCell>{payment.referenceNumber || "-"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {payment.notes || "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Record Payment Button */}
        {invoice.amountDue > 0 && invoice.status !== "VOID" && (
          <div className="flex justify-end print:hidden">
            <PermissionGuard moduleId="financial" action="update">
              <Button size="lg" className="gap-2" onClick={() => setPaymentDialogOpen(true)}>
                <IconCash className="h-5 w-5" />
                Record Payment
              </Button>
            </PermissionGuard>
          </div>
        )}

        {/* Payment Dialog */}
        {tenantId && invoice && (
          <PaymentDialog
            open={paymentDialogOpen}
            onOpenChange={setPaymentDialogOpen}
            invoiceId={invoice.id}
            tenantId={tenantId}
            balanceDue={parseFloat(invoice.amountDue.toString())}
            onSuccess={refetchInvoice}
          />
        )}
      </div>
    </ModuleGuard>
  )
}
