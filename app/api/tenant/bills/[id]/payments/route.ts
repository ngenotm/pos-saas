import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { createBillPaymentEntry } from "@/lib/journal-entry-helpers"
import { Prisma } from "@prisma/client-tenant"

// GET - List payments for a bill
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if bill exists
    const bill = await tenantDb.bill.findUnique({
      where: { id: (await params).id }
    })

    if (!bill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 })
    }

    // Get payments for this bill
    const payments = await tenantDb.billPayment.findMany({
      where: { billId: (await params).id },
      include: {
        paymentMethodRef: {
          select: {
            id: true,
            name: true,
          }
        }
      },
      orderBy: { paymentDate: 'desc' }
    })

    return NextResponse.json({ payments })

  } catch (error) {
    console.error("Error fetching payments:", error)
    return NextResponse.json(
      { error: "Failed to fetch payments" },
      { status: 500 }
    )
  }
}

// POST - Record a new payment for a bill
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

    // Simple validation
    const amount = parseFloat(body.amount)
    
    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: "Payment amount must be greater than 0" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if bill exists
    const bill = await tenantDb.bill.findUnique({
      where: { id: (await params).id }
    })

    if (!bill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 })
    }

    // Check if bill is already paid
    if (bill.status === 'PAID') {
      return NextResponse.json(
        { error: "Bill is already fully paid" },
        { status: 400 }
      )
    }

    // Check if bill is void
    if (bill.status === 'VOID') {
      return NextResponse.json(
        { error: "Cannot record payment for void bill" },
        { status: 400 }
      )
    }

    // Check if payment amount exceeds balance due
    const balanceDue = Number(bill.balanceDue)

    if (amount > balanceDue) {
      return NextResponse.json(
        { error: `Payment amount cannot exceed balance due (${balanceDue})` },
        { status: 400 }
      )
    }

    // Verify payment method exists if provided
    if (body.paymentMethodId) {
      const paymentMethod = await tenantDb.paymentMethod.findUnique({
        where: { id: body.paymentMethodId }
      })

      if (!paymentMethod) {
        return NextResponse.json(
          { error: "Payment method not found" },
          { status: 404 }
        )
      }
    }

    // Calculate new amounts
    const newPaidAmount = Number(bill.paidAmount) + amount
    const newBalanceDue = Number(bill.total) - newPaidAmount

    // Determine new bill status
    let newBillStatus: any = bill.status
    let newPaymentStatus: any = bill.paymentStatus

    if (newBalanceDue === 0) {
      newBillStatus = 'PAID'
      newPaymentStatus = 'PAID'
    } else if (newBalanceDue < Number(bill.total)) {
      newBillStatus = 'PARTIALLY_PAID'
      newPaymentStatus = 'PARTIALLY_PAID'
    }

    // Create payment and update bill in a transaction
    const [payment, updatedBill] = await tenantDb.$transaction([
      tenantDb.billPayment.create({
        data: {
          billId: (await params).id,
          amount: amount,
          paymentMethodId: body.paymentMethodId || null,
          paymentDate: body.paymentDate ? new Date(body.paymentDate) : new Date(),
          transactionId: body.transactionId || null,
          reference: body.reference || null,
          notes: body.notes || null,
          status: body.status || 'COMPLETED',
          createdBy: session.user.id,
        },
        include: {
          paymentMethodRef: {
            select: {
              id: true,
              name: true,
            }
          }
        }
      }),
      tenantDb.bill.update({
        where: { id: (await params).id },
        data: {
          paidAmount: newPaidAmount,
          balanceDue: newBalanceDue,
          status: newBillStatus,
          paymentStatus: newPaymentStatus,
        },
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
            }
          }
        }
      })
    ])

    // Create journal entry for bill payment
    let journalEntryInfo = null
    if (body.paymentMethodId) {
      console.log('📝 Attempting to create journal entry for bill payment...')
      console.log('Payment method ID:', body.paymentMethodId)
      console.log('Tenant ID:', tenantId)
      console.log('Bill ID:', (await params).id)
      console.log('Amount:', amount)
      
      try {
        // Get employee ID from session
        const employee = await tenantDb.employee.findFirst({
          where: { userId: session.user.id }
        })

        console.log('Employee found:', employee ? `Yes (ID: ${employee.id})` : 'No')

        if (!employee) {
          console.warn(`⚠️ No employee record found for user ${session.user.id}. Skipping journal entry.`)
          journalEntryInfo = {
            success: false,
            message: 'No employee record found for user'
          }
        } else {
          console.log('Calling createBillPaymentEntry...')
          const journalResult = await createBillPaymentEntry(
            tenantDb,
            tenantId,
            (await params).id,
            body.paymentMethodId,
            new Prisma.Decimal(amount),
            employee.id
          )

          console.log('Journal result:', journalResult)

          if (journalResult.success) {
            journalEntryInfo = {
              success: true,
              entryId: journalResult.entryId,
              message: 'Journal entry created successfully'
            }
            console.log(`✅ Created journal entry for bill payment ${updatedBill.billNumber}`)
          } else {
            // Log warning but don't fail the payment
            console.warn(`⚠️ Journal entry creation skipped for bill payment: ${journalResult.error}`)
            journalEntryInfo = {
              success: false,
              message: journalResult.error || 'Account mappings not configured'
            }
          }
        }
      } catch (error) {
        // Log error but don't fail the entire payment operation
        console.error('❌ Error creating journal entry:', error)
        console.error('Error details:', error instanceof Error ? error.stack : error)
        journalEntryInfo = {
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error creating journal entry'
        }
      }
    } else {
      console.log('ℹ️ No payment method ID provided, skipping journal entry creation')
    }

    // Transform bill to match UI expectations
    const transformedBill = {
      ...updatedBill,
      amountPaid: updatedBill.paidAmount,
      amountDue: updatedBill.balanceDue,
    }

    return NextResponse.json({
      payment,
      bill: transformedBill,
      journalEntry: journalEntryInfo,
      message: "Payment recorded successfully"
    }, { status: 201 })

  } catch (error) {
    console.error("Error recording payment:", error)
    return NextResponse.json(
      { error: "Failed to record payment" },
      { status: 500 }
    )
  }
}
