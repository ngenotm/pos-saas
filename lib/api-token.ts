import { randomBytes, createHash } from 'crypto'
import bcrypt from 'bcryptjs'
import { mainPrisma } from '@/lib/prisma-main'
import { hasPermission, isAdministrator, EMPLOYEE_ROLES } from '@/lib/security-roles'

/**
 * Generate a secure random API token
 * Returns: { token: string, hash: string }
 * - token: The plaintext token to show to the user (only shown once)
 * - hash: The hashed token to store in the database
 */
export function generateToken(): { token: string; hash: string } {
  // Generate a random 32-byte token
  const token = randomBytes(32).toString('hex')
  
  // Create a hash of the token to store in DB
  const hash = createHash('sha256').update(token).digest('hex')
  
  return { token, hash }
}

/**
 * Hash a plaintext token using SHA-256
 * This is used to compare incoming tokens with stored hashes
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/**
 * Validate an API token and return associated data
 * @param token - The plaintext token from the request
 * @returns The ApiToken record with tenant and user info, or null if invalid
 */
export async function validateToken(token: string) {
  try {
    // Hash the incoming token
    const tokenHash = hashToken(token)
    
    // Find the token in the database
    const apiToken = await mainPrisma.apiToken.findUnique({
      where: {
        token: tokenHash,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
            databaseUrl: true,
          },
        },
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
          },
        },
      },
    })
    
    if (!apiToken) {
      return null
    }
    
    // Check if token is expired
    if (apiToken.expiresAt && apiToken.expiresAt < new Date()) {
      return null
    }
    
    // Update last used timestamp
    await mainPrisma.apiToken.update({
      where: { id: apiToken.id },
      data: { lastUsedAt: new Date() },
    })
    
    return apiToken
  } catch (error) {
    console.error('Token validation error:', error)
    return null
  }
}

/**
 * Validate an API token and return associated data with role-based permissions
 * @param token - The plaintext token from the request
 * @returns The ApiToken record with tenant, user info, and permission checker, or null if invalid
 */
export async function validateTokenWithPermissions(token: string) {
  try {
    const apiToken = await validateToken(token)
    
    if (!apiToken) {
      return null
    }
    
    // Add permission checker functions
    return {
      ...apiToken,
      hasPermission: (module: string, permission: string) => 
        hasPermission(apiToken.user.role as any, module as any, permission as any),
      isAdministrator: () => isAdministrator(apiToken.user.role as any),
      getUserRole: () => apiToken.user.role,
    }
  } catch (error) {
    console.error('Token validation with permissions error:', error)
    return null
  }
}

/**
 * Check if a token has a specific scope/permission
 */
export function hasScope(tokenScope: string, requiredScope: string): boolean {
  // Token scope can be comma-separated list of scopes
  const scopes = tokenScope.split(',').map(s => s.trim())
  
  // Check for wildcard
  if (scopes.includes('*')) {
    return true
  }
  
  // Check for exact match or wildcard pattern
  return scopes.some(scope => {
    if (scope === requiredScope) return true
    if (scope.endsWith(':*')) {
      const prefix = scope.slice(0, -2)
      return requiredScope.startsWith(prefix)
    }
    return false
  })
}

/**
 * Common scope definitions
 */
export const TOKEN_SCOPES = {
  SYNC_READ: 'sync:read',      // Read master data
  SYNC_WRITE: 'sync:write',    // Write sync data back
  ORDERS_CREATE: 'orders:create', // Create orders
  ORDERS_READ: 'orders:read',  // Read orders
  ALL: '*',                     // Full access
} as const
