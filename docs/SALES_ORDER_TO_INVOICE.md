# Sales Order to Invoice Conversion

## Overview
This feature allows you to convert a sales order into an invoice, similar to how purchase orders can be converted to bills. This streamlines the invoicing process by automatically creating invoices from confirmed and delivered sales orders.

## How It Works

### 1. Conversion Flow
```
Sales Order (DELIVERED) → Convert to Invoice → Invoice (SENT/UNPAID)
```

### 2. Eligible Sales Orders
A sales order can be converted to an invoice when:
- ✅ Status is **CONFIRMED**, **PROCESSING**, **PARTIALLY_DELIVERED**, or **DELIVERED**
- ✅ Has at least some delivered items (if using delivered quantities)
- ✅ Has NOT already been converted to an invoice
- ❌ NOT in DRAFT status
- ❌ NOT CANCELLED
- ❌ NOT CLOSED

### 3. Conversion Options

#### Use Delivered Quantities (Default: Yes)
- **Enabled**: Only creates invoice for items that have been delivered
- **Disabled**: Creates invoice for all ordered items regardless of delivery status

#### Invoice Settings
- **Invoice Date**: Date the invoice is issued (defaults to today)
- **Due Date**: Payment due date (optional)
- **Shipping Amount**: Additional shipping charges to add to invoice
- **Payment Terms**: Terms like "Net 30" or custom text
- **Notes**: Internal notes about the invoice
- **Footer**: Message at bottom of invoice (e.g., "Thank you for your business!")

## Usage

### Via UI

1. **Navigate to Sales Order**
   - Go to Dashboard → Sales Orders
   - Click on a sales order to view details

2. **Convert to Invoice**
   - Click "Convert to Invoice" button (available when status is DELIVERED)
   - Or navigate to: `/dashboard/sales-orders/{id}/convert-to-invoice`

3. **Configure Invoice**
   - Set invoice date and due date
   - Choose whether to use delivered quantities only
   - Add shipping amount if applicable
   - Add payment terms and notes
   - Review items and totals

4. **Complete Conversion**
   - Click "Convert to Invoice" button
   - System creates invoice and updates sales order status to CLOSED
   - Redirects to newly created invoice

### Via API

**Endpoint:** `POST /api/tenant/sales-orders/{id}/convert-to-invoice`

**Request Body:**
```json
{
  "tenantId": "string",
  "invoiceDate": "2024-01-15",
  "dueDate": "2024-02-15",
  "useDeliveredQuantities": true,
  "shippingAmount": 25.00,
  "terms": "Net 30",
  "notes": "Converted from Sales Order SO-2024-001",
  "footer": "Thank you for your business!"
}
```

**Response (Success - 201):**
```json
{
  "invoice": {
    "id": "inv_xxx",
    "invoiceNumber": "INV-2024-0001",
    "customerId": "cust_xxx",
    "storeId": "store_xxx",
    "invoiceDate": "2024-01-15T00:00:00.000Z",
    "dueDate": "2024-02-15T00:00:00.000Z",
    "subtotal": 1000.00,
    "taxAmount": 80.00,
    "shippingAmount": 25.00,
    "total": 1105.00,
    "amountPaid": 0,
    "amountDue": 1105.00,
    "status": "SENT",
    "paymentStatus": "UNPAID",
    "customer": { ... },
    "store": { ... },
    "items": [ ... ]
  },
  "message": "Successfully converted sales order SO-2024-001 to invoice INV-2024-0001"
}
```

**Error Responses:**
- `400` - Invalid sales order status or no items to convert
- `401` - Unauthorized
- `404` - Sales order not found
- `500` - Server error

## What Gets Converted

### Invoice Fields Populated from Sales Order

