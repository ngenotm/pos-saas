import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get all actions for a specific cash drawer session
export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { id } = params
    const { searchParams } = new URL(req.url)
    const actionType = searchParams.get("actionType") || ""

    // Get tenant from session
    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Verify session exists
    const drawerSession = await tenantDb.cashDrawerSession.findUnique({
      where: { id },
    })

    if (!drawerSession) {
      return NextResponse.json(
        { error: "Cash drawer session not found" },
        { status: 404 }
      )
    }

    // Build where clause
    const where: any = {
      cashDrawerSessionId: id,
    }

    if (actionType) {
      where.actionType = actionType
    }

    // Get actions
    const actions = await tenantDb.cashDrawerAction.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({
      success: true,
      data: actions,
    })
  } catch (error: any) {
    console.error("[Cash Drawer Actions] GET error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch cash drawer actions" },
      { status: 500 }
    )
  }
}

// POST - Add a cash drawer action to a session
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { id } = params
    const body = await req.json()
    const { 
      actionType, 
      amount, 
      orderId, 
      paymentId, 
      reason, 
      notes, 
      performedBy 
    } = body

    // Validation
    if (!actionType || amount === undefined || !performedBy) {
      return NextResponse.json(
        { error: "Missing required fields: actionType, amount, performedBy" },
        { status: 400 }
      )
    }

    // Validate action type
    const validActionTypes = ['OPEN_SHIFT', 'CLOSE_SHIFT', 'CASH_IN', 'CASH_OUT', 'PAYOUT', 'SALE', 'REFUND']
    if (!validActionTypes.includes(actionType)) {
      return NextResponse.json(
        { error: `Invalid actionType. Must be one of: ${validActionTypes.join(', ')}` },
        { status: 400 }
      )
    }

    // Get tenant from session
    const tenantId = session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Verify session exists and is open
    const drawerSession = await tenantDb.cashDrawerSession.findUnique({
      where: { id },
    })

    if (!drawerSession) {
      return NextResponse.json(
        { error: "Cash drawer session not found" },
        { status: 404 }
      )
    }

    if (!drawerSession.isOpen) {
      return NextResponse.json(
        { error: "Cannot add action to closed cash drawer session" },
        { status: 400 }
      )
    }

    // Create the action
    const action = await tenantDb.cashDrawerAction.create({
      data: {
        cashDrawerSessionId: id,
        actionType,
        amount,
        orderId: orderId || null,
        paymentId: paymentId || null,
        reason,
        notes,
        performedBy,
      },
    })

    // Update session totals based on action type
    const updateData: any = {}
    const amountValue = parseFloat(amount.toString())

    switch (actionType) {
      case 'CASH_IN':
        updateData.totalCashIn = {
          increment: amountValue,
        }
        break
      case 'CASH_OUT':
      case 'PAYOUT':
        updateData.totalCashOut = {
          increment: amountValue,
        }
        break
      case 'SALE':
        updateData.totalCashSales = {
          increment: amountValue,
        }
        break
      case 'REFUND':
        updateData.totalRefunds = {
          increment: amountValue,
        }
        break
    }

    // Update session if needed
    if (Object.keys(updateData).length > 0) {
      await tenantDb.cashDrawerSession.update({
        where: { id },
        data: updateData,
      })
    }

    return NextResponse.json({
      success: true,
      data: action,
      message: "Cash drawer action recorded successfully",
    })
  } catch (error: any) {
    console.error("[Cash Drawer Actions] POST error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create cash drawer action" },
      { status: 500 }
    )
  }
}
