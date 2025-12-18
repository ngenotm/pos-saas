/**
 * POS Configuration Types
 * These types match the data returned from POST /api/pos/v1/auth/setup
 */

export interface POSDevicePermissions {
  // Device-level permissions
  allowPayment: boolean
  allowRefund: boolean
  allowDiscount: boolean
  allowVoid: boolean
  
  // Employee-level permissions
  canProcessRefunds: boolean
  canApplyDiscounts: boolean
  canOpenCashDrawer: boolean
  canVoidOrders: boolean
}

export interface POSTenantInfo {
  id: string
  name: string
  slug: string
  status: string
}

export interface POSDeviceInfo {
  id: string
  code: string
  name: string
  isOnline: boolean
  lastHeartbeatAt: Date | string | null
}

export interface POSStoreInfo {
  id: string
  name: string
  address: string | null
  city: string | null
  state: string | null
  zipCode: string | null
  country: string | null
  phone: string | null
  email: string | null
  taxRate: number
  currency: string
  timezone: string | null
}

export interface POSEmployeeInfo {
  id: string
  firstName: string
  lastName: string
  name: string
  roleId: string
  pin: string | null
}

export interface POSConfig {
  // Authentication (use these for all API calls)
  tenantId: string
  apiKey: string
  
  // Tenant info
  tenant: POSTenantInfo
  
  // Device info
  device: POSDeviceInfo
  
  // Store info (for receipts, tax calculation)
  store: POSStoreInfo
  
  // Employee info (for tracking who made the sale)
  employee: POSEmployeeInfo
  
  // Permissions (what this device/employee can do)
  permissions: POSDevicePermissions
}

export interface POSSetupResponse {
  success: boolean
  config: POSConfig
  message: string
}

export interface POSSetupRequest {
  email: string
  password: string
  deviceCode: string
}

export interface POSSetupError {
  error: string
  details?: string
}
