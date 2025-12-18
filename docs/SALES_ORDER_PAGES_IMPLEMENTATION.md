# Sales Order Pages Implementation - Quick Reference

## Overview
Created comprehensive sales order management pages similar to the purchase order system, including list view and form for creating/editing sales orders.

## Files Created

### 1. Main List Page
**File:** `app/dashboard/sales-orders/page.tsx`
- Displays all sales orders with pagination
- Search by SO number, customer, or reference
- Filter by status (Draft, Confirmed, Processing, Partially Delivered, Delivered, Invoiced, Cancelled, Closed)
- Status badges with color coding
- Action buttons (View, Edit, Deliver, Generate Invoice)
- RBAC protected with ModuleGuard and PermissionGuard
- Links to invoice if already created
- Shows customer info, order date, expected delivery, total amount

### 2. New Sales Order Page
**File:** `app/dashboard/sales-orders/new/page.tsx`
- Creates new sales orders
- Loads tenant context
- Wraps SalesOrderForm component
- Handles submission and navigation
- RBAC protected (canWrite permission required)

### 3. Sales Order Form Component
**File:** `components/tenant/sales-orders/sales-order-form.tsx`
- **Customer Selection:** Dropdown with all active customers
- **Status Management:** Draft, Confirmed, Processing, Partially Delivered, Delivered, Invoiced, Cancelled, Closed
- **Date Fields:**
  - Order Date (required)
  - Expected Delivery Date (optional)
  - Reference Number (customer PO)
- **Item Management:**
  - Add/remove multiple line items
  - Product selection with search
  - Variant support (if product has variants)
  - Quantity and unit price input
  - Multi-tax support per item
  - Automatic subtotal, tax, and total calculation
- **Tax Handling:**
  - Multiple taxes per line item
  - Visual badges for selected taxes
  - INCLUDE/EXCLUDE tax type display
  - Click to remove tax
- **Order Totals:**
  - Subtotal (sum of all items)
  - Tax Amount (sum of all taxes)
  - Total (subtotal + tax)
- **Notes Field:** Free-text area for additional information
- **Validation:**
  - Customer required
  - Store required
  - At least one item required
  - Proper number formatting

## Features

### Product & Variant Support
- Products without variants: Use base price directly
- Products with variants: Select specific variant combination
- Variant display shows all options (e.g., "Size: Large, Color: Red")
- Variant price and stock info displayed
- Auto-fills description and price on selection

### Tax Management
- Fetch taxes from store
- Apply multiple taxes to single line item
- Visual representation with badges
- Tax type indicator (INCLUDE vs EXCLUDE)
- Per-item tax calculation
- Aggregate tax total for entire order

### Calculations
All calculations are done client-side before submission:
```typescript
Item Subtotal = Quantity × Unit Price
Item Tax = Subtotal × (Tax Rate / 100) for each tax
Item Total = Subtotal + Sum of all taxes

SO Subtotal = Sum of all item subtotals
SO Tax Amount = Sum of all item taxes
SO Total = SO Subtotal + SO Tax Amount
```

### RBAC Integration
- **Module:** `sales-orders`
- **List Page:** Requires module access (any permission)
- **New/Edit:** Requires `write` action permission
- **Action Buttons:** Conditionally shown based on permissions

## Status Flow

```
DRAFT → CONFIRMED → PROCESSING → PARTIALLY_DELIVERED → DELIVERED → INVOICED → CLOSED
                                                                      ↓
                                                                  CANCELLED
```

### Status Actions
- **DRAFT:** Can edit order
- **CONFIRMED/PROCESSING/PARTIALLY_DELIVERED:** Can deliver items
- **DELIVERED:** Can generate invoice
- **INVOICED:** Order complete, linked to invoice
- **CANCELLED:** No further actions
- **CLOSED:** Archive status

## API Integration

