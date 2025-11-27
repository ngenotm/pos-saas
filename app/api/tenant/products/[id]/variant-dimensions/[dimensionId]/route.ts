import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; dimensionId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const resolvedParams = await params
    const { id: productId, dimensionId } = resolvedParams

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId") || session.user.tenantId

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    const prisma = await getTenantClient(session.user.id, tenantId)

    // Check if dimension exists
    const existing = await prisma.productVariantDimension.findUnique({
      where: { id: dimensionId },
    })

    if (!existing) {
      return NextResponse.json(
        { error: "Dimension not found" },
        { status: 404 }
      )
    }

    // Check if there are combinations using this dimension
    const combinationsCount = await prisma.productVariantCombination.count({
      where: { productId },
    })

    if (combinationsCount > 0) {
      return NextResponse.json(
        {
          error:
            "Cannot remove dimension while combinations exist. Please delete all combinations first.",
        },
        { status: 400 }
      )
    }

    // Delete the dimension
    await prisma.productVariantDimension.delete({
      where: { id: dimensionId },
    })

    return NextResponse.json({ message: "Dimension removed successfully" })
  } catch (error) {
    console.error("Error deleting dimension:", error)
    return NextResponse.json(
      { error: "Failed to remove dimension" },
      { status: 500 }
    )
  }
}
