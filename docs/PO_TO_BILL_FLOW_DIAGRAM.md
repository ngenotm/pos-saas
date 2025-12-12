# Purchase Order to Bill Conversion - Flow Diagram

## Visual Process Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                    PURCHASE ORDER TO BILL FLOW                       │
└─────────────────────────────────────────────────────────────────────┘

┌──────────────┐
│  Create PO   │  Status: DRAFT
│              │  • Add supplier
│              │  • Add items
│              │  • Set quantities & prices
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  Submit PO   │  Status: SUBMITTED
│              │  • Ready for approval
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  Confirm PO  │  Status: CONFIRMED
│              │  • Approved for ordering
│              │  • Sent to supplier
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Receive      │  Status: PARTIALLY_RECEIVED or RECEIVED
│ Items        │  • Record quantities received
│              │  • Can be partial or full
│              │  • Multiple receives allowed
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│  Convert to Bill Dialog                                   │
│  ┌─────────────────────────────────────────────────────┐ │
│  │ Convert to Bill?                                     │ │
│  │                                                      │ │
│  │ This will create a new bill from this purchase      │ │
│  │ order using the received quantities. The purchase   │ │
│  │ order will be marked as CLOSED and cannot be        │ │
│  │ modified after conversion.                          │ │
│  │                                                      │ │
│  │ ⚠️  Only items with received quantities will be      │ │
│  │    included in the bill (if partially received)     │ │
│  │                                                      │ │
│  │                                  [Cancel] [Convert]  │ │
│  └─────────────────────────────────────────────────────┘ │
└──────┬───────────────────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│  API Processing                                           │
│  ┌─────────────────────────────────────────────────────┐ │
│  │ 1. Validate PO status                                │ │
│  │ 2. Check for received items                          │ │
│  │ 3. Generate bill number (BILL-YEAR-####)            │ │
│  │ 4. Calculate totals and taxes                        │ │
│  │ 5. Create bill record with items                     │ │
│  │ 6. Update PO status to CLOSED                        │ │
│  │ 7. Add conversion note to PO                         │ │
│  └─────────────────────────────────────────────────────┘ │
└──────┬───────────────────────────────────────────────────┘
       │
       ▼
┌──────────────┐
│  Bill        │  Status: RECEIVED, Payment: UNPAID
│  Created     │  • All data copied from PO
│              │  • Ready for payment
│              │  • Balance Due = Total
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  PO Closed   │  Status: CLOSED
│              │  • Cannot be modified
│              │  • Cannot convert again
│              │  • Notes show bill number
└──────────────┘
```

## Detailed Conversion Logic

```
┌─────────────────────────────────────────────────────────────────────┐
│                   CONVERSION BUSINESS LOGIC                          │
└─────────────────────────────────────────────────────────────────────┘

INPUT: Purchase Order (RECEIVED or PARTIALLY_RECEIVED)
├── Validation Checks
│   ├── ✓ Is user authenticated?
│   ├── ✓ Is tenant selected?
│   ├── ✓ Does PO exist?
│   ├── ✓ Is status valid? (not DRAFT, CANCELLED, CLOSED)
│   └── ✓ Are there received items?
│
├── Data Extraction
│   ├── Get PO with items and taxes
│   ├── Filter items: receivedQty > 0
│   └── Prepare item data
│
├── Bill Number Generation
│   ├── Format: BILL-{YEAR}-{SEQUENCE}
│   ├── Query last bill for store
│   ├── Increment sequence
│   └── Pad with zeros (4 digits)
│
├── Tax Calculation (per item)
│   ├── subtotal = quantity × unitPrice
│   ├── FOR EACH tax:
│   │   └── taxAmount = (subtotal × taxRate) / 100
│   ├── itemTaxAmount = SUM(all taxAmounts)
│   └── itemTotal = subtotal + itemTaxAmount
│
├── Bill Totals
│   ├── billSubtotal = SUM(all item subtotals)
│   ├── billTaxAmount = SUM(all item tax amounts)
│   └── billTotal = billSubtotal + billTaxAmount
│
├── Database Transaction
│   ├── CREATE Bill
│   │   ├── Bill header (supplier, store, dates, totals)
│   │   ├── Bill items (nested create)
│   │   └── Item taxes (nested create)
│   │
│   └── UPDATE Purchase Order
│       ├── status → CLOSED
│       └── notes → Add conversion timestamp & bill number
│
└── OUTPUT: Bill (with full details) + Success message
```

## UI Component Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│              PURCHASE ORDER DETAIL PAGE ACTIONS                      │
└─────────────────────────────────────────────────────────────────────┘

Page: /dashboard/purchase-orders/{id}

┌─────────────────────────────────────────────────────────────┐
│  PO Header                                                   │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ ← Back    PO-2024-0001    [RECEIVED] [30 Oct 2024]     ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
│  Action Buttons (Permission-gated)                          │
│  ┌────────────────┬──────────────────┬─────────────────┐   │
│  │ Receive Items  │ Convert to Bill  │      Edit       │   │
│  │ (if not fully  │ (if received)    │ (if DRAFT)      │   │
│  │  received)     │ ✨ NEW DIALOG ✨  │                 │   │
│  └────────────────┴──────────────────┴─────────────────┘   │
│                                                              │
│  Button Visibility Logic:                                   │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Receive Items:                                          ││
│  │   Show if status in [SUBMITTED, CONFIRMED,             ││
│  │                       PARTIALLY_RECEIVED]               ││
│  │                                                          ││
│  │ Convert to Bill:                                        ││
│  │   Show if status in [RECEIVED, PARTIALLY_RECEIVED]     ││
│  │   Required permission: bills.create                     ││
│  │                                                          ││
│  │ Edit:                                                   ││
│  │   Show if status = DRAFT                                ││
│  │                                                          ││
│  │ Delete:                                                 ││
│  │   Show if status = DRAFT                                ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

## State Transitions

```
┌─────────────────────────────────────────────────────────────────────┐
│                 PURCHASE ORDER STATUS LIFECYCLE                      │
└─────────────────────────────────────────────────────────────────────┘

DRAFT ─────────────┐
                   │ Submit PO
                   ▼
              SUBMITTED ─────┐
                             │ Approve/Confirm
                             ▼
                        CONFIRMED ─────┐
                                       │ Start Receiving
                                       ▼
                          PARTIALLY_RECEIVED ───┐
                                   │            │
                          More     │            │ Full Receive
                          Receives │            │
                                   ▼            ▼
                          PARTIALLY_RECEIVED  RECEIVED
                                   │            │
                                   │            │
                                   └────┬───────┘
                                        │
                                        │ Convert to Bill
                                        ▼
                                    CLOSED ◄─── Terminal State
                                           (Cannot modify)

CANCELLED ◄─── Can cancel from any state (except CLOSED)
(Terminal)     Cancelled POs cannot be converted to bills
```

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                    DATA FLOW: PO → BILL                              │
└─────────────────────────────────────────────────────────────────────┘

Purchase Order                           Bill
┌──────────────────┐                    ┌──────────────────┐
│ poNumber         │ ──reference──────→ │ reference        │
│ supplierId       │ ──────────────────→│ supplierId       │
│ storeId          │ ──────────────────→│ storeId          │
│                  │                    │ billNumber       │← Generated
│                  │                    │ billDate         │← Today/Custom
│                  │                    │ dueDate          │← Optional
│                  │                    │                  │
│ Items[]          │                    │ Items[]          │
│ ├─ productId     │ ──────────────────→│ ├─ productId    │
│ ├─ description   │ ──────────────────→│ ├─ description  │
│ ├─ quantity      │                    │ ├─ quantity     │← receivedQty
│ ├─ receivedQty   │ ──────────────────→│ │               │
│ ├─ unitPrice     │ ──────────────────→│ ├─ unitPrice    │
│ ├─ subtotal      │ ─(recalculated)───→│ ├─ subtotal     │
│ ├─ taxAmount     │ ─(recalculated)───→│ ├─ taxAmount    │
│ └─ Taxes[]       │ ──────────────────→│ └─ Taxes[]      │
│    ├─ taxId      │                    │    ├─ taxId     │
│    ├─ taxName    │                    │    ├─ taxName   │
│    ├─ taxRate    │                    │    ├─ taxRate   │
│    └─ taxAmount  │                    │    └─ taxAmount │
│                  │                    │                  │
│ subtotal         │ ─(recalculated)───→│ subtotal         │
│ taxAmount        │ ─(recalculated)───→│ taxAmount        │
│ total            │ ─(recalculated)───→│ total            │
│                  │                    │ balanceDue       │← = total
│                  │                    │ paidAmount       │← 0
│                  │                    │                  │
│ status           │                    │ status           │← RECEIVED
│                  │                    │ paymentStatus    │← UNPAID
│                  │                    │                  │
│ notes            │                    │ notes            │← + conversion note
└──────────────────┘                    └──────────────────┘
         │                                       │
         │ After Conversion                      │
         ▼                                       │
┌──────────────────┐                            │
│ status: CLOSED   │                            │
│ notes: + bill #  │                            │
└──────────────────┘                            │
                                                 ▼
                                        Ready for Payment
```

## Error Handling Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                      ERROR SCENARIOS                                 │
└─────────────────────────────────────────────────────────────────────┘

Convert to Bill Attempt
         │
         ▼
    ┌────────────────┐
    │ Check PO Status│
    └────┬───────────┘
         │
    ┌────┴─────┬──────────┬───────────┬──────────────┐
    │          │          │           │              │
    ▼          ▼          ▼           ▼              ▼
  DRAFT    CANCELLED   CLOSED   NO RECEIVED    CONFIRMED
    │          │          │       ITEMS            │
    ▼          ▼          ▼           ▼            ▼
  [400]    [400]      [400]       [400]        [✓]
  Submit   Cannot     Already    Receive      Convert
  first    convert    converted   items      proceeds
                                  first

Success Flow:
CONFIRMED/RECEIVED → Validate → Create Bill → Update PO → [201] Success

All Errors Show:
  • Toast notification with error message
  • Stay on PO detail page
  • Button re-enabled (if was converting)
```

## Summary

The Purchase Order to Bill conversion is a **complete, production-ready feature** with:

✅ **Robust API** - Handles all edge cases and validations
✅ **Enhanced UI** - Confirmation dialogs with clear warnings
✅ **Smart Logic** - Uses received quantities, prevents duplicates
✅ **Auto Calculations** - All totals and taxes computed correctly
✅ **Audit Trail** - Full tracking of conversions
✅ **Error Handling** - Clear messages for all error cases
✅ **Permission Control** - Proper RBAC integration
✅ **Data Integrity** - Transaction-based, all-or-nothing

**Ready to use in production!** 🚀

---

**Last Updated:** December 7, 2025
