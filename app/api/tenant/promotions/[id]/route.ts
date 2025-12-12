import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get single promotion
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId
    
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }
    
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    
    const promotion = await tenantDb.promotion.findUnique({ 
      where: { id },
      include: {
        products: {
          include: {
            product: true
          }
        },
        categories: {
          include: {
            category: true
          }
        },
        store: true,
        conditions: {
          include: {
            productX: true,
            productY: true
          }
        }
      }
    })
    
    if (!promotion) {
      return NextResponse.json({ error: "Promotion not found" }, { status: 404 })
    }
    
    return NextResponse.json(promotion)
  } catch (error: any) {
    console.error("Error fetching promotion:", error)
    return NextResponse.json({ error: error.message || "Failed to fetch promotion" }, { status: 500 })
  }
}

// PUT - Update promotion
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    const body = await req.json()
    const { 
      tenantId, 
      applicableProducts,
      applicableCategories,
      conditions,
      startDate,
      endDate,
      ...promotionData 
    } = body
    
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID is required" }, { status: 400 })
    }
    
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    
    // Prepare update data
    const updateData: any = {
      ...promotionData,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    }
    
    // Update promotion and relationships separately
    const updated = await tenantDb.promotion.update({
      where: { id },
      data: updateData,
      include: {
        products: {
          include: {
            product: true
          }
        },
        categories: {
          include: {
            category: true
          }
        },
        store: true
      }
    })
    
    // Handle product relationships if provided
    if (applicableProducts !== undefined) {
      // Delete existing product relationships
      await tenantDb.promotionProduct.deleteMany({
        where: { promotionId: id }
      })
      
      // Create new product relationships
      if (applicableProducts.length > 0) {
        await tenantDb.promotionProduct.createMany({
          data: applicableProducts.map((productId: string) => ({
            promotionId: id,
            productId
          }))
        })
      }
    }
    
    // Handle category relationships if provided
    if (applicableCategories !== undefined) {
      // Delete existing category relationships
      await tenantDb.promotionCategory.deleteMany({
        where: { promotionId: id }
      })
      
      // Create new category relationships
      if (applicableCategories.length > 0) {
        await tenantDb.promotionCategory.createMany({
          data: applicableCategories.map((categoryId: string) => ({
            promotionId: id,
            categoryId
          }))
        })
      }
    }

    // Handle conditions if provided
    if (conditions !== undefined) {
      // Delete existing conditions
      await tenantDb.promotionCondition.deleteMany({
        where: { promotionId: id }
      })
      
      // Create new conditions
      if (conditions.length > 0) {
        await tenantDb.promotionCondition.createMany({
          data: conditions.map((condition: any) => ({
            promotionId: id,
            productXId: condition.productXId || null,
            operator: condition.operator || "greater_than_or_eql",
            quantityX: condition.quantityX || 1,
            productYId: condition.productYId || null,
            quantityY: condition.quantityY || null,
            isActive: condition.isActive !== undefined ? condition.isActive : true
          }))
        })
      }
    }
    
    // Fetch updated promotion with relationships
    const finalPromotion = await tenantDb.promotion.findUnique({
      where: { id: id },
      include: {
        products: {
          include: {
            product: true
          }
        },
        categories: {
          include: {
            category: true
          }
        },
        store: true,
        conditions: {
          include: {
            productX: true,
            productY: true
          }
        }
      }
    })
    
    return NextResponse.json(finalPromotion)
  } catch (error: any) {
    console.error("Error updating promotion:", error)
    return NextResponse.json({ error: error.message || "Failed to update promotion" }, { status: 500 })
  }
}

// DELETE - Delete promotion
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || (session.user as any).tenantId
    
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }
    
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    
    await tenantDb.promotion.delete({ where: { id } })
    
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting promotion:", error)
    return NextResponse.json({ error: error.message || "Failed to delete promotion" }, { status: 500 })
  }
}