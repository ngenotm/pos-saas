import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import mainPrisma from "@/lib/prisma-main"
import { getTenantClientForPOS } from "@/lib/tenant-context"

// CORS headers for POS API
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
}

/**
 * OPTIONS /api/pos/v1/auth/setup
 * Handle CORS preflight requests
 */
export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

/**
 * POST /api/pos/v1/auth/setup
 * Get POS device configuration by username, password, and device code
 * 
 * Request body:
 * {
 *   "email": "user@example.com",
 *   "password": "password123",
 *   "deviceCode": "POS01"
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "config": {
 *     "tenantId": "tenant_123",
 *     "apiKey": "pos_abc123...",
 *     "device": { ... },
 *     "store": { ... },
 *     "employee": { ... },
 *     "permissions": { ... }
 *   }
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, password, deviceCode } = body

    // Validate required fields
    if (!email || !password || !deviceCode) {
      const missing = []
      if (!email) missing.push('email')
      if (!password) missing.push('password')
      if (!deviceCode) missing.push('deviceCode')
      
      return NextResponse.json(
        { 
          error: "Email, password, and device code are required",
          missing: missing,
          received: { email: !!email, password: !!password, deviceCode: !!deviceCode }
        },
        { status: 400, headers: corsHeaders }
      )
    }

    // Step 1: Authenticate user
    const user = await mainPrisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        tenantMembers: {
          where: {
            status: 'ACTIVE',
            tenant: {
              status: {
                in: ['TRIAL', 'ACTIVE'],
              },
            },
          },
          include: {
            tenant: {
              select: {
                id: true,
                name: true,
                slug: true,
                status: true,
              },
            },
          },
        },
      },
    })

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401, headers: corsHeaders }
      )
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Account is disabled" },
        { status: 403, headers: corsHeaders }
      )
    }

    // Verify password
    if (!user.password) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401, headers: corsHeaders }
      )
    }
    
    const isPasswordValid = await bcrypt.compare(password, user.password)
    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401, headers: corsHeaders }
      )
    }

    if (user.tenantMembers.length === 0) {
      return NextResponse.json(
        { error: "No active tenants found for this user" },
        { status: 403, headers: corsHeaders }
      )
    }

    // Step 2: Search for device across all user's tenants
    let foundDevice = null
    let foundTenant = null
    let foundEmployee = null

    for (const tenantMember of user.tenantMembers) {
      try {
        const tenantDb = await getTenantClientForPOS(tenantMember.tenant.id)

        // Get employee record
        const employee = await tenantDb.employee.findFirst({
          where: {
            email: user.email,
            isActive: true,
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            roleId: true,
            pin: true,
            canProcessRefunds: true,
            canApplyDiscounts: true,
            canOpenCashDrawer: true,
            canVoidOrders: true,
          },
        })

        if (!employee) continue

        // Find device by code
        const device = await tenantDb.posDevice.findFirst({
          where: {
            deviceCode: deviceCode,
            isActive: true,
            OR: [
              { allowedUserIds: { has: employee.id } },
              { allowedUserIds: { isEmpty: true } },
            ],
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
                country: true,
                phone: true,
                email: true,
                taxRate: true,
              },
            },
          },
        })

        if (device) {
          foundDevice = device
          foundTenant = tenantMember.tenant
          foundEmployee = employee
          break
        }
      } catch (error) {
        console.error(`Error searching in tenant ${tenantMember.tenant.id}:`, error)
        continue
      }
    }

    if (!foundDevice || !foundTenant || !foundEmployee) {
      return NextResponse.json(
        { error: "Device not found or you don't have access to it" },
        { status: 404, headers: corsHeaders }
      )
    }

    // Step 3: Update device heartbeat
    try {
      const tenantDb = await getTenantClientForPOS(foundTenant.id)
      await tenantDb.posDevice.update({
        where: { id: foundDevice.id },
        data: {
          lastHeartbeatAt: new Date(),
          lastActiveAt: new Date(),
          isOnline: true,
        },
      })
    } catch (error) {
      console.error('Failed to update heartbeat:', error)
    }

    // Step 4: Return complete configuration
    return NextResponse.json({
      success: true,
      config: {
        // Authentication
        tenantId: foundTenant.id,
        apiKey: foundDevice.apiKey,

        // Tenant info
        tenant: {
          id: foundTenant.id,
          name: foundTenant.name,
          slug: foundTenant.slug,
          status: foundTenant.status,
        },

        // Device info - return all fields except store relation
        device: {
          id: foundDevice.id,
          storeId: foundDevice.storeId,
          deviceName: foundDevice.deviceName,
          deviceCode: foundDevice.deviceCode,
          deviceType: foundDevice.deviceType,
          macAddress: foundDevice.macAddress,
          ipAddress: foundDevice.ipAddress,
          apiKey: foundDevice.apiKey,
          apiKeyHash: foundDevice.apiKeyHash,
          
          // Device Configuration
          allowedUserIds: foundDevice.allowedUserIds,
          allowDiscounts: foundDevice.allowDiscounts,
          maxDiscountPercent: foundDevice.maxDiscountPercent ? Number(foundDevice.maxDiscountPercent) : null,
          requireManagerForDiscount: foundDevice.requireManagerForDiscount,
          requireCustomerForOrders: foundDevice.requireCustomerForOrders,
          autoLogoutMinutes: foundDevice.autoLogoutMinutes,
          printReceiptAutomatically: foundDevice.printReceiptAutomatically,
          printKitchenTicket: foundDevice.printKitchenTicket,
          allowRefunds: foundDevice.allowRefunds,
          requireManagerForRefund: foundDevice.requireManagerForRefund,
          allowCashDrawerOpen: foundDevice.allowCashDrawerOpen,
          requireManagerForCashDrawer: foundDevice.requireManagerForCashDrawer,
          allowSuspendOrder: foundDevice.allowSuspendOrder,
          allowTips: foundDevice.allowTips,
          suggestedTipPercents: foundDevice.suggestedTipPercents,
          enableOfflineMode: foundDevice.enableOfflineMode,
          syncIntervalMinutes: foundDevice.syncIntervalMinutes,
          
          // Legacy fields
          allowPayment: foundDevice.allowPayment,
          allowRefund: foundDevice.allowRefund,
          allowDiscount: foundDevice.allowDiscount,
          allowVoid: foundDevice.allowVoid,
          requirePin: foundDevice.requirePin,
          pin: foundDevice.pin,
          
          // Receipt Configuration
          receiptLogoUrl: foundDevice.receiptLogoUrl,
          receiptHeaderText: foundDevice.receiptHeaderText,
          receiptFooterText: foundDevice.receiptFooterText,
          receiptShowTaxBreakdown: foundDevice.receiptShowTaxBreakdown,
          receiptShowEmployeeName: foundDevice.receiptShowEmployeeName,
          
          // Hardware Configuration
          printerType: foundDevice.printerType,
          printerConnectionType: foundDevice.printerConnectionType,
          printerIpAddress: foundDevice.printerIpAddress,
          cashDrawerEnabled: foundDevice.cashDrawerEnabled,
          barcodeReaderEnabled: foundDevice.barcodeReaderEnabled,
          cardReaderEnabled: foundDevice.cardReaderEnabled,
          cardReaderType: foundDevice.cardReaderType,
          
          // Status & Sync
          isActive: foundDevice.isActive,
          isOnline: foundDevice.isOnline,
          lastSyncAt: foundDevice.lastSyncAt,
          lastHeartbeatAt: foundDevice.lastHeartbeatAt,
          lastActiveAt: foundDevice.lastActiveAt,
          
          // Metadata
          notes: foundDevice.notes,
          createdAt: foundDevice.createdAt,
          updatedAt: foundDevice.updatedAt,
        },

        // Store info
        store: {
          id: foundDevice.store.id,
          name: foundDevice.store.name,
          address: foundDevice.store.address,
          city: foundDevice.store.city,
          state: foundDevice.store.state,
          zipCode: foundDevice.store.zipCode,
          country: foundDevice.store.country,
          phone: foundDevice.store.phone,
          email: foundDevice.store.email,
          taxRate: foundDevice.store.taxRate ? Number(foundDevice.store.taxRate) : 0,
          currency: 'USD', // Default currency - can be configured in tenant settings
          timezone: 'America/New_York', // Default timezone - can be configured in tenant settings
        },

        // Employee info
        employee: {
          id: foundEmployee.id,
          firstName: foundEmployee.firstName,
          lastName: foundEmployee.lastName,
          name: `${foundEmployee.firstName} ${foundEmployee.lastName}`,
          roleId: foundEmployee.roleId,
          pin: foundEmployee.pin,
        },

        // Permissions
        permissions: {
          // Device permissions
          allowPayment: foundDevice.allowPayment,
          allowRefund: foundDevice.allowRefund,
          allowDiscount: foundDevice.allowDiscount,
          allowVoid: foundDevice.allowVoid,
          
          // Employee permissions
          canProcessRefunds: foundEmployee.canProcessRefunds,
          canApplyDiscounts: foundEmployee.canApplyDiscounts,
          canOpenCashDrawer: foundEmployee.canOpenCashDrawer,
          canVoidOrders: foundEmployee.canVoidOrders,
        },
      },
      message: "POS configuration retrieved successfully",
    }, { headers: corsHeaders })
  } catch (error) {
    console.error("POS setup error:", error)
    return NextResponse.json(
      { 
        error: "Failed to get POS configuration",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500, headers: corsHeaders }
    )
  }
}
