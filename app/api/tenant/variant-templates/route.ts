import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET /api/tenant/variant-templates - List all variant templates with their options
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "20")
    const search = searchParams.get("search") || ""
    const isActive = searchParams.get("isActive")

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}
    
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ]
    }

    if (isActive !== null && isActive !== undefined && isActive !== "") {
      where.isActive = isActive === "true"
    }

    // Get total count
    const total = await tenantDb.variantTemplate.count({ where })

    // Get paginated templates with options
    const templates = await tenantDb.variantTemplate.findMany({
      where,
      include: {
        options: {
          orderBy: {
            displayOrder: "asc",
          },
        },
      },
      orderBy: {
        displayOrder: "asc",
      },
      skip: (page - 1) * limit,
      take: limit,
    })

    const totalPages = Math.ceil(total / limit)

    return NextResponse.json({
      templates,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    })
  } catch (error) {
    console.error("Error fetching variant templates:", error)
    return NextResponse.json(
      { error: "Failed to fetch variant templates" },
      { status: 500 }
    )
  }
}

// POST /api/tenant/variant-templates - Create a new variant template with options
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { tenantId, name, description, isActive, displayOrder, options } = body

    const actualTenantId = tenantId || session.user.tenantId

    if (!actualTenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    if (!name?.trim()) {
      return NextResponse.json(
        { error: "Template name is required" },
        { status: 400 }
      )
    }

    if (!options || !Array.isArray(options) || options.length === 0) {
      return NextResponse.json(
        { error: "At least one option is required" },
        { status: 400 }
      )
    }

    const tenantDb = await getTenantClient(session.user.id, actualTenantId)

    // Create template with options
    const template = await tenantDb.variantTemplate.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        isActive: isActive !== false,
        displayOrder: displayOrder || 0,
        options: {
          create: options.map((option: any, index: number) => ({
            value: option.value.trim(),
            displayOrder: option.displayOrder ?? index,
            isActive: option.isActive !== false,
          })),
        },
      },
      include: {
        options: {
          orderBy: {
            displayOrder: "asc",
          },
        },
      },
    })

    return NextResponse.json(template, { status: 201 })
  } catch (error) {
    console.error("Error creating variant template:", error)
    return NextResponse.json(
      { error: "Failed to create variant template" },
      { status: 500 }
    )
  }
}
