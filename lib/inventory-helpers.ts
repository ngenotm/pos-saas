/**
 * Utility functions for inventory and stock management
 */

import { PrismaClient as TenantPrismaClient } from "@prisma/client-tenant"

/**
 * Calculate current stock from inventory transactions
 * This is the source of truth for stock levels
 */
export async function calculateStockFromTransactions(
  tenantDb: TenantPrismaClient,
  productId: string,
  variantCombinationId?: string | null
): Promise<number> {
  const where: any = {
    productId,
  }

  if (variantCombinationId) {
    where.variantCombinationId = variantCombinationId
  } else {
    where.variantCombinationId = null
  }

  // Get all transactions for this product/variant
  const transactions = await tenantDb.inventoryTransaction.findMany({
    where,
    orderBy: {
      createdAt: 'asc'
    }
  })

  // Calculate stock from transactions
  let calculatedStock = 0
  for (const transaction of transactions) {
    if (transaction.type === 'IN') {
      calculatedStock += transaction.quantity
    } else if (transaction.type === 'OUT') {
      calculatedStock -= transaction.quantity
    }
  }

  return calculatedStock
}

/**
 * Sync product/variant stock with calculated stock from transactions
 * Use this to reconcile any discrepancies
 */
export async function syncStockFromTransactions(
  tenantDb: TenantPrismaClient,
  productId: string,
  variantCombinationId?: string | null
): Promise<{ previousStock: number; newStock: number; difference: number }> {
  // Get current stock from database
  let currentStock = 0
  if (variantCombinationId) {
    const variant = await tenantDb.productVariantCombination.findUnique({
      where: { id: variantCombinationId },
      select: { stock: true }
    })
    currentStock = variant?.stock || 0
  } else {
    const product = await tenantDb.product.findUnique({
      where: { id: productId },
      select: { stock: true }
    })
    currentStock = product?.stock || 0
  }

  // Calculate correct stock from transactions
  const calculatedStock = await calculateStockFromTransactions(
    tenantDb,
    productId,
    variantCombinationId
  )

  const difference = calculatedStock - currentStock

  // Update stock if there's a difference
  if (difference !== 0) {
    if (variantCombinationId) {
      await tenantDb.productVariantCombination.update({
        where: { id: variantCombinationId },
        data: { stock: calculatedStock }
      })
    } else {
      await tenantDb.product.update({
        where: { id: productId },
        data: { stock: calculatedStock }
      })
    }
  }

  return {
    previousStock: currentStock,
    newStock: calculatedStock,
    difference
  }
}

/**
 * Get current stock (from database)
 * For display purposes - the actual source of truth is inventory transactions
 */
export async function getCurrentStock(
  tenantDb: TenantPrismaClient,
  productId: string,
  variantCombinationId?: string | null
): Promise<number> {
  if (variantCombinationId) {
    const variant = await tenantDb.productVariantCombination.findUnique({
      where: { id: variantCombinationId },
      select: { stock: true }
    })
    return variant?.stock || 0
  } else {
    const product = await tenantDb.product.findUnique({
      where: { id: productId },
      select: { stock: true }
    })
    return product?.stock || 0
  }
}

/**
 * Update stock and create inventory transaction
 * This is the main function to use for all stock changes
 */
export async function updateStockWithTransaction(
  tenantDb: TenantPrismaClient,
  data: {
    productId: string
    variantCombinationId?: string | null
    storeId: string
    type: 'IN' | 'OUT'
    quantity: number
    reason: string
    referenceNumber?: string
    notes?: string
    purchaseOrderItemId?: string | null
    salesOrderItemId?: string | null
  }
): Promise<{ previousStock: number; newStock: number; transaction: any }> {
  // Get current stock
  const previousStock = await getCurrentStock(
    tenantDb,
    data.productId,
    data.variantCombinationId
  )

  // Calculate new stock based on transaction type
  let newStock = previousStock
  if (data.type === 'IN') {
    newStock = previousStock + data.quantity
  } else if (data.type === 'OUT') {
    newStock = previousStock - data.quantity
  }

  // Prevent negative stock
  if (newStock < 0) {
    throw new Error(`Insufficient stock. Available: ${previousStock}, Requested: ${data.quantity}`)
  }

  // Update stock in product/variant table
  if (data.variantCombinationId) {
    await tenantDb.productVariantCombination.update({
      where: { id: data.variantCombinationId },
      data: { stock: newStock }
    })
  } else {
    await tenantDb.product.update({
      where: { id: data.productId },
      data: { stock: newStock }
    })
  }

  // Create inventory transaction
  const transaction = await tenantDb.inventoryTransaction.create({
    data: {
      productId: data.productId,
      variantCombinationId: data.variantCombinationId || null,
      purchaseOrderItemId: data.purchaseOrderItemId || null,
      salesOrderItemId: data.salesOrderItemId || null,
      storeId: data.storeId,
      type: data.type,
      quantity: data.quantity,
      previousStock,
      newStock,
      reason: data.reason,
      referenceNumber: data.referenceNumber || null,
      notes: data.notes || null
    }
  })

  return {
    previousStock,
    newStock,
    transaction
  }
}

/**
 * Validate stock availability before transaction
 */
export async function validateStockAvailability(
  tenantDb: TenantPrismaClient,
  productId: string,
  variantCombinationId: string | null | undefined,
  requiredQuantity: number
): Promise<{ available: boolean; currentStock: number; shortfall: number }> {
  const currentStock = await getCurrentStock(tenantDb, productId, variantCombinationId)
  const available = currentStock >= requiredQuantity
  const shortfall = available ? 0 : requiredQuantity - currentStock

  return {
    available,
    currentStock,
    shortfall
  }
}