### Expected Endpoints
- `GET /api/tenant/sales-orders` - List with pagination, search, filters
- `POST /api/tenant/sales-orders` - Create new sales order
- `GET /api/tenant/sales-orders/[id]` - Get single sales order
- `PUT /api/tenant/sales-orders/[id]` - Update sales order
- `DELETE /api/tenant/sales-orders/[id]` - Delete sales order

### Data Format (POST/PUT)
```json
{
  "customerId": "string",
  "storeId": "string",
  "soNumber": "string (optional, auto-generated)",
  "orderDate": "Date",
  "expectedDeliveryDate": "Date | null",
  "reference": "string | null",
  "subtotal": "number",
  "taxAmount": "number",
  "total": "number",
  "status": "DRAFT | CONFIRMED | etc.",
  "notes": "string | null",
  "items": [
    {
      "productId": "string | null",
      "variantCombinationId": "string | null",
      "description": "string",
      "quantity": "number",
      "unitPrice": "number",
      "subtotal": "number",
      "taxAmount": "number",
      "total": "number",
      "taxes": [
        {
          "taxId": "string",
          "taxName": "string",
          "taxRate": "number",
          "taxType": "INCLUDE | EXCLUDE",
          "taxAmount": "number"
        }
      ]
    }
  ]
}
```

## Dependencies

### Required API Endpoints
- `/api/tenant/current` - Get current tenant
- `/api/tenant/customers` - List customers
- `/api/tenant/products` - List products with variants
- `/api/tenant/taxes` - List available taxes
- `/api/tenant/sales-orders` - CRUD operations

### UI Components Used
- Card, Button, Badge, Input, Label, Textarea
- Select, SelectContent, SelectItem, SelectTrigger, SelectValue
- Table, TableBody, TableCell, TableHead, TableHeader, TableRow
- Calendar, Popover, PopoverContent, PopoverTrigger
- Icons from @tabler/icons-react

### Hooks Used
- `useSelectedStore()` - Get current selected store
- `useState`, `useEffect` - React hooks
- `useRouter()` - Navigation

### Libraries
- `date-fns` - Date formatting
- `sonner` - Toast notifications
- `cn` from `@/lib/utils` - Class name merging

## Next Steps (Not Yet Implemented)

1. **Details Page** (`app/dashboard/sales-orders/[id]/page.tsx`)
   - View complete order information
   - Show delivery status
   - Display invoice link if created
   - Action buttons based on status

2. **Edit Page** (`app/dashboard/sales-orders/[id]/edit/page.tsx`)
   - Load existing sales order
   - Use SalesOrderForm with pre-filled data
   - Only allow editing DRAFT orders

3. **Delivery Page** (`app/dashboard/sales-orders/[id]/deliver/page.tsx`)
   - Show all order items
   - Input delivered quantity per item
   - Update deliveredQty field
   - Change status to PARTIALLY_DELIVERED or DELIVERED
   - Create inventory transactions

4. **Generate Invoice Page** (`app/dashboard/sales-orders/[id]/generate-invoice/page.tsx`)
   - Create invoice from delivered sales order
   - Pre-fill invoice items from SO items
   - Link invoice to sales order (invoiceId)
   - Change status to INVOICED

5. **API Routes**
   - Implement all CRUD endpoints
   - Add delivery tracking endpoint
   - Add invoice generation endpoint
   - Proper validation with Zod schemas
   - RBAC permission checks

## Database Schema Reference

### SalesOrder Model
```prisma
model SalesOrder {
  id                   String           @id @default(cuid())
  soNumber             String
  customerId           String
  storeId              String
  orderDate            DateTime
  deliveryDate         DateTime?
  expectedDeliveryDate DateTime?
  reference            String?
  subtotal             Decimal          @db.Decimal(10, 2)
  taxAmount            Decimal          @db.Decimal(10, 2)
  total                Decimal          @db.Decimal(10, 2)
  status               SalesOrderStatus @default(DRAFT)
  invoiceId            String?
  notes                String?
  // ... timestamps and relations
}
```

