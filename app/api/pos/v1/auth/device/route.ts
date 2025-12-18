/**
 * POST /api/pos/v1/auth/device
 * 
 * Device authentication - validates API key and returns device configuration
 * Requires: X-API-Key header
 */

import { NextRequest, NextResponse } from 'next/server'
import { withDeviceAuth, PosContext } from '@/lib/pos-middleware'
import { getTenantClientForPOS } from '@/lib/tenant-context'

async function handler(request: NextRequest, context: PosContext) {
  try {
    const body = await request.json()
    const { deviceId, macAddress, ipAddress } = body

    const tenantDb = await getTenantClientForPOS(context.tenantId)

    // Verify device ID matches
    if (deviceId && deviceId !== context.device.id) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'DEVICE_MISMATCH',
            message: 'Device ID does not match API key',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 403 }
      )
    }

    // Update device information
    await tenantDb.posDevice.update({
      where: { id: context.device.id },
      data: {
        macAddress: macAddress || context.device.macAddress,
        ipAddress: ipAddress || context.device.ipAddress,
        lastActiveAt: new Date(),
        lastHeartbeatAt: new Date(),
        isOnline: true,
      },
    })

    // Get full device with store info
    const device = await tenantDb.posDevice.findUnique({
      where: { id: context.device.id },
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
            taxRate: true,
            isActive: true,
          },
        },
      },
    })

    if (!device) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'DEVICE_NOT_FOUND',
            message: 'Device not found',
            timestamp: new Date().toISOString(),
          },
        },
        { status: 404 }
      )
    }

    // Build configuration response
    const configuration = {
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
        deviceType: device.deviceType,
        storeId: device.storeId,
        tenantId: context.tenantId,
        isActive: device.isActive,
        configuration,
        store: {
          id: device.store.id,
          name: device.store.name,
          address: device.store.address,
          city: device.store.city,
          state: device.store.state,
          zipCode: device.store.zipCode,
          phone: device.store.phone,
          email: device.store.email,
          taxRate: device.store.taxRate?.toNumber() || 0,
        },
      },
      syncToken: `sync_${device.id}_${Date.now()}`,
      serverTime: new Date().toISOString(),
      requiresUpdate: false,
    })
  } catch (error: any) {
    console.error('Device authentication error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'AUTHENTICATION_FAILED',
          message: error.message || 'Device authentication failed',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 500 }
    )
  }
}

export const POST = withDeviceAuth(handler)
