/**
 * Invoice Number Generator
 * Generates unique invoice numbers in the format: INV-YYYY-XXXXXX
 * Example: INV-2024-000001, INV-2024-000002, etc.
 */

/**
 * Generate a unique invoice number for the current year
 * @param tenantDb - Prisma client instance for tenant database
 * @returns Promise<string> - Unique invoice number
 */
export async function generateInvoiceNumber(tenantDb: any): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = `INV-${year}-`
  
  try {
    // Get the last invoice for this year - order by createdAt to avoid alphabetical sorting issues
    const lastInvoice = await tenantDb.invoice.findFirst({
      where: {
        invoiceNumber: {
          startsWith: prefix,
        },
      },
      orderBy: {
        createdAt: 'desc', // Order by creation time, not invoice number string
      },
      select: {
        invoiceNumber: true,
      },
    })
    
    let nextNumber = 1
    if (lastInvoice) {
      // Extract number from format: INV-YYYY-XXXXXX
      const parts = lastInvoice.invoiceNumber.split('-')
      if (parts.length === 3) {
        const lastNumber = parseInt(parts[2], 10)
        if (!isNaN(lastNumber)) {
          nextNumber = lastNumber + 1
        }
      }
    }
    
    // Format: INV-2024-000001 (6 digits, zero-padded)
    const invoiceNumber = `${prefix}${nextNumber.toString().padStart(6, '0')}`
    
    // Verify uniqueness before returning
    const existing = await tenantDb.invoice.findUnique({
      where: { invoiceNumber },
    })
    
    if (existing) {
      // If number already exists, try with incremented number
      const fallbackNumber = nextNumber + 1
      return `${prefix}${fallbackNumber.toString().padStart(6, '0')}`
    }
    
    return invoiceNumber
  } catch (error) {
    console.error('Error generating invoice number:', error)
    // Fallback: use timestamp-based number
    return `INV-${year}-${Date.now().toString().slice(-6)}`
  }
}

/**
 * Validate invoice number format
 * @param invoiceNumber - Invoice number to validate
 * @returns boolean - True if valid format
 */
export function validateInvoiceNumber(invoiceNumber: string): boolean {
  const pattern = /^INV-\d{4}-\d{6}$/
  return pattern.test(invoiceNumber)
}

/**
 * Parse invoice number to extract year and sequence
 * @param invoiceNumber - Invoice number to parse
 * @returns Object with year and sequence or null if invalid
 */
export function parseInvoiceNumber(invoiceNumber: string): { year: number; sequence: number } | null {
  if (!validateInvoiceNumber(invoiceNumber)) {
    return null
  }
  
  const parts = invoiceNumber.split('-')
  return {
    year: parseInt(parts[1], 10),
    sequence: parseInt(parts[2], 10),
  }
}

/**
 * Get invoice statistics for current year
 * @param tenantDb - Prisma client instance for tenant database
 * @returns Promise with invoice statistics
 */
export async function getInvoiceStats(tenantDb: any) {
  const year = new Date().getFullYear()
  const prefix = `INV-${year}-`
  
  const stats = await tenantDb.invoice.aggregate({
    where: {
      invoiceNumber: {
        startsWith: prefix,
      },
    },
    _count: true,
    _sum: {
      total: true,
      amountPaid: true,
      amountDue: true,
    },
  })
  
  return {
    year,
    count: stats._count || 0,
    totalAmount: stats._sum.total || 0,
    totalPaid: stats._sum.amountPaid || 0,
    totalDue: stats._sum.amountDue || 0,
  }
}

/**
 * Check if an invoice exists for a given appointment and sync payment status
 * @param appointmentNumber - The appointment number to search for
 * @param appointmentId - The appointment ID to update
 * @param currentPaymentStatus - Current payment status of the appointment
 * @param currentTotalPaid - Current total paid amount of the appointment
 * @returns Promise with invoice ID (if exists) and whether payment status was synced
 */
export async function checkAndSyncInvoiceForAppointment(
  appointmentNumber: string,
  appointmentId: string,
  currentPaymentStatus: string,
  currentTotalPaid: number
): Promise<{ invoiceId: string | null; synced: boolean }> {
  try {
    console.log('[Invoice Sync] Checking for invoice with appointment number:', appointmentNumber)
    
    // Search for invoice with notes containing the appointment number
    const response = await fetch(
      `/api/tenant/invoices?search=${encodeURIComponent(appointmentNumber)}&limit=1`
    )
    const data = await response.json()

    if (response.ok && data.invoices && data.invoices.length > 0) {
      // Check if any invoice has this appointment number in notes
      const invoice = data.invoices.find((inv: any) =>
        inv.notes?.includes(appointmentNumber)
      )
      
      if (invoice) {
        console.log('[Invoice Sync] Found invoice:', invoice.id)
        
        // Map invoice payment status to appointment payment status
        let newPaymentStatus = currentPaymentStatus
        
        if (invoice.paymentStatus === 'PAID') {
          newPaymentStatus = 'PAID'
        } else if (invoice.paymentStatus === 'PARTIALLY_PAID') {
          newPaymentStatus = 'DEPOSIT_PAID'
        } else if (invoice.paymentStatus === 'UNPAID') {
          newPaymentStatus = 'UNPAID'
        }
        
        console.log('[Invoice Sync] Invoice payment status:', invoice.paymentStatus)
        console.log('[Invoice Sync] Current appointment payment status:', currentPaymentStatus)
        console.log('[Invoice Sync] New appointment payment status:', newPaymentStatus)
        console.log('[Invoice Sync] Invoice amount paid:', invoice.amountPaid)
        console.log('[Invoice Sync] Appointment total paid:', currentTotalPaid)
        
        // Update appointment payment status if it differs
        if (newPaymentStatus !== currentPaymentStatus) {
          console.log('[Invoice Sync] Payment status differs, updating appointment...')
          try {
            const updateResponse = await fetch(`/api/tenant/appointments/${appointmentId}`, {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                paymentStatus: newPaymentStatus,
                totalPaid: Number(invoice.amountPaid) || 0,
              }),
            })
            
            if (updateResponse.ok) {
              console.log('[Invoice Sync] Payment status updated successfully')
              return { invoiceId: invoice.id, synced: true }
            } else {
              console.error('[Invoice Sync] Failed to update payment status:', await updateResponse.text())
              return { invoiceId: invoice.id, synced: false }
            }
          } catch (error) {
            console.error("[Invoice Sync] Error syncing payment status:", error)
            return { invoiceId: invoice.id, synced: false }
          }
        } else {
          console.log('[Invoice Sync] Payment status already synced, no update needed')
          return { invoiceId: invoice.id, synced: false }
        }
      }
    }
    
    console.log('[Invoice Sync] No invoice found for appointment:', appointmentNumber)
    return { invoiceId: null, synced: false }
  } catch (error) {
    console.error("[Invoice Sync] Error checking for existing invoice:", error)
    return { invoiceId: null, synced: false }
  }
}
