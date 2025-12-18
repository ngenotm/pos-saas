import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/appointment-resources - List appointment resources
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
    const type = searchParams.get("type")
    const active = searchParams.get("active")

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}

    if (storeId) {
      where.storeId = storeId
    }

    if (type) {
      where.type = type
    }

    if (active === "true") {
      where.isActive = true
    }

    // Fetch resources
    const resources = await prisma.appointmentResource.findMany({
      where,
      orderBy: {
        name: "asc",
      },
    })

    return NextResponse.json({ resources })
  } catch (error) {
    console.error("Error fetching appointment resources:", error)
    return NextResponse.json(
      { 
        error: "Failed to fetch appointment resources",
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}

// POST /api/tenant/appointment-resources - Create appointment resource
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
      type,
      name,
      description,
      employeeId,
      defaultStartTime,
      defaultEndTime,
      isActive,
    } = body

    // Validate required fields
    if (!storeId || !type || !name) {
      return NextResponse.json(
        { error: "Missing required fields: storeId, type, name" },
        { status: 400 }
      )
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Create resource
    const resource = await prisma.appointmentResource.create({
      data: {
        storeId,
        type,
        name,
        description: description || null,
        employeeId: employeeId || null,
        defaultStartTime: defaultStartTime || null,
        defaultEndTime: defaultEndTime || null,
        isActive: isActive !== false,
      },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    return NextResponse.json({ resource }, { status: 201 })
  } catch (error) {
    console.error("Error creating appointment resource:", error)
    return NextResponse.json(
      { error: "Failed to create appointment resource" },
      { status: 500 }
    )
  }
}
