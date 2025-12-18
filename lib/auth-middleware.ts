import { NextRequest, NextResponse } from 'next/server'
import { validateTokenWithPermissions } from '@/lib/api-token'
import { MODULES, PERMISSIONS, EMPLOYEE_ROLES } from '@/lib/security-roles'

interface AuthOptions {
  module: string
  permission: string
  requireAdmin?: boolean
}

/**
 * Authentication middleware that checks API tokens and role permissions
 */
export function withAuth(options: AuthOptions) {
  return async function middleware(
    request: NextRequest,
    context: { params: any }
  ) {
    try {
      // Extract token from Authorization header
      const authHeader = request.headers.get('authorization')
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return NextResponse.json(
          { error: 'Missing or invalid authorization header' },
          { status: 401 }
        )
      }

      const token = authHeader.substring(7) // Remove 'Bearer ' prefix
      
      // Validate token and get user info
      const tokenData = await validateTokenWithPermissions(token)
      if (!tokenData) {
        return NextResponse.json(
          { error: 'Invalid or expired token' },
          { status: 401 }
        )
      }

      // Check if admin access is required
      if (options.requireAdmin && !tokenData.isAdministrator()) {
        return NextResponse.json(
          { error: 'Administrator access required' },
          { status: 403 }
        )
      }

      // Check role-based permissions
      if (!tokenData.hasPermission(options.module, options.permission)) {
        return NextResponse.json(
          { 
            error: `Access denied. Required: ${options.permission} permission on ${options.module} module`,
            userRole: tokenData.user.role,
            required: options
          },
          { status: 403 }
        )
      }

      // Add user info to request headers for downstream handlers
      const requestHeaders = new Headers(request.headers)
      requestHeaders.set('x-user-id', tokenData.user.id)
      requestHeaders.set('x-user-role', tokenData.user.role)
      requestHeaders.set('x-tenant-id', tokenData.tenant.id)

      return NextResponse.next({
        request: {
          headers: requestHeaders,
        },
      })

    } catch (error) {
      console.error('Auth middleware error:', error)
      return NextResponse.json(
        { error: 'Internal server error' },
        { status: 500 }
      )
    }
  }
}

/**
 * Session-based authentication for web routes
 * Assumes session data is available in request context
 */
export function withSessionAuth(options: AuthOptions) {
  return async function middleware(req: any, res: any, next: any) {
    try {
      // Get user from session (implementation depends on your session system)
      const user = req.session?.user || req.user
      
      if (!user || !user.role) {
        return res.status(401).json({ error: 'Authentication required' })
      }

      // Import here to avoid circular dependencies
      const { hasPermission, isAdministrator } = await import('@/lib/security-roles')

      // Check if admin access is required
      if (options.requireAdmin && !isAdministrator(user.role)) {
        return res.status(403).json({ error: 'Administrator access required' })
      }

      // Check role-based permissions
      if (!hasPermission(user.role, options.module as any, options.permission as any)) {
        return res.status(403).json({
          error: `Access denied. Required: ${options.permission} permission on ${options.module} module`,
          userRole: user.role,
          required: options
        })
      }

      // Add user info to request for downstream handlers
      req.userRole = user.role
      req.userId = user.id
      req.tenantId = user.tenantId

      next()
    } catch (error) {
      console.error('Session auth middleware error:', error)
      return res.status(500).json({ error: 'Internal server error' })
    }
  }
}

// Convenience functions for common permissions
export const requireDashboardRead = withAuth({
  module: MODULES.DASHBOARD,
  permission: PERMISSIONS.READ
})

export const requireProductsRead = withAuth({
  module: MODULES.PRODUCTS,
  permission: PERMISSIONS.READ
})

export const requireProductsWrite = withAuth({
  module: MODULES.PRODUCTS, 
  permission: PERMISSIONS.WRITE
})

export const requireProductsDelete = withAuth({
  module: MODULES.PRODUCTS,
  permission: PERMISSIONS.DELETE
})

export const requireInventoryRead = withAuth({
  module: MODULES.INVENTORY,
  permission: PERMISSIONS.READ
})

export const requireInventoryWrite = withAuth({
  module: MODULES.INVENTORY,
  permission: PERMISSIONS.WRITE
})

export const requireOrdersRead = withAuth({
  module: MODULES.ORDERS,
  permission: PERMISSIONS.READ
})

export const requireOrdersWrite = withAuth({
  module: MODULES.ORDERS,
  permission: PERMISSIONS.WRITE
})

export const requireCustomersRead = withAuth({
  module: MODULES.CUSTOMERS,
  permission: PERMISSIONS.READ
})

export const requireCustomersWrite = withAuth({
  module: MODULES.CUSTOMERS,
  permission: PERMISSIONS.WRITE
})

export const requireReportsRead = withAuth({
  module: MODULES.REPORTS,
  permission: PERMISSIONS.READ
})

export const requireSettingsRead = withAuth({
  module: MODULES.SETTINGS,
  permission: PERMISSIONS.READ
})

export const requireSettingsWrite = withAuth({
  module: MODULES.SETTINGS,
  permission: PERMISSIONS.WRITE
})

export const requireUserManagementRead = withAuth({
  module: MODULES.USER_MANAGEMENT,
  permission: PERMISSIONS.READ
})

export const requireUserManagementWrite = withAuth({
  module: MODULES.USER_MANAGEMENT,
  permission: PERMISSIONS.WRITE
})

export const requireFinancialRead = withAuth({
  module: MODULES.FINANCIAL,
  permission: PERMISSIONS.READ
})

export const requireAdminOnly = withAuth({
  module: MODULES.SETTINGS,
  permission: PERMISSIONS.ADMIN,
  requireAdmin: true
})

/**
 * Helper to extract user info from authenticated request
 */
export function getUserFromRequest(request: NextRequest) {
  return {
    userId: request.headers.get('x-user-id'),
    userRole: request.headers.get('x-user-role'),
    tenantId: request.headers.get('x-tenant-id'),
  }
}

/**
 * Validate user role in API routes
 */
export function validateUserRole(role: string): boolean {
  return Object.values(EMPLOYEE_ROLES).includes(role as any)
}