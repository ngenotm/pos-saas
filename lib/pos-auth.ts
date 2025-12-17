/**
 * POS Authentication Utilities
 * 
 * This module provides utilities for:
 * - API key validation
 * - PIN hashing and verification
 * - Session management
 */

import crypto from 'crypto'
import mainPrisma from './prisma-main'

// ====================================
// TENANT CLIENT HELPER
// ====================================

/**
 * Get tenant database client by tenant ID
 */
async function getTenantDbByTenantId(tenantId: string) {
  const { getTenantClientForPOS } = await import('./tenant-context')
  return await getTenantClientForPOS(tenantId) // Use POS-specific client (no userId required)
}

// ====================================
// API KEY UTILITIES
// ====================================

/**
 * Generate a secure API key for POS devices
 * Format: pos_live_{32_random_chars} or pos_test_{32_random_chars}
 */
export function generateApiKey(isProduction = true): string {
  const prefix = isProduction ? 'pos_live_' : 'pos_test_'
  const randomBytes = crypto.randomBytes(24)
  const randomString = randomBytes.toString('base64url') // URL-safe base64
  return prefix + randomString
}

/**
 * Hash an API key for secure storage
 */
export function hashApiKey(apiKey: string): string {
  return crypto
    .createHash('sha256')
    .update(apiKey)
    .digest('hex')
}

/**
 * Validate API key format
 */
export function isValidApiKeyFormat(apiKey: string): boolean {
  return /^pos_(live|test)_[A-Za-z0-9_-]{32,}$/.test(apiKey)
}

/**
 * Verify device API key and return device info
 */
export async function verifyDeviceApiKey(apiKey: string, tenantId: string) {
  if (!isValidApiKeyFormat(apiKey)) {
    return null
  }

  const apiKeyHash = hashApiKey(apiKey)
  const tenantDb = await getTenantDbByTenantId(tenantId)

  const device = await tenantDb.posDevice.findFirst({
    where: {
      apiKeyHash,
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
          taxRate: true,
          isActive: true,
        },
      },
    },
  })

  return device
}

// ====================================
// PIN UTILITIES
// ====================================

/**
 * Generate a random salt for PIN hashing
 */
export function generatePinSalt(): string {
  return crypto.randomBytes(16).toString('hex')
}

/**
 * Hash a PIN with salt using PBKDF2
 */
export function hashPin(pin: string, salt: string): string {
  return crypto
    .pbkdf2Sync(pin, salt, 10000, 64, 'sha512')
    .toString('hex')
}

/**
 * Verify a PIN against a hash
 */
export function verifyPin(pin: string, hash: string, salt: string): boolean {
  const pinHash = hashPin(pin, salt)
  return crypto.timingSafeEqual(
    Buffer.from(hash, 'hex'),
    Buffer.from(pinHash, 'hex')
  )
}

/**
 * Validate PIN format (4-6 digits)
 */
export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin)
}

/**
 * Verify employee PIN and return employee info
 */
export async function verifyEmployeePin(
  pin: string,
  storeId: string,
  tenantId: string
) {
  if (!isValidPinFormat(pin)) {
    return { success: false, error: 'INVALID_PIN_FORMAT' }
  }

  const tenantDb = await getTenantDbByTenantId(tenantId)

  // Find employees in this store with a PIN set
  const employees = await tenantDb.employee.findMany({
    where: {
      isActive: true,
      pin: { not: null },
      pinSalt: { not: null },
      OR: [
        { allowedStoreIds: { isEmpty: true } }, // Access all stores
        { allowedStoreIds: { has: storeId } }, // Access specific store
      ],
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      pin: true,
      pinSalt: true,
      pinAttempts: true,
      pinLockedUntil: true,
      canProcessRefunds: true,
      canApplyDiscounts: true,
      canOpenCashDrawer: true,
      canVoidOrders: true,
      canAccessReports: true,
      maxDiscountPercent: true,
    },
  })

  // Try to find matching employee
  for (const employee of employees) {
    // Check if account is locked
    if (employee.pinLockedUntil && employee.pinLockedUntil > new Date()) {
      const minutesLeft = Math.ceil(
        (employee.pinLockedUntil.getTime() - Date.now()) / 60000
      )
      return {
        success: false,
        error: 'ACCOUNT_LOCKED',
        message: `Account is locked. Try again in ${minutesLeft} minutes.`,
      }
    }

    // Verify PIN
    if (
      employee.pin &&
      employee.pinSalt &&
      verifyPin(pin, employee.pin, employee.pinSalt)
    ) {
      // Reset failed attempts on successful login
      await tenantDb.employee.update({
        where: { id: employee.id },
        data: {
          pinAttempts: 0,
          pinLockedUntil: null,
        },
      })

      return {
        success: true,
        employee: {
          id: employee.id,
          firstName: employee.firstName,
          lastName: employee.lastName,
          email: employee.email,
          role: employee.role,
          permissions: {
            canProcessRefunds: employee.canProcessRefunds,
            canApplyDiscounts: employee.canApplyDiscounts,
            canOpenCashDrawer: employee.canOpenCashDrawer,
            canVoidOrders: employee.canVoidOrders,
            canAccessReports: employee.canAccessReports,
            maxDiscountPercent: employee.maxDiscountPercent,
          },
        },
      }
    }
  }

  // PIN didn't match any employee - increment failed attempts for all
  // (We don't want to reveal which PINs exist)
  for (const employee of employees) {
    const newAttempts = employee.pinAttempts + 1
    const updateData: any = { pinAttempts: newAttempts }

    // Lock account after 5 failed attempts for 15 minutes
    if (newAttempts >= 5) {
      updateData.pinLockedUntil = new Date(Date.now() + 15 * 60 * 1000)
    }

    await tenantDb.employee.update({
      where: { id: employee.id },
      data: updateData,
    })
  }

  return {
    success: false,
    error: 'INVALID_PIN',
    message: 'Invalid PIN entered',
  }
}

