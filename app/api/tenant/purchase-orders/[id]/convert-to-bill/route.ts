import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// POST - Convert purchase order to bill
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const tenantId = body.tenantId || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Get purchase order with all details
    const purchaseOrder = await tenantDb.purchaseOrder.findUnique({
      where: { id: (await params).id },
      include: {
        items: {
          include: {
            taxes: true
          }
        }
      }
    })

    if (!purchaseOrder) {
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
    }

    // Check if PO is in a valid state for conversion
    if (purchaseOrder.status === 'DRAFT') {
      return NextResponse.json(
        { error: "Cannot convert DRAFT purchase order to bill. Please submit it first." },
        { status: 400 }
      )
    }

    if (purchaseOrder.status === 'CANCELLED') {
      return NextResponse.json(
        { error: "Cannot convert CANCELLED purchase order to bill" },
        { status: 400 }
      )
    }

    if (purchaseOrder.status === 'CLOSED') {
      return NextResponse.json(
        { error: "Purchase order is already closed" },
        { status: 400 }
      )
    }

    // Check if using received quantities
    const useReceivedQty = body.useReceivedQuantities !== false // default to true
    
    // Filter items based on whether we're using received quantities
    const billItems = useReceivedQty
      ? purchaseOrder.items.filter(item => Number(item.receivedQty) > 0)
      : purchaseOrder.items

    if (billItems.length === 0) {
      return NextResponse.json(
        { error: "No items to convert to bill. Please receive items first." },
        { status: 400 }
      )
    }

    // Calculate bill totals
    let billSubtotal = 0
    let billTaxAmount = 0
    let billTotal = 0

    const billItemsData = billItems.map(poItem => {
      const quantity = useReceivedQty ? Number(poItem.receivedQty) : Number(poItem.quantity)
      const unitPrice = Number(poItem.unitPrice)
      const subtotal = quantity * unitPrice

      // Calculate taxes for this item
      let itemTaxAmount = 0
      const taxesData = poItem.taxes.map(tax => {
        const taxAmount = (subtotal * Number(tax.taxRate)) / 100
        itemTaxAmount += taxAmount
        
        return {
          taxId: tax.taxId,
          taxName: tax.taxName,
          taxRate: tax.taxRate,
          taxType: tax.taxType,
          taxAmount: taxAmount,
        }
      })

      const itemTotal = subtotal + itemTaxAmount

      billSubtotal += subtotal
      billTaxAmount += itemTaxAmount
      billTotal += itemTotal

      return {
        productId: poItem.productId,
        description: poItem.description,
        quantity: quantity,
        unitPrice: unitPrice,
        subtotal: subtotal,
        taxAmount: itemTaxAmount,
        total: itemTotal,
        taxes: taxesData,
      }
    })

    // Generate bill number
    const year = new Date().getFullYear()
    const lastBill = await tenantDb.bill.findFirst({
      where: {
        storeId: purchaseOrder.storeId,
        billNumber: {
          startsWith: `BILL-${year}-`
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    let billNumber = `BILL-${year}-0001`
    if (lastBill) {
      const lastNumber = parseInt(lastBill.billNumber.split('-')[2])
      const nextNumber = (lastNumber + 1).toString().padStart(4, '0')
      billNumber = `BILL-${year}-${nextNumber}`
    }

    // Create bill from PO
    const bill = await tenantDb.bill.create({
      data: {
        billNumber,
        supplierId: purchaseOrder.supplierId,
        storeId: purchaseOrder.storeId,
        billDate: body.billDate ? new Date(body.billDate) : new Date(),
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        reference: body.reference || `PO-${purchaseOrder.poNumber}`,
        subtotal: billSubtotal,
        taxAmount: billTaxAmount,
        total: billTotal,
        balanceDue: billTotal,
        paidAmount: 0,
        status: 'RECEIVED',
        paymentStatus: 'UNPAID',
        notes: body.notes || `Converted from Purchase Order ${purchaseOrder.poNumber}`,
        createdBy: session.user.id,
        items: {
          create: billItemsData.map((item: any) => ({
            productId: item.productId,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            subtotal: item.subtotal,
            taxAmount: item.taxAmount,
            total: item.total,
            taxes: {
              create: item.taxes
            }
          }))
        }
      },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          }
        },
        store: {
          select: {
            id: true,
            name: true,
          }
        },
        items: {
          include: {
            taxes: true,
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              }
            }
          }
        }
      }
    })

    // Update purchase order status to CLOSED
    await tenantDb.purchaseOrder.update({
      where: { id: (await params).id },
      data: {
        status: 'CLOSED',
        notes: `${purchaseOrder.notes || ''}\n[${new Date().toISOString()}] Converted to Bill ${billNumber}`.trim()
      }
    })

    return NextResponse.json({
      bill,
      message: `Successfully converted purchase order ${purchaseOrder.poNumber} to bill ${billNumber}`,
    }, { status: 201 })

  } catch (error) {
    console.error("Error converting purchase order to bill:", error)
    return NextResponse.json(
      { error: "Failed to convert purchase order to bill" },
      { status: 500 }
    )
  }
}
