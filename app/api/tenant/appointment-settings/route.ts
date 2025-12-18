import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/appointment-settings - Get appointment settings
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const storeId = searchParams.get("storeId")
    if (!storeId) {
      return NextResponse.json({ error: "Store ID is required" }, { status: 400 })
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Fetch settings
    const settings = await prisma.appointmentSettings.findUnique({
      where: {
        storeId,
      },
    })

    if (!settings) {
      return NextResponse.json({ error: "Settings not found" }, { status: 404 })
    }

    return NextResponse.json({ settings })
  } catch (error) {
    console.error("Error fetching appointment settings:", error)
    return NextResponse.json(
      { error: "Failed to fetch appointment settings" },
      { status: 500 }
    )
  }
}

// POST /api/tenant/appointment-settings - Create appointment settings
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = (session.user as any).tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const body = await request.json()
    const {
      storeId,
      allowOnlineBooking,
      advanceBookingDays,
      minAdvanceBookingHours,
      maxDailyAppointments,
      slotInterval,
      startTime,
      endTime,
      workingDays,
      allowDoubleBooking,
      autoConfirm,
      sendReminderEmail,
      sendReminderSMS,
      reminderHoursBefore,
      allowCancellation,
      cancellationHoursBefore,
      chargeNoShowFee,
      noShowFeePercentage,
    } = body

    // Validate required fields
    if (!storeId) {
      return NextResponse.json(
        { error: "Store ID is required" },
        { status: 400 }
      )
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Create settings
    const settings = await prisma.appointmentSettings.create({
      data: {
        storeId,
        allowOnlineBooking: allowOnlineBooking !== false,
        advanceBookingDays: parseInt(advanceBookingDays) || 30,
        minAdvanceBookingHours: parseInt(minAdvanceBookingHours) || 2,
        maxDailyAppointments: maxDailyAppointments ? parseInt(maxDailyAppointments) : null,
        slotInterval: parseInt(slotInterval) || 30,
        startTime: startTime || "09:00",
        endTime: endTime || "17:00",
        workingDays: workingDays || "1,2,3,4,5",
        allowDoubleBooking: allowDoubleBooking === true,
        autoConfirm: autoConfirm === true,
        sendReminderEmail: sendReminderEmail !== false,
        sendReminderSMS: sendReminderSMS === true,
        reminderHoursBefore: parseInt(reminderHoursBefore) || 24,
        allowCancellation: allowCancellation !== false,
        cancellationHoursBefore: parseInt(cancellationHoursBefore) || 24,
        chargeNoShowFee: chargeNoShowFee === true,
        noShowFeePercentage: parseFloat(noShowFeePercentage) || 0,
      },
    })

    return NextResponse.json({ settings }, { status: 201 })
  } catch (error) {
    console.error("Error creating appointment settings:", error)
    return NextResponse.json(
      { error: "Failed to create appointment settings" },
      { status: 500 }
    )
  }
}

// PATCH /api/tenant/appointment-settings - Update appointment settings
export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = (session.user as any).tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    const body = await request.json()
    const {
      storeId,
      allowOnlineBooking,
      advanceBookingDays,
      minAdvanceBookingHours,
      maxDailyAppointments,
      slotInterval,
      startTime,
      endTime,
      workingDays,
      allowDoubleBooking,
      autoConfirm,
      sendReminderEmail,
      sendReminderSMS,
      reminderHoursBefore,
      allowCancellation,
      cancellationHoursBefore,
      chargeNoShowFee,
      noShowFeePercentage,
    } = body

    // Validate required fields
    if (!storeId) {
      return NextResponse.json(
        { error: "Store ID is required" },
        { status: 400 }
      )
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Update settings
    const settings = await prisma.appointmentSettings.update({
      where: {
        storeId,
      },
      data: {
        allowOnlineBooking: allowOnlineBooking !== false,
        advanceBookingDays: parseInt(advanceBookingDays) || 30,
        minAdvanceBookingHours: parseInt(minAdvanceBookingHours) || 2,
        maxDailyAppointments: maxDailyAppointments ? parseInt(maxDailyAppointments) : null,
        slotInterval: parseInt(slotInterval) || 30,
        startTime: startTime || "09:00",
        endTime: endTime || "17:00",
        workingDays: workingDays || "1,2,3,4,5",
        allowDoubleBooking: allowDoubleBooking === true,
        autoConfirm: autoConfirm === true,
        sendReminderEmail: sendReminderEmail !== false,
        sendReminderSMS: sendReminderSMS === true,
        reminderHoursBefore: parseInt(reminderHoursBefore) || 24,
        allowCancellation: allowCancellation !== false,
        cancellationHoursBefore: parseInt(cancellationHoursBefore) || 24,
        chargeNoShowFee: chargeNoShowFee === true,
        noShowFeePercentage: parseFloat(noShowFeePercentage) || 0,
      },
    })

    return NextResponse.json({ settings })
  } catch (error) {
    console.error("Error updating appointment settings:", error)
    return NextResponse.json(
      { error: "Failed to update appointment settings" },
      { status: 500 }
    )
  }
}