| Invoice Field | Source |
|--------------|--------|
| `invoiceNumber` | Auto-generated (INV-YYYY-####) |
| `customerId` | Sales Order customer |
| `storeId` | Sales Order store |
| `billTo` | Customer name |
| `billToEmail` | Customer email |
| `billToPhone` | Customer phone |
| `billToAddress` | Customer address, city, state, zip, country |
| `billFrom` | Store name |
| `billFromAddress` | Store address, city, state, zip, country |
| `billFromPhone` | Store phone |
| `subtotal` | Sum of item subtotals |
| `taxAmount` | Sum of item taxes |
| `shippingAmount` | User input |
| `total` | subtotal + taxAmount + shippingAmount |
| `amountDue` | Same as total |
| `status` | SENT |
| `paymentStatus` | UNPAID |
| `issuedBy` | Current user ID |

### Invoice Items

Each sales order item becomes an invoice item with:
- Product/variant reference
- Description
- SKU (from product or variant)
- Quantity (delivered qty if option enabled, otherwise ordered qty)
- Unit price
- Tax details (captured at time of invoice)
- Line totals

### Tax Handling

Taxes are captured from the sales order items:
- Tax name, rate, and type are preserved
- Tax amounts are recalculated based on actual quantities invoiced
- Multiple taxes per item are supported

## After Conversion

### Sales Order Updates
- Status changed to `CLOSED`
- `invoiceId` field linked to new invoice
- Notes updated with conversion timestamp and invoice number

### Invoice Created
- New invoice with status `SENT`
- Payment status `UNPAID`
- All items from sales order (or just delivered items)
- Customer and store billing information populated
- Ready for payment processing

## Example Workflow

### Scenario: Full Conversion
1. Customer orders 100 units @ $10 each = $1,000
2. All 100 units delivered
3. Convert to invoice with delivered quantities
4. Invoice created for 100 units, $1,000 + tax + shipping
5. Sales order marked as CLOSED
6. Send invoice to customer for payment

### Scenario: Partial Delivery
1. Customer orders 100 units @ $10 each = $1,000
2. Only 60 units delivered so far
3. Convert to invoice with delivered quantities
4. Invoice created for 60 units, $600 + tax
5. Sales order marked as CLOSED
6. Remaining 40 units require new sales order

## Best Practices

### 1. Deliver Items First
- Deliver items using the "Deliver Items" feature before converting
- This creates proper inventory transactions
- Ensures accurate stock tracking

### 2. Use Delivered Quantities
- Keep this option enabled (default) to only invoice what's been delivered
- Prevents billing customers for items not yet shipped

### 3. Verify Totals
- Review the items preview before converting
- Check that quantities and amounts are correct
- Ensure taxes are properly calculated

### 4. Set Due Date
- Add a due date to help track payment deadlines
- Common terms: Net 30 (due in 30 days), Net 60, Due on Receipt

### 5. Add Payment Terms
- Clearly state payment expectations
- Include late payment policies if applicable
- Reference accepted payment methods

## Invoice Number Format

Invoices are auto-numbered per store:
```
INV-{YEAR}-{SEQUENCE}
```

Examples:
- `INV-2024-0001`
- `INV-2024-0002`
- `INV-2025-0001` (new year resets sequence)

## Permissions

Requires:
- Module: `sales-orders`
- Action: `update`

Users without these permissions cannot convert sales orders to invoices.

## Related Features

- **Sales Order Delivery**: `/dashboard/sales-orders/{id}/deliver`
- **Invoice Management**: `/dashboard/invoices`
- **Invoice Payments**: `/dashboard/invoices/{id}/payments`

## Comparison: PO to Bill vs SO to Invoice

| Aspect | Purchase Order → Bill | Sales Order → Invoice |
|--------|----------------------|----------------------|
| Direction | Buying (IN) | Selling (OUT) |
| Party | Supplier | Customer |
| Inventory | Increase stock | Decrease stock |
| Payment | We pay | Customer pays |
| Document | Bill/Expense | Invoice/Revenue |
| Use Received/Delivered | receivedQty | deliveredQty |
| Status After | CLOSED | CLOSED |

Both follow the same pattern for consistency!

## Troubleshooting

### "Cannot convert DRAFT sales order"
**Solution:** Confirm the sales order first. DRAFT orders cannot be invoiced.

### "No items to convert"
**Solution:** Deliver some items first, or disable "Use delivered quantities only"

### "Already converted to invoice"
**Solution:** This SO has already been invoiced. View the linked invoice instead.

### "Cannot convert CANCELLED sales order"
**Solution:** Cancelled orders cannot be invoiced. Create a new sales order if needed.

## API Integration Example

```typescript
// Convert sales order to invoice
async function convertToInvoice(salesOrderId: string, tenantId: string) {
  const response = await fetch(
    `/api/tenant/sales-orders/${salesOrderId}/convert-to-invoice`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tenantId,
        invoiceDate: new Date().toISOString().split('T')[0],
        dueDate: addDays(new Date(), 30).toISOString().split('T')[0], // Net 30
        useDeliveredQuantities: true,
        shippingAmount: 0,
        terms: 'Net 30 days',
        notes: 'Converted from sales order',
        footer: 'Thank you for your business!',
      }),
    }
  )

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error)
  }

  return response.json()
}

// Usage
try {
  const result = await convertToInvoice('so_123', 'tenant_456')
  console.log('Invoice created:', result.invoice.invoiceNumber)
  // Redirect to invoice page
  router.push(`/dashboard/invoices/${result.invoice.id}`)
} catch (error) {
  console.error('Conversion failed:', error)
  toast.error(error.message)
}
```

## Future Enhancements

Potential improvements:
- [ ] Partial invoicing (invoice some delivered items, keep SO open for rest)
- [ ] Invoice templates with custom branding
- [ ] Email invoice to customer automatically
- [ ] Recurring invoices from sales orders
- [ ] Multi-currency support
- [ ] Discount codes and promotions
- [ ] Installment payment plans

## Summary

The sales order to invoice conversion feature:
- ✅ Streamlines the invoicing process
- ✅ Maintains data integrity between SO and invoice
- ✅ Supports partial deliveries
- ✅ Captures customer and billing information
- ✅ Auto-generates invoice numbers
- ✅ Updates sales order status automatically
- ✅ Follows same pattern as PO to Bill conversion
- ✅ Includes proper tax handling
- ✅ Supports additional charges (shipping)
- ✅ Ready for payment processing

For questions or issues, refer to the main documentation or contact support.
