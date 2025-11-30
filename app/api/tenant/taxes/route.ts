import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { z } from "zod"

const taxSchema = z.object({
  name: z.string()
    .min(2, { message: "Tax name must be at least 2 characters" })
    .max(50, { message: "Tax name must not exceed 50 characters" })
    .trim(),
  amount: z.coerce.number()
    .min(0, { message: "Amount must be 0 or greater" })
    .max(100, { message: "Amount must not exceed 100%" }),
  type: z.enum(['INCLUDE', 'EXCLUDE'], {
    message: "Please select a tax type",
  }),
  storeId: z.string().min(1, "Store ID is required"),
  isActive: z.boolean().optional().default(true),
})

// GET - List taxes with pagination and search
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const storeId = searchParams.get("storeId")
    const isActive = searchParams.get("isActive")
    
    // Get tenantId from query params or session
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId

    if (!tenantId) {
      console.error("No tenant ID found:", { sessionUser: session.user })
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }

    if (!storeId) {
      return NextResponse.json({ error: "Store ID is required" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Verify store belongs to this tenant
    const store = await tenantDb.store.findUnique({
      where: { id: storeId }
    })

    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 })
    }

    const where = {
      storeId: storeId,
    } as any

    if (search) {
      where.name = { contains: search, mode: 'insensitive' }
    }

    if (isActive !== null && isActive !== undefined && isActive !== "") {
      where.isActive = isActive === "true"
    }

    const total = await tenantDb.tax.count({ where })

    const taxes = await tenantDb.tax.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    })

    return NextResponse.json({
      taxes,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })

  } catch (error) {
    console.error("Error fetching taxes:", error)
    return NextResponse.json(
      { error: "Failed to fetch taxes" },
      { status: 500 }
    )
  }
}

// POST - Create new tax
export async function POST(req: Request) {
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

    // Validate the request body
    const validatedData = taxSchema.parse(body)

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Verify store belongs to this tenant
    const store = await tenantDb.store.findUnique({
      where: { id: validatedData.storeId }
    })

    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 })
    }

    // Check if tax name already exists for this store
    const existingTax = await tenantDb.tax.findFirst({
      where: {
        name: validatedData.name,
        storeId: validatedData.storeId,
      }
    })

    if (existingTax) {
      return NextResponse.json(
        { error: "A tax with this name already exists for this store" },
        { status: 400 }
      )
    }

    // Create the tax
    const tax = await tenantDb.tax.create({
      data: {
        name: validatedData.name,
        amount: validatedData.amount,
        type: validatedData.type,
        storeId: validatedData.storeId,
        isActive: validatedData.isActive,
      }
    })

    return NextResponse.json({ tax })

  } catch (error) {
    console.error("Error creating tax:", error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.issues },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: "Failed to create tax" },
      { status: 500 }
    )
  }
}