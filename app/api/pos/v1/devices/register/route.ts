/**
 * POST /api/pos/v1/devices/register
 * 
 * Register a new POS device
 * Requires admin authentication (JWT token)
 */

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { generateApiKey, hashApiKey } from '@/lib/pos-auth'
import { getTenantClient } from '@/lib/tenant-context'

export async function POST(request: NextRequest) {
  try {
    // Check admin authentication
    const session = await getServerSession(authOptions)

    if (!session || !session.user) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'You must be logged in to register a device',
          },
        },
        { status: 401 }
      )
    }

    // Parse request body
    const body = await request.json()
    const {
      tenantId,
      storeId,
      deviceName,
      deviceType = 'TABLET',
      macAddress,
      ipAddress,
      configuration = {},
    } = body

    // Validate required fields
    if (!tenantId || !storeId || !deviceName) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'tenantId, storeId, and deviceName are required',
          },
        },
        { status: 400 }
      )
    }

    // Get tenant database
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Verify store exists
    const store = await tenantDb.store.findUnique({
      where: { id: storeId },
    })

    if (!store) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'STORE_NOT_FOUND',
            message: 'Store not found',
          },
        },
        { status: 404 }
      )
    }

    // Generate API key and device code
    const apiKey = generateApiKey(true) // Generate production API key
    const apiKeyHash = hashApiKey(apiKey)
    const deviceCode = `POS-${storeId.slice(0, 4)}-${Date.now()}`

    // Parse suggested tip percentages
    let suggestedTipPercents = '[15,18,20]'
    if (configuration.suggestedTipPercents && Array.isArray(configuration.suggestedTipPercents)) {
      suggestedTipPercents = JSON.stringify(configuration.suggestedTipPercents)
    }

    // Create device in database
    const device = await tenantDb.posDevice.create({
      data: {
        storeId,
        deviceName,
        deviceCode,
        deviceType,
        macAddress,
        ipAddress,
        apiKey,
        apiKeyHash,
        // Configuration fields
        allowDiscounts: configuration.allowDiscounts ?? true,
        maxDiscountPercent: configuration.maxDiscountPercent ?? 20,
        requireManagerForDiscount: configuration.requireManagerForDiscount ?? false,
        requireCustomerForOrders: configuration.requireCustomerForOrders ?? false,
        autoLogoutMinutes: configuration.autoLogoutMinutes ?? 30,
        printReceiptAutomatically: configuration.printReceiptAutomatically ?? true,
        printKitchenTicket: configuration.printKitchenTicket ?? false,
        allowRefunds: configuration.allowRefunds ?? true,
        requireManagerForRefund: configuration.requireManagerForRefund ?? true,
        allowCashDrawerOpen: configuration.allowCashDrawerOpen ?? true,
        requireManagerForCashDrawer: configuration.requireManagerForCashDrawer ?? false,
        allowSuspendOrder: configuration.allowSuspendOrder ?? true,
        allowTips: configuration.allowTips ?? true,
        suggestedTipPercents,
        enableOfflineMode: configuration.enableOfflineMode ?? true,
        syncIntervalMinutes: configuration.syncIntervalMinutes ?? 5,
        // Receipt configuration
        receiptLogoUrl: configuration.receipt?.logoUrl,
        receiptHeaderText: configuration.receipt?.headerText,
        receiptFooterText: configuration.receipt?.footerText,
        receiptShowTaxBreakdown: configuration.receipt?.showTaxBreakdown ?? true,
        receiptShowEmployeeName: configuration.receipt?.showEmployeeName ?? true,
        // Hardware configuration
        printerType: configuration.hardware?.printerType,
        printerConnectionType: configuration.hardware?.printerConnectionType,
        printerIpAddress: configuration.hardware?.printerIpAddress,
        cashDrawerEnabled: configuration.hardware?.cashDrawerEnabled ?? true,
        barcodeReaderEnabled: configuration.hardware?.barcodeReaderEnabled ?? true,
        cardReaderEnabled: configuration.hardware?.cardReaderEnabled ?? true,
        cardReaderType: configuration.hardware?.cardReaderType,
        isActive: true,
      },
      include: {
        store: {
          select: {
            id: true,
            name: true,
            address: true,
            city: true,
            state: true,
            zipCode: true,
            phone: true,
            email: true,
          },
        },
      },
    })

    // Format response with configuration
    const responseConfig = {
      allowDiscounts: device.allowDiscounts,
      maxDiscountPercent: device.maxDiscountPercent?.toNumber() || null,
      requireManagerForDiscount: device.requireManagerForDiscount,
      requireCustomerForOrders: device.requireCustomerForOrders,
      autoLogoutMinutes: device.autoLogoutMinutes,
      printReceiptAutomatically: device.printReceiptAutomatically,
      printKitchenTicket: device.printKitchenTicket,
      allowRefunds: device.allowRefunds,
      requireManagerForRefund: device.requireManagerForRefund,
      allowCashDrawerOpen: device.allowCashDrawerOpen,
      requireManagerForCashDrawer: device.requireManagerForCashDrawer,
      allowSuspendOrder: device.allowSuspendOrder,
      allowTips: device.allowTips,
      suggestedTipPercents: JSON.parse(device.suggestedTipPercents || '[15,18,20]'),
      enableOfflineMode: device.enableOfflineMode,
      syncIntervalMinutes: device.syncIntervalMinutes,
      receipt: {
        logoUrl: device.receiptLogoUrl,
        headerText: device.receiptHeaderText,
        footerText: device.receiptFooterText,
        showTaxBreakdown: device.receiptShowTaxBreakdown,
        showEmployeeName: device.receiptShowEmployeeName,
      },
      hardware: {
        printerType: device.printerType,
        printerConnectionType: device.printerConnectionType,
        printerIpAddress: device.printerIpAddress,
        cashDrawerEnabled: device.cashDrawerEnabled,
        barcodeReaderEnabled: device.barcodeReaderEnabled,
        cardReaderEnabled: device.cardReaderEnabled,
        cardReaderType: device.cardReaderType,
      },
    }

    return NextResponse.json({
      success: true,
      device: {
        id: device.id,
        name: device.deviceName,
        code: device.deviceCode,
        apiKey, // ⚠️ IMPORTANT: Only returned once during registration
        storeId: device.storeId,
        deviceType: device.deviceType,
        isActive: device.isActive,
        configuration: responseConfig,
        store: device.store,
        createdAt: device.createdAt.toISOString(),
      },
      message: '⚠️ IMPORTANT: Store the API key securely. It will not be shown again.',
    })
  } catch (error: any) {
    console.error('Device registration error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'REGISTRATION_FAILED',
          message: error.message || 'Failed to register device',
        },
      },
      { status: 500 }
    )
  }
}
