import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// PUT - Clock out (update attendance record)
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id || !session.user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const attendanceId = (await params).id
    const body = await req.json()
    const { clockOut, status, notes, approvedBy } = body

    const tenantDb = await getTenantClient(session.user.id, session.user.tenantId)

    // Get current attendance record
    const attendance = await tenantDb.employeeAttendance.findUnique({
      where: { id: attendanceId }
    })

    if (!attendance) {
      return NextResponse.json(
        { error: "Attendance record not found" },
        { status: 404 }
      )
    }

    if (attendance.clockOut) {
      return NextResponse.json(
        { error: "Already clocked out" },
        { status: 400 }
      )
    }

    const clockOutTime = clockOut ? new Date(clockOut) : new Date()

    // Calculate work hours
    const clockInTime = new Date(attendance.clockIn)
    const workHoursMs = clockOutTime.getTime() - clockInTime.getTime()
    const workHours = parseFloat((workHoursMs / (1000 * 60 * 60)).toFixed(2))

    // Update attendance record
    const updatedAttendance = await tenantDb.employeeAttendance.update({
      where: { id: attendanceId },
      data: {
        clockOut: clockOutTime,
        workHours,
        status: status || attendance.status,
        notes: notes || attendance.notes,
        approvedBy: approvedBy || attendance.approvedBy,
      },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          }
        },
        store: {
          select: {
            id: true,
            name: true,
          }
        }
      }
    })

    return NextResponse.json({
      success: true,
      attendance: updatedAttendance,
      message: "Clocked out successfully"
    })
  } catch (error) {
    console.error("Error clocking out:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// PATCH - Update attendance (for admin corrections)
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id || !session.user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const attendanceId = (await params).id
    const body = await req.json()
    const { clockIn, clockOut, status, notes, approvedBy } = body

    const tenantDb = await getTenantClient(session.user.id, session.user.tenantId)

    // Get current attendance record
    const attendance = await tenantDb.employeeAttendance.findUnique({
      where: { id: attendanceId }
    })

    if (!attendance) {
      return NextResponse.json(
        { error: "Attendance record not found" },
        { status: 404 }
      )
    }

    // Calculate work hours if both times provided
    let workHours = attendance.workHours
    const newClockIn = clockIn ? new Date(clockIn) : new Date(attendance.clockIn)
    const newClockOut = clockOut ? new Date(clockOut) : attendance.clockOut ? new Date(attendance.clockOut) : null

    if (newClockOut) {
      const workHoursMs = newClockOut.getTime() - newClockIn.getTime()
      // @ts-ignore
      workHours = new tenantDb.Prisma.Decimal((workHoursMs / (1000 * 60 * 60)).toFixed(2))
    }

    // Update attendance record
    const updatedAttendance = await tenantDb.employeeAttendance.update({
      where: { id: attendanceId },
      data: {
        clockIn: newClockIn,
        clockOut: newClockOut,
        workHours,
        status: status || attendance.status,
        notes: notes !== undefined ? notes : attendance.notes,
        approvedBy: approvedBy !== undefined ? approvedBy : attendance.approvedBy,
      },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          }
        },
        store: {
          select: {
            id: true,
            name: true,
          }
        }
      }
    })

    return NextResponse.json({
      success: true,
      attendance: updatedAttendance,
      message: "Attendance updated successfully"
    })
  } catch (error) {
    console.error("Error updating attendance:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// DELETE - Delete attendance record
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id || !session.user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has permission (only OWNER/ADMIN can delete)
    if (session.user.tenantRole !== "OWNER" && session.user.tenantRole !== "ADMIN") {
      return NextResponse.json(
        { error: "Insufficient permissions" },
        { status: 403 }
      )
    }

    const attendanceId = (await params).id
    const tenantDb = await getTenantClient(session.user.id, session.user.tenantId)

    // Check if attendance exists
    const attendance = await tenantDb.employeeAttendance.findUnique({
      where: { id: attendanceId }
    })

    if (!attendance) {
      return NextResponse.json(
        { error: "Attendance record not found" },
        { status: 404 }
      )
    }

    // Delete attendance record
    await tenantDb.employeeAttendance.delete({
      where: { id: attendanceId }
    })

    return NextResponse.json({
      success: true,
      message: "Attendance record deleted successfully"
    })
  } catch (error) {
    console.error("Error deleting attendance:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