### SalesOrderItem Model
```prisma
model SalesOrderItem {
  id                   String  @id @default(cuid())
  salesOrderId         String
  productId            String?
  variantCombinationId String?
  description          String
  quantity             Decimal @db.Decimal(10, 3)
  unitPrice            Decimal @db.Decimal(10, 2)
  deliveredQty         Decimal @default(0) @db.Decimal(10, 3)
  subtotal             Decimal @db.Decimal(10, 2)
  taxAmount            Decimal @db.Decimal(10, 2)
  total                Decimal @db.Decimal(10, 2)
  // ... timestamps and relations
}
```

### SalesOrderItemTax Model
```prisma
model SalesOrderItemTax {
  id        String  @id @default(cuid())
  soItemId  String
  taxId     String
  taxName   String
  taxRate   Decimal @db.Decimal(5, 2)
  taxType   TaxType
  taxAmount Decimal @db.Decimal(10, 2)
  // ... timestamps and relations
}
```

## Testing Checklist

- [ ] Create new sales order with single item
- [ ] Create sales order with multiple items
- [ ] Add/remove items dynamically
- [ ] Select product with variants
- [ ] Apply multiple taxes to item
- [ ] Remove taxes from item
- [ ] Calculate totals correctly
- [ ] Search/filter sales orders
- [ ] Paginate through orders
- [ ] View order details
- [ ] Edit draft order
- [ ] Check RBAC permissions
- [ ] Verify status badges
- [ ] Test date pickers
- [ ] Validate required fields
- [ ] Handle API errors gracefully

## Known Limitations

1. **No API Implementation Yet:** Pages are ready but backend APIs need to be created
2. **No Delivery Tracking:** Delivery page not yet created
3. **No Invoice Generation:** Invoice creation from SO not implemented
4. **No Edit Functionality:** Edit page not created yet
5. **No Details Page:** Full order view page missing

## Comparison with Purchase Orders

### Similar Features
- Same form structure and layout
- Multi-item management with add/remove
- Product/variant selection
- Multi-tax support per item
- Calculation logic
- Search and filter capabilities
- Status management
- RBAC integration

### Key Differences
- **Customer vs Supplier:** Sales orders use customers, purchase orders use suppliers
- **Delivery Tracking:** Sales orders track `deliveredQty` per item
- **Invoice Link:** Sales orders can generate invoices, purchase orders don't
- **Status Names:** Different status enums (e.g., DELIVERED vs RECEIVED)
- **Direction:** Sales = outgoing, Purchase = incoming
- **Inventory:** Sales reduces stock, Purchase increases stock

## File Structure

```
app/dashboard/sales-orders/
  ├── page.tsx                    ✅ List page (CREATED)
  ├── new/
  │   └── page.tsx                ✅ New order page (CREATED)
  ├── [id]/
  │   ├── page.tsx                ❌ Details page (TODO)
  │   ├── edit/
  │   │   └── page.tsx            ❌ Edit page (TODO)
  │   ├── deliver/
  │   │   └── page.tsx            ❌ Delivery page (TODO)
  │   └── generate-invoice/
  │       └── page.tsx            ❌ Invoice generation (TODO)

components/tenant/sales-orders/
  └── sales-order-form.tsx        ✅ Form component (CREATED)

app/api/tenant/sales-orders/
  ├── route.ts                    ❌ List & Create API (TODO)
  ├── [id]/
  │   ├── route.ts                ❌ Get/Update/Delete API (TODO)
  │   ├── deliver/
  │   │   └── route.ts            ❌ Delivery API (TODO)
  │   └── generate-invoice/
  │       └── route.ts            ❌ Invoice API (TODO)
  └── next-number/
      └── route.ts                ❌ SO number generator (TODO)
```

---

**Implementation Status:** 4/7 tasks completed (List page, New page, Form component, Documentation)
**Next Priority:** Create API routes to make the pages functional
