import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import crypto from "crypto"

// GET - List all POS devices for a store
export async function GET(req: Request) {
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
    const storeId = searchParams.get("storeId")
    const isActive = searchParams.get("isActive")
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}
    if (storeId) where.storeId = storeId
    if (isActive !== null && isActive !== undefined) {
      where.isActive = isActive === "true"
    }

    const devices = await tenantDb.posDevice.findMany({
      where,
      include: {
        store: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return NextResponse.json({ devices })
  } catch (error: any) {
    console.error("Error fetching POS devices:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch POS devices" },
      { status: 500 }
    )
  }
}

// POST - Create new POS device
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await req.json()
    const {
      tenantId,
      storeId,
      deviceName,
      deviceCode,
      deviceType,
      macAddress,
      ipAddress,
      allowedUserIds,
      allowPayment,
      allowRefund,
      allowDiscount,
      allowVoid,
      requirePin,
      pin,
      notes,
    } = body

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    if (!storeId) {
      return NextResponse.json(
        { error: "Store ID is required" },
        { status: 400 }
      )
    }

    if (!deviceName || !deviceCode) {
      return NextResponse.json(
        { error: "Device name and code are required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check if device code already exists
    const existingDevice = await tenantDb.posDevice.findUnique({
      where: { deviceCode },
    })

    if (existingDevice) {
      return NextResponse.json(
        { error: "Device code already exists" },
        { status: 400 }
      )
    }

    // Generate unique API key for the device
    const apiKey = `pos_${crypto.randomBytes(32).toString('hex')}`
    const apiKeyHash = crypto.createHash('sha256').update(apiKey).digest('hex')

    // Create POS device
    const device = await tenantDb.posDevice.create({
      data: {
        storeId,
        deviceName,
        deviceCode,
        deviceType: deviceType || null,
        macAddress: macAddress || null,
        ipAddress: ipAddress || null,
        apiKey,
        apiKeyHash,
        allowedUserIds: allowedUserIds || [],
        allowPayment: allowPayment !== undefined ? allowPayment : true,
        allowRefund: allowRefund !== undefined ? allowRefund : false,
        allowDiscount: allowDiscount !== undefined ? allowDiscount : true,
        allowVoid: allowVoid !== undefined ? allowVoid : false,
        requirePin: requirePin !== undefined ? requirePin : false,
        pin: pin || null,
        notes: notes || null,
        isActive: true,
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

    return NextResponse.json(device, { status: 201 })
  } catch (error: any) {
    console.error("Error creating POS device:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create POS device" },
      { status: 500 }
    )
  }
}
