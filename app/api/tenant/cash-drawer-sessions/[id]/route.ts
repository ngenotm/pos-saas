import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get a specific cash drawer session by ID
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

    // Get the session with full details
    const drawerSession = await tenantDb.cashDrawerSession.findUnique({
      where: { id },
      include: {
        store: {
          select: {
            id: true,
            name: true,
          },
        },
        posDevice: {
          select: {
            id: true,
            deviceCode: true,
            deviceName: true,
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        actions: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    })

    if (!drawerSession) {
      return NextResponse.json(
        { error: "Cash drawer session not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: drawerSession,
    })
  } catch (error: any) {
    console.error("[Cash Drawer Session] GET error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch cash drawer session" },
      { status: 500 }
    )
  }
}

// PATCH - Update/close a cash drawer session
export async function PATCH(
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
      closingFloat, 
      action, 
      notes,
      employeeId, // For close action
    } = body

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

    // Get existing session
    const existingSession = await tenantDb.cashDrawerSession.findUnique({
      where: { id },
    })

    if (!existingSession) {
      return NextResponse.json(
        { error: "Cash drawer session not found" },
        { status: 404 }
      )
    }

    // Handle close action
    if (action === 'close') {
      if (closingFloat === undefined) {
        return NextResponse.json(
          { error: "closingFloat is required to close session" },
          { status: 400 }
        )
      }

      if (!existingSession.isOpen) {
        return NextResponse.json(
          { error: "Cash drawer session is already closed" },
          { status: 400 }
        )
      }

      // Calculate expected float
      const expectedFloat = 
        parseFloat(existingSession.openingFloat.toString()) +
        parseFloat(existingSession.totalCashSales.toString()) +
        parseFloat(existingSession.totalCashIn.toString()) -
        parseFloat(existingSession.totalCashOut.toString()) -
        parseFloat(existingSession.totalRefunds.toString())

      // Calculate variance
      const cashVariance = closingFloat - expectedFloat

      // Update session
      const updatedSession = await tenantDb.cashDrawerSession.update({
        where: { id },
        data: {
          closingFloat,
          expectedFloat,
          cashVariance,
          isOpen: false,
          closedAt: new Date(),
          notes: notes || existingSession.notes,
        },
        include: {
          store: {
            select: {
              id: true,
              name: true,
            },
          },
          posDevice: {
            select: {
              id: true,
              deviceCode: true,
              deviceName: true,
            },
          },
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          actions: {
            orderBy: {
              createdAt: 'desc',
            },
          },
        },
      })

      // Create close action
      await tenantDb.cashDrawerAction.create({
        data: {
          cashDrawerSessionId: id,
          actionType: 'CLOSE_SHIFT',
          amount: closingFloat,
          performedBy: employeeId || existingSession.employeeId,
          notes: notes || 'Closing shift',
        },
      })

      return NextResponse.json({
        success: true,
        data: updatedSession,
        message: "Cash drawer session closed successfully",
        variance: cashVariance,
      })
    }

    // Handle general updates (only for open sessions)
    if (!existingSession.isOpen) {
      return NextResponse.json(
        { error: "Cannot update closed cash drawer session" },
        { status: 400 }
      )
    }

    const updateData: any = {}
    
    if (notes !== undefined) {
      updateData.notes = notes
    }

    const updatedSession = await tenantDb.cashDrawerSession.update({
      where: { id },
      data: updateData,
      include: {
        store: {
          select: {
            id: true,
            name: true,
          },
        },
        posDevice: {
          select: {
            id: true,
            deviceCode: true,
            deviceName: true,
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        actions: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: updatedSession,
      message: "Cash drawer session updated successfully",
    })
  } catch (error: any) {
    console.error("[Cash Drawer Session] PATCH error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update cash drawer session" },
      { status: 500 }
    )
  }
}

// DELETE - Delete a cash drawer session (soft delete or hard delete)
export async function DELETE(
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

    // Check if session exists
    const existingSession = await tenantDb.cashDrawerSession.findUnique({
      where: { id },
      include: {
        actions: true,
      },
    })

    if (!existingSession) {
      return NextResponse.json(
        { error: "Cash drawer session not found" },
        { status: 404 }
      )
    }

    // Prevent deletion of open sessions
    if (existingSession.isOpen) {
      return NextResponse.json(
        { error: "Cannot delete an open cash drawer session. Close it first." },
        { status: 400 }
      )
    }

    // Delete the session (cascade will delete actions)
    await tenantDb.cashDrawerSession.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: "Cash drawer session deleted successfully",
    })
  } catch (error: any) {
    console.error("[Cash Drawer Session] DELETE error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete cash drawer session" },
      { status: 500 }
    )
  }
}
