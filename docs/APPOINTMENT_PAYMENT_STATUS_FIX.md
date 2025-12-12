# Appointment Payment Status Synchronization Fix

## Problem

When an invoice is paid after being created from an appointment, the appointment's payment status was not being updated to reflect the payment. This caused appointments to show as `UNPAID` even when their associated invoices were marked as `PAID`.

## Root Cause

The payment flow had a synchronization gap:

1. **Appointment → Invoice Creation** (Works correctly)
   - When marking an appointment as "COMPLETED", the system creates an invoice
   - The appointment's `paymentStatus` is calculated based on `totalPaid` vs `price`
   - Location: `app/api/tenant/appointments/[id]/mark-done/route.ts`

2. **Invoice → Payment Recording** (Missing sync)
   - When recording a payment on an invoice, the system updates the invoice
   - However, it did NOT update the related appointment's payment status
   - Location: `app/api/tenant/invoices/[id]/payments/route.ts`

The issue was that there's no direct database relationship (foreign key) between `Invoice` and `Appointment` models. The connection is only maintained through a note field on the invoice: `"Invoice for appointment APT-2024-0001"`.

## Solution

Added payment synchronization logic in `app/api/tenant/invoices/[id]/payments/route.ts`:

```typescript
// Find and update related appointment payment status
// Invoices created from appointments have notes like "Invoice for appointment APT-2024-0001"
if (invoice.notes && invoice.notes.includes("Invoice for appointment")) {
  const appointmentNumberMatch = invoice.notes.match(/appointment\s+([A-Z]+-\d+-\d+)/i)
  if (appointmentNumberMatch) {
    const appointmentNumber = appointmentNumberMatch[1]
    
    // Find the appointment
    const appointment = await tenantDb.appointment.findFirst({
      where: {
        appointmentNumber,
        storeId: invoice.storeId,
      },
    })

    if (appointment) {
      // Calculate appointment payment status based on invoice payment
      let appointmentPaymentStatus: "UNPAID" | "DEPOSIT_PAID" | "PAID" | "REFUNDED" = "UNPAID"
      
      if (isFullyPaid) {
        appointmentPaymentStatus = "PAID"
      } else if (amountPaid > 0) {
        appointmentPaymentStatus = "DEPOSIT_PAID"
      }

      // Update appointment payment status and total paid
      await tenantDb.appointment.update({
        where: { id: appointment.id },
        data: {
          paymentStatus: appointmentPaymentStatus,
          totalPaid: amountPaid,
        },
      })

      console.log(`[Payment Sync] Updated appointment ${appointmentNumber} payment status to ${appointmentPaymentStatus}`)
    }
  }
}
```

## How It Works

1. **Extract Appointment Number**: Parse the invoice notes to extract the appointment number (e.g., "APT-2024-0001")

2. **Find Related Appointment**: Query the database for the appointment using:
   - `appointmentNumber` (unique per store)
   - `storeId` (for additional safety)

3. **Calculate Payment Status**:
   - `PAID`: Invoice is fully paid (`amountDue === 0`)
   - `DEPOSIT_PAID`: Partial payment made (`amountPaid > 0`)
   - `UNPAID`: No payment made

4. **Update Appointment**: Sync the payment status and total paid amount

## Benefits

✅ **Real-time Sync**: Appointment payment status updates immediately when invoice payment is recorded

✅ **Accurate Status**: Appointment list and detail views now show correct payment status

✅ **No Breaking Changes**: Uses existing invoice notes field, no database migration required

✅ **Safe Operation**: Checks for appointment existence before updating

✅ **Logging**: Includes console log for debugging and monitoring

## Payment Status Flow

```
Create Appointment
    ↓
Mark as "CHECKOUT"
    ↓
Create Invoice (status: UNPAID/DEPOSIT_PAID/PAID)
    ↓
Record Payment on Invoice
    ↓
✨ NEW: Update Appointment Payment Status ✨
    ↓
Appointment shows correct payment status
```

## Testing

To test the fix:

1. **Create an appointment** with a customer
2. **Add services** to the appointment
3. **Mark appointment as done** (creates invoice)
4. **Verify** appointment shows initial payment status
5. **Record a payment** on the invoice
6. **Check appointment** - payment status should now be updated
7. **Record full payment** on the invoice
8. **Verify** appointment now shows `PAID` status

## Files Modified

- `app/api/tenant/invoices/[id]/payments/route.ts` - Added appointment payment status synchronization

## Related Documentation

- [Appointment Helpers Library](./APPOINTMENT_HELPERS_DOCUMENTATION.md)
- [Appointment Status Transitions](./APPOINTMENT_STATUS_TRANSITIONS.md)
- [Payment Status Guide](./APPOINTMENT_HELPERS_SUMMARY.md#payment-status-helpers)

## Future Improvements

While this fix works reliably, consider these enhancements:

1. **Database Relationship**: Add `appointmentId` field to `Invoice` model for proper foreign key relationship
2. **Bidirectional Updates**: Also update invoice when appointment payment is recorded directly
3. **Webhook/Event System**: Use event-driven architecture for status synchronization
4. **Transaction Wrapper**: Wrap invoice and appointment updates in a single transaction

## Notes

- The regex pattern `/appointment\s+([A-Z]+-\d+-\d+)/i` is case-insensitive and flexible with whitespace
- Only invoices with notes containing "Invoice for appointment" will trigger sync
- The sync is performed after invoice update, so if appointment update fails, invoice is still saved
- Logging added for debugging: `[Payment Sync] Updated appointment {number} payment status to {status}`
