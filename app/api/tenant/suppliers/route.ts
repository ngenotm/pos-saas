import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getTenantClient } from '@/lib/tenant-context'
import { z } from 'zod'

const supplierSchema = z.object({
  name: z.string().min(2, 'Supplier name must be at least 2 characters').max(100),
  email: z.string().email().optional().nullable(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  zipCode: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
  taxId: z.string().optional().nullable(),
  registrationNo: z.string().optional().nullable(),
  paymentTerms: z.string().optional().nullable(),
  creditLimit: z.coerce.number().optional().nullable(),
  isActive: z.boolean().optional().default(true),
  notes: z.string().optional().nullable(),
})

// GET /api/tenant/suppliers - List all suppliers
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get('tenantId') || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant selected' }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)
    
    // Get query parameters
    const isActive = searchParams.get('isActive')
    const search = searchParams.get('search')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')

    // Build filter
    const where: any = {}
    
    if (isActive !== null && isActive !== '') {
      where.isActive = isActive === 'true'
    }
    
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [suppliers, total] = await Promise.all([
      tenantDb.supplier.findMany({
        where,
        orderBy: {
          name: 'asc',
        },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: {
            select: {
              bills: true,
              purchaseOrders: true,
            },
          },
        },
      }),
      tenantDb.supplier.count({ where }),
    ])

    return NextResponse.json({
      suppliers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error('Error fetching suppliers:', error)
    return NextResponse.json(
      { error: 'Failed to fetch suppliers' },
      { status: 500 }
    )
  }
}

// POST /api/tenant/suppliers - Create a new supplier
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get('tenantId') || (session.user as any).tenantId

    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant selected' }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)
    const body = await req.json()

    // Validate request body
    const validation = supplierSchema.safeParse(body)
    
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.format() },
        { status: 400 }
      )
    }

    const data = validation.data

    // Create supplier
    const supplier = await tenantDb.supplier.create({
      data: {
        name: data.name,
        email: data.email || null,
        phone: data.phone || null,
        address: data.address || null,
        city: data.city || null,
        state: data.state || null,
        zipCode: data.zipCode || null,
        country: data.country || null,
        taxId: data.taxId || null,
        registrationNo: data.registrationNo || null,
        paymentTerms: data.paymentTerms || null,
        creditLimit: data.creditLimit || null,
        isActive: data.isActive ?? true,
        notes: data.notes || null,
      },
    })

    return NextResponse.json(supplier, { status: 201 })
  } catch (error) {
    console.error('Error creating supplier:', error)
    return NextResponse.json(
      { error: 'Failed to create supplier' },
      { status: 500 }
    )
  }
}
