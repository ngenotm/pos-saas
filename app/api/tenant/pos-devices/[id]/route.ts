import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get single POS device
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    const device = await tenantDb.posDevice.findUnique({
      where: { id: (await params).id },
      include: {
        store: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!device) {
      return NextResponse.json(
        { error: "POS device not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(device)
  } catch (error: any) {
    console.error("Error fetching POS device:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch POS device" },
      { status: 500 }
    )
  }
}

// PATCH - Update POS device
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await req.json()
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if device exists
    const existingDevice = await tenantDb.posDevice.findUnique({
      where: { id: (await params).id },
    })

    if (!existingDevice) {
      return NextResponse.json(
        { error: "POS device not found" },
        { status: 404 }
      )
    }

    // If updating device code, check uniqueness
    if (body.deviceCode && body.deviceCode !== existingDevice.deviceCode) {
      const codeExists = await tenantDb.posDevice.findUnique({
        where: { deviceCode: body.deviceCode },
      })

      if (codeExists) {
        return NextResponse.json(
          { error: "Device code already exists" },
          { status: 400 }
        )
      }
    }

    // Update device
    const device = await tenantDb.posDevice.update({
      where: { id: (await params).id },
      data: {
        deviceName: body.deviceName,
        deviceCode: body.deviceCode,
        deviceType: body.deviceType,
        macAddress: body.macAddress,
        ipAddress: body.ipAddress,
        allowedUserIds: body.allowedUserIds,
        allowPayment: body.allowPayment,
        allowRefund: body.allowRefund,
        allowDiscount: body.allowDiscount,
        allowVoid: body.allowVoid,
        requirePin: body.requirePin,
        pin: body.pin,
        isActive: body.isActive,
        notes: body.notes,
        updatedAt: new Date(),
      },
      include: {
        store: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return NextResponse.json(device)
  } catch (error: any) {
    console.error("Error updating POS device:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update POS device" },
      { status: 500 }
    )
  }
}

// DELETE - Delete POS device
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if device exists
    const existingDevice = await tenantDb.posDevice.findUnique({
      where: { id: (await params).id },
    })

    if (!existingDevice) {
      return NextResponse.json(
        { error: "POS device not found" },
        { status: 404 }
      )
    }

    // Delete device
    await tenantDb.posDevice.delete({
      where: { id: (await params).id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting POS device:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete POS device" },
      { status: 500 }
    )
  }
}
