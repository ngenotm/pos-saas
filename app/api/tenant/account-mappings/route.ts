import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"

// GET - Fetch account mappings
export async function GET(req: Request) {
  try {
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

    // Fetch account mappings
    const accountMapping = await tenantDb.accountMapping.findFirst({
      where: { tenantId },
    })

    if (!accountMapping) {
      // Return default empty structure
      return NextResponse.json({
        mappings: {
          purchaseOrder: {},
          bill: {},
          payment: { methodMappings: [] },
          sales: {},
          inventory: {},
        },
      })
    }

    return NextResponse.json({
      mappings: {
        purchaseOrder: accountMapping.purchaseOrderMappings || {},
        bill: accountMapping.billMappings || {},
        payment: accountMapping.paymentMappings || { methodMappings: [] },
        sales: accountMapping.salesMappings || {},
        inventory: accountMapping.inventoryMappings || {},
      },
    })
  } catch (error) {
    console.error("Error fetching account mappings:", error)
    return NextResponse.json(
      { error: "Failed to fetch account mappings" },
      { status: 500 }
    )
  }
}

// POST - Save/Update account mappings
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

    const { mappings } = body

    if (!mappings) {
      return NextResponse.json({ error: "Mappings data is required" }, { status: 400 })
    }

    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Validate that referenced accounts exist
    const accountIds = new Set<string>()

    // Collect all account IDs from mappings
    if (mappings.purchaseOrder) {
      if (mappings.purchaseOrder.inventoryAssetAccountId)
        accountIds.add(mappings.purchaseOrder.inventoryAssetAccountId)
      if (mappings.purchaseOrder.accountsPayableAccountId)
        accountIds.add(mappings.purchaseOrder.accountsPayableAccountId)
      if (mappings.purchaseOrder.inputTaxAccountId)
        accountIds.add(mappings.purchaseOrder.inputTaxAccountId)
    }

    if (mappings.bill) {
      if (mappings.bill.expenseAccountId) accountIds.add(mappings.bill.expenseAccountId)
      if (mappings.bill.accountsPayableAccountId)
        accountIds.add(mappings.bill.accountsPayableAccountId)
      if (mappings.bill.inputTaxAccountId) accountIds.add(mappings.bill.inputTaxAccountId)
    }

    if (mappings.payment?.methodMappings) {
      mappings.payment.methodMappings.forEach((m: any) => {
        if (m.accountId) accountIds.add(m.accountId)
      })
    }

    if (mappings.sales) {
      if (mappings.sales.revenueAccountId) accountIds.add(mappings.sales.revenueAccountId)
      if (mappings.sales.accountsReceivableAccountId)
        accountIds.add(mappings.sales.accountsReceivableAccountId)
      if (mappings.sales.outputTaxAccountId) accountIds.add(mappings.sales.outputTaxAccountId)
    }

    if (mappings.inventory) {
      if (mappings.inventory.inventoryAssetAccountId)
        accountIds.add(mappings.inventory.inventoryAssetAccountId)
      if (mappings.inventory.cogsAccountId) accountIds.add(mappings.inventory.cogsAccountId)
      if (mappings.inventory.adjustmentAccountId)
        accountIds.add(mappings.inventory.adjustmentAccountId)
    }

    // Validate accounts exist
    if (accountIds.size > 0) {
      const accounts = await tenantDb.account.findMany({
        where: {
          id: { in: Array.from(accountIds) },
        },
        select: { id: true },
      })

      if (accounts.length !== accountIds.size) {
        return NextResponse.json(
          { error: "One or more account IDs are invalid" },
          { status: 400 }
        )
      }
    }

    // Upsert account mappings
    const accountMapping = await tenantDb.accountMapping.upsert({
      where: { tenantId },
      create: {
        tenantId,
        purchaseOrderMappings: mappings.purchaseOrder || {},
        billMappings: mappings.bill || {},
        paymentMappings: mappings.payment || { methodMappings: [] },
        salesMappings: mappings.sales || {},
        inventoryMappings: mappings.inventory || {},
      },
      update: {
        purchaseOrderMappings: mappings.purchaseOrder || {},
        billMappings: mappings.bill || {},
        paymentMappings: mappings.payment || { methodMappings: [] },
        salesMappings: mappings.sales || {},
        inventoryMappings: mappings.inventory || {},
        updatedAt: new Date(),
      },
    })

    return NextResponse.json({
      message: "Account mappings saved successfully",
      mappings: {
        purchaseOrder: accountMapping.purchaseOrderMappings,
        bill: accountMapping.billMappings,
        payment: accountMapping.paymentMappings,
        sales: accountMapping.salesMappings,
        inventory: accountMapping.inventoryMappings,
      },
    })
  } catch (error) {
    console.error("Error saving account mappings:", error)
    return NextResponse.json(
      { 
        error: "Failed to save account mappings",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