// ====================================
// SESSION UTILITIES
// ====================================

/**
 * Generate a secure session token
 */
export function generateSessionToken(): string {
  return 'emp_session_' + crypto.randomBytes(32).toString('base64url')
}

/**
 * Create an employee session
 */
export async function createEmployeeSession(
  employeeId: string,
  deviceId: string,
  tenantId: string,
  context?: {
    ipAddress?: string
    userAgent?: string
  }
) {
  const token = generateSessionToken()
  const tenantDb = await getTenantDbByTenantId(tenantId)

  const session = await tenantDb.employeeSession.create({
    data: {
      employeeId,
      posDeviceId: deviceId,
      token,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    },
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          canProcessRefunds: true,
          canApplyDiscounts: true,
          canOpenCashDrawer: true,
          canVoidOrders: true,
          canAccessReports: true,
          maxDiscountPercent: true,
        },
      },
    },
  })

  return session
}

/**
 * Verify session token and return session info
 */
export async function verifySessionToken(token: string, tenantId: string) {
  const tenantDb = await getTenantDbByTenantId(tenantId)

  const session = await tenantDb.employeeSession.findFirst({
    where: {
      token,
      isActive: true,
      endedAt: null,
    },
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          isActive: true,
          canProcessRefunds: true,
          canApplyDiscounts: true,
          canOpenCashDrawer: true,
          canVoidOrders: true,
          canAccessReports: true,
          maxDiscountPercent: true,
        },
      },
      posDevice: {
        select: {
          id: true,
          deviceName: true,
          deviceCode: true,
          storeId: true,
        },
      },
    },
  })

  if (!session) {
    return null
  }

  // Check if employee is still active
  if (!session.employee.isActive) {
    // End session if employee is deactivated
    await tenantDb.employeeSession.update({
      where: { id: session.id },
      data: {
        isActive: false,
        endedAt: new Date(),
      },
    })
    return null
  }

  // Update last activity
  await tenantDb.employeeSession.update({
    where: { id: session.id },
    data: {
      lastActivityAt: new Date(),
    },
  })

  return session
}

/**
 * End an employee session
 */
export async function endEmployeeSession(token: string, tenantId: string) {
  const tenantDb = await getTenantDbByTenantId(tenantId)

  const session = await tenantDb.employeeSession.updateMany({
    where: {
      token,
      isActive: true,
    },
    data: {
      isActive: false,
      endedAt: new Date(),
    },
  })

  return session.count > 0
}

/**
 * Clean up expired sessions (inactive for more than auto-logout time)
 */
export async function cleanupExpiredSessions(
  tenantId: string,
  autoLogoutMinutes = 30
) {
  const tenantDb = await getTenantDbByTenantId(tenantId)
  const cutoffTime = new Date(Date.now() - autoLogoutMinutes * 60 * 1000)

  await tenantDb.employeeSession.updateMany({
    where: {
      isActive: true,
      lastActivityAt: {
        lt: cutoffTime,
      },
    },
    data: {
      isActive: false,
      endedAt: new Date(),
    },
  })
}
