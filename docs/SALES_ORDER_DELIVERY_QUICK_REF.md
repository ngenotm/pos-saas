# Sales Order Delivery - Quick Reference

## How to Deliver Items

### Step 1: Navigate to Sales Order
1. Go to **Dashboard** → **Sales Orders**
2. Click on the sales order you want to deliver

### Step 2: Check Status
The "Deliver Items" button is available when the order status is:
- ✅ CONFIRMED
- ✅ PROCESSING
- ✅ PARTIALLY_DELIVERED

### Step 3: Click Deliver Items
Click the **"Deliver Items"** button (truck icon)

### Step 4: Review Items
The delivery page shows:
- **Ordered**: Total quantity ordered
- **Already Delivered**: Previously delivered quantity
- **Remaining**: Still needs to be delivered
- **Available Stock**: Current stock level
- **Deliver Now**: Input field for this delivery

### Step 5: Enter Quantities
You can:
- **Manually enter** quantities in the "Deliver Now" column
- Click **"Deliver All Available"** to auto-fill with available stock
- Click **"Clear All"** to reset all quantities to zero

### Step 6: Record Delivery
Click **"Record Delivery"** to save

## What Happens Behind the Scenes

1. ✅ Sales order item's `deliveredQty` is updated
2. ✅ Inventory transaction is created (type: OUT)
3. ✅ Product/variant stock is decreased
4. ✅ Sales order status is updated:
   - → **DELIVERED** if all items fully delivered
   - → **PARTIALLY_DELIVERED** if partially delivered
   - → **PROCESSING** if first delivery from CONFIRMED
5. ✅ Delivery date is recorded when fully delivered

## Important Notes

⚠️ **Stock Check**: You can only deliver up to the available stock
⚠️ **Cannot Over-Deliver**: Cannot deliver more than ordered
⚠️ **Multiple Deliveries**: You can deliver in multiple batches
⚠️ **No Undo**: Delivery cannot be undone (contact support if needed)

## Status Flow

```
DRAFT
  ↓ (confirm order)
CONFIRMED
  ↓ (first delivery)
PROCESSING
  ↓ (partial delivery)
PARTIALLY_DELIVERED
  ↓ (all items delivered)
DELIVERED
  ↓ (generate invoice)
INVOICED
```

## Inventory Transaction Details

Each delivery creates a transaction record:
- **Type**: OUT (stock leaving)
- **Quantity**: Amount delivered
- **Reference**: Sales order number
- **Reason**: "Sales order delivered"
- **Previous Stock**: Stock before delivery
- **New Stock**: Stock after delivery

## Comparison: PO Receipt vs SO Delivery

| | Purchase Order | Sales Order |
|---|---|---|
| **Action** | Receive Items | Deliver Items |
| **Stock** | Increases (+) | Decreases (-) |
| **Transaction** | IN | OUT |
| **Field** | receivedQty | deliveredQty |
| **Button** | 📦 Receive Items | 🚚 Deliver Items |

## Common Scenarios

### Scenario 1: Full Delivery
- Customer orders 100 units
- You have 100 units in stock
- Click "Deliver All Available"
- Status → DELIVERED

### Scenario 2: Partial Delivery (Insufficient Stock)
- Customer orders 100 units
- You have 60 units in stock
- Click "Deliver All Available" → fills 60
- Status → PARTIALLY_DELIVERED
- When more stock arrives, deliver remaining 40

### Scenario 3: Split Delivery (By Choice)
- Customer orders 100 units
- You have 100 units in stock
- Choose to deliver 50 now, 50 later
- Enter 50 in "Deliver Now"
- Status → PARTIALLY_DELIVERED
- Later, deliver remaining 50

### Scenario 4: Backorder
- Customer orders 100 units
- You have 0 units in stock
- Cannot deliver yet (button disabled or shows 0 available)
- Wait for stock to arrive
- Then deliver when available

## Troubleshooting

### Q: "Deliver Items" button is not showing
**A:** Check the order status. Button only shows for CONFIRMED, PROCESSING, or PARTIALLY_DELIVERED orders.

### Q: Cannot deliver full quantity
**A:** Check available stock. You can only deliver up to the stock level. Consider partial delivery.

### Q: Error: "Insufficient stock"
**A:** The stock level changed between page load and submission. Refresh page and try again with available stock.

### Q: Need to undo a delivery
**A:** Deliveries cannot be undone automatically. Contact system administrator for manual reversal.

### Q: Stock shows 0 but items exist
**A:** Stock may not be properly tracked. Check:
1. Product stock tracking enabled
2. Stock received from purchase orders
3. Inventory transactions for accuracy

## Tips

💡 **Check Stock First**: Always verify available stock before promising delivery
💡 **Partial Deliveries**: Better to deliver what you can than delay entire order
💡 **Track Progress**: Use the delivery progress bar on order detail page
💡 **Update Customer**: Inform customers about partial deliveries
💡 **Restock Alerts**: Set up low stock alerts to prevent delivery delays

## Related Documentation

- [SALES_ORDER_DELIVERY_IMPLEMENTATION.md](./SALES_ORDER_DELIVERY_IMPLEMENTATION.md) - Full technical documentation
- [INVENTORY_MANAGEMENT.md](./INVENTORY_MANAGEMENT.md) - Inventory system overview
- [PURCHASE_ORDER_RECEIPT.md](./PURCHASE_ORDER_RECEIPT.md) - Similar process for receiving
