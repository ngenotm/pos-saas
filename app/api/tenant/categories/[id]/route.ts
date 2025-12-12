import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Get single category
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    const category = await tenantDb.category.findUnique({ where: { id: (await params).id } })
    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 })
    }
    return NextResponse.json(category)
  } catch (error: any) {
    console.error("Error fetching category:", error)
    return NextResponse.json({ error: error.message || "Failed to fetch category" }, { status: 500 })
  }
}

// PUT - Update category
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const body = await req.json()
    const { tenantId, ...categoryData } = body
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID is required" }, { status: 400 })
    }
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    const updated = await tenantDb.category.update({
      where: { id: (await params).id },
      data: categoryData,
    })
    return NextResponse.json(updated)
  } catch (error: any) {
    console.error("Error updating category:", error)
    return NextResponse.json({ error: error.message || "Failed to update category" }, { status: 500 })
  }
}

// DELETE - Delete category
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant selected" }, { status: 400 })
    }
    const tenantDb = await getTenantClient(session.user.id, tenantId)
    await tenantDb.category.delete({ where: { id: (await params).id } })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting category:", error)
    return NextResponse.json({ error: error.message || "Failed to delete category" }, { status: 500 })
  }
}
