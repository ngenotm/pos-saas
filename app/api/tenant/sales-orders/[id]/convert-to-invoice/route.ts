import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// POST - Convert sales order to invoice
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

    // Get sales order with all details
    const salesOrder = await tenantDb.salesOrder.findUnique({
      where: { id: (await params).id },
      include: {
        customer: true,
        store: true,
        items: {
          include: {
            taxes: true
          }
        }
      }
    })

    if (!salesOrder) {
      return NextResponse.json({ error: "Sales order not found" }, { status: 404 })
    }

    // Check if SO is in a valid state for conversion
    if (salesOrder.status === 'DRAFT') {
      return NextResponse.json(
        { error: "Cannot create invoice from DRAFT sales order. Please confirm it first." },
        { status: 400 }
      )
    }

    if (salesOrder.status === 'CANCELLED') {
      return NextResponse.json(
        { error: "Cannot create invoice from CANCELLED sales order" },
        { status: 400 }
      )
    }

    // Note: We allow creating invoices from CLOSED orders
    // This allows multiple invoices or re-invoicing if needed

    // Check if using delivered quantities
    const useDeliveredQty = body.useDeliveredQuantities !== false // default to true
    
    // Filter items based on whether we're using delivered quantities
    const invoiceItems = useDeliveredQty
      ? salesOrder.items.filter(item => Number(item.deliveredQty) > 0)
      : salesOrder.items

    if (invoiceItems.length === 0) {
      return NextResponse.json(
        { error: "No items to convert to invoice. Please deliver items first." },
        { status: 400 }
      )
    }

    // Calculate invoice totals
    let invoiceSubtotal = 0
    let invoiceTaxAmount = 0
    let invoiceTotal = 0

    const invoiceItemsData = invoiceItems.map((soItem, index) => {
      const quantity = useDeliveredQty ? Number(soItem.deliveredQty) : Number(soItem.quantity)
      const unitPrice = Number(soItem.unitPrice)
      const subtotal = quantity * unitPrice

      // Calculate taxes for this item
      let itemTaxAmount = 0
      const taxesData = soItem.taxes.map(tax => {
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

      invoiceSubtotal += subtotal
      invoiceTaxAmount += itemTaxAmount
      invoiceTotal += itemTotal

      return {
        productId: soItem.productId,
        variantCombinationId: soItem.variantCombinationId,
        description: soItem.description,
        sku: soItem.variantCombinationId 
          ? null // SKU will be populated from variant relation
          : null, // SKU will be populated from product relation
        quantity: quantity,
        unitPrice: unitPrice,
        taxAmount: itemTaxAmount,
        discountAmount: 0,
        total: itemTotal,
        lineNumber: index + 1,
        taxes: taxesData,
      }
    })

    // Generate invoice number
    const year = new Date().getFullYear()
    const lastInvoice = await tenantDb.invoice.findFirst({
      where: {
        storeId: salesOrder.storeId,
        invoiceNumber: {
          startsWith: `INV-${year}-`
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    let invoiceNumber = `INV-${year}-0001`
    if (lastInvoice) {
      const lastNumber = parseInt(lastInvoice.invoiceNumber.split('-')[2])
      const nextNumber = (lastNumber + 1).toString().padStart(4, '0')
      invoiceNumber = `INV-${year}-${nextNumber}`
    }

    // Prepare billing information from customer
    const customer = salesOrder.customer
    const billTo = customer 
      ? `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || customer.email
      : null

    // Create invoice from SO
    const invoice = await tenantDb.invoice.create({
      data: {
        invoiceNumber,
        customerId: salesOrder.customerId,
        storeId: salesOrder.storeId,
        invoiceDate: body.invoiceDate ? new Date(body.invoiceDate) : new Date(),
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        
        // Billing information
        billTo: billTo,
        billToEmail: customer?.email,
        billToPhone: customer?.phone,
        billToAddress: customer?.address,
        billToCity: customer?.city,
        billToState: customer?.state,
        billToZipCode: customer?.zipCode,
        billToCountry: customer?.country,

        // Business/From information (from store)
        billFrom: salesOrder.store.name,
        billFromAddress: salesOrder.store.address,
        billFromCity: salesOrder.store.city,
        billFromState: salesOrder.store.state,
        billFromZipCode: salesOrder.store.zipCode,
        billFromCountry: salesOrder.store.country,
        billFromPhone: salesOrder.store.phone,

        // Amounts
        subtotal: invoiceSubtotal,
        taxAmount: invoiceTaxAmount,
        discountAmount: 0,
        shippingAmount: body.shippingAmount || 0,
        tipAmount: 0,
        total: invoiceTotal + (body.shippingAmount || 0),
        amountPaid: 0,
        amountDue: invoiceTotal + (body.shippingAmount || 0),
        
        // Status
        status: 'SENT',
        paymentStatus: 'UNPAID',
        
        // Additional info
        notes: body.notes || `Converted from Sales Order ${salesOrder.soNumber}`,
        terms: body.terms || null,
        footer: body.footer || null,
        
        // Metadata
        issuedBy: session.user.id,
        
        // Items
        items: {
          create: invoiceItemsData.map((item: any) => ({
            productId: item.productId,
            variantCombinationId: item.variantCombinationId,
            description: item.description,
            sku: item.sku,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            taxAmount: item.taxAmount,
            discountAmount: item.discountAmount,
            total: item.total,
            lineNumber: item.lineNumber,
            taxes: {
              create: item.taxes
            }
          }))
        }
      },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            address: true,
            city: true,
            state: true,
            zipCode: true,
            country: true,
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
            },
            variantCombination: {
              select: {
                id: true,
                sku: true,
                options: {
                  include: {
                    option: {
                      include: {
                        template: true
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    })

    // Link invoice to sales order (don't change SO status)
    await tenantDb.salesOrder.update({
      where: { id: (await params).id },
      data: {
        invoiceId: invoice.id,
        notes: `${salesOrder.notes || ''}\n[${new Date().toISOString()}] Invoice ${invoiceNumber} created from this order`.trim()
      }
    })

    return NextResponse.json({
      invoice,
      message: `Successfully created invoice ${invoiceNumber} from sales order ${salesOrder.soNumber}`,
    }, { status: 201 })

  } catch (error) {
    console.error("Error converting sales order to invoice:", error)
    return NextResponse.json(
      { error: "Failed to convert sales order to invoice" },
      { status: 500 }
    )
  }
}
