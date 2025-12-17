/**
 * Complete POS API Client - EXAMPLE CODE
 * 
 * NOTE: This is example/documentation code for demonstration purposes.
 * Copy and adapt this code into your POS device application.
 * 
 * This client provides:
 * - API key authentication
 * - Automatic heartbeat management
 * - Master data sync (full and incremental)
 * - Order upload and download
 * - Error handling and retry logic
 * - Offline mode support
 * 
 * Compatible with:
 * - React Native
 * - Electron
 * - Web browsers
 * - Node.js
 * 
 * Usage:
 * ```typescript
 * import { POSClient } from './pos-api-client'
 * 
 * const posClient = new POSClient({
 *   apiBaseUrl: 'https://your-domain.com',
 *   tenantId: 'tenant_123',
 *   deviceId: 'device_456',
 *   apiKey: 'pos_abc123...',
 * })
 * 
 * // Start automatic heartbeat and sync
 * posClient.startHeartbeat()
 * posClient.startAutoSync()
 * 
 * // Upload order
 * await posClient.uploadOrder(orderData)
 * 
 * // Download orders
 * const orders = await posClient.downloadOrders()
 * ```
 */

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface POSClientConfig {
  apiBaseUrl: string
  tenantId: string
  deviceId: string
  apiKey: string
  heartbeatInterval?: number // minutes, default: 2
  syncInterval?: number // minutes, default: 5
  onError?: (error: Error) => void
  onSyncComplete?: (data: any) => void
}

export interface Order {
  orderNumber: string
  orderType?: string
  orderStatus?: string
  customerId?: string
  employeeId?: string
  tableNumber?: string
  totalAmount: number
  subtotal: number
  taxAmount?: number
  discountAmount?: number
  tipAmount?: number
  paymentStatus?: string
  paymentMethod?: string
  notes?: string
  items: OrderItem[]
}

export interface OrderItem {
  productId: string
  variantId?: string
  quantity: number
  unitPrice: number
  totalPrice: number
  notes?: string
}

export interface MasterData {
  syncTimestamp: string
  deviceId: string
  deviceCode: string
  storeId: string
  products?: any[]
  categories?: any[]
  customers?: any[]
  employees?: any[]
  stores?: any[]
  taxes?: any[]
  paymentMethods?: any[]
}

// ============================================================================
// MAIN POS CLIENT CLASS
// ============================================================================

export class POSClient {
  private config: Required<POSClientConfig>
  private heartbeatIntervalId?: NodeJS.Timeout | number
  private syncIntervalId?: NodeJS.Timeout | number
  private lastMasterSyncAt?: string
  private lastOrderSyncAt?: string
  private isOnline: boolean = true

  constructor(config: POSClientConfig) {
    this.config = {
      heartbeatInterval: 2,
      syncInterval: 5,
      onError: (error) => console.error('POS Client Error:', error),
      onSyncComplete: () => {},
      ...config,
    }
  }

  // ==========================================================================
  // AUTHENTICATION & REQUEST HANDLING
  // ==========================================================================

  /**
   * Make authenticated API request
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.config.apiBaseUrl}${endpoint}`

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': this.config.apiKey,
          ...options.headers,
        },
      })

      if (!response.ok) {
        const error = await response.json().catch(() => ({}))
        throw new Error(error.error || `API error: ${response.statusText}`)
      }

      this.isOnline = true
      return response.json()
    } catch (error: any) {
      // Check if network error (offline)
      if (error.message.includes('fetch') || error.message.includes('network')) {
        this.isOnline = false
      }
      throw error
    }
  }

  /**
   * Check if client is online
   */
  public getOnlineStatus(): boolean {
    return this.isOnline
  }

  // ==========================================================================
  // HEARTBEAT MANAGEMENT
  // ==========================================================================

  /**
   * Start automatic heartbeat
   */
  startHeartbeat() {
    if (this.heartbeatIntervalId) {
      console.warn('[POS Client] Heartbeat already running')
      return
    }

    // Send initial heartbeat
    this.sendHeartbeat()

    // Setup recurring heartbeat
    this.heartbeatIntervalId = setInterval(
      () => this.sendHeartbeat(),
      this.config.heartbeatInterval * 60 * 1000
    )

    console.log(`[POS Client] Heartbeat started (every ${this.config.heartbeatInterval}m)`)
  }

  /**
   * Stop heartbeat
   */
  stopHeartbeat() {
    if (this.heartbeatIntervalId) {
      clearInterval(this.heartbeatIntervalId as number)
      this.heartbeatIntervalId = undefined
      console.log('[POS Client] Heartbeat stopped')
    }
  }

  /**
   * Send heartbeat to server
   */
  async sendHeartbeat(): Promise<void> {
    try {
      await this.request(
        `/api/tenant/pos-devices/${this.config.deviceId}/heartbeat?tenantId=${this.config.tenantId}`,
        {
          method: 'POST',
          body: JSON.stringify({
            ipAddress: await this.getLocalIP(),
            macAddress: await this.getMacAddress(),
          }),
        }
      )
      console.log('[POS Client] Heartbeat sent successfully')
    } catch (error: any) {
      console.error('[POS Client] Heartbeat error:', error)
      this.config.onError(error)
    }
  }

  // ==========================================================================
  // MASTER DATA SYNC
  // ==========================================================================

  /**
   * Start automatic master data sync
   */
  startAutoSync() {
    if (this.syncIntervalId) {
      console.warn('[POS Client] Auto-sync already running')
      return
    }

    // Sync immediately (full sync)
    this.syncMasterData(false)

    // Setup recurring sync (incremental)
    this.syncIntervalId = setInterval(
      () => this.syncMasterData(true),
      this.config.syncInterval * 60 * 1000
    )

    console.log(`[POS Client] Auto-sync started (every ${this.config.syncInterval}m)`)
  }

  /**
   * Stop automatic sync
   */
  stopAutoSync() {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId as number)
      this.syncIntervalId = undefined
      console.log('[POS Client] Auto-sync stopped')
    }
  }

  /**
   * Sync master data from server
   * @param incremental - If true, only fetch changes since last sync
   * @param include - Specific data types to sync
   */
  async syncMasterData(
    incremental: boolean = false,
    include?: string[]
  ): Promise<MasterData> {
    try {
      const params = new URLSearchParams({
        tenantId: this.config.tenantId,
      })

      if (incremental && this.lastMasterSyncAt) {
        params.append('lastSyncAt', this.lastMasterSyncAt)
      }

      if (include && include.length > 0) {
        params.append('include', include.join(','))
      }

      const response = await this.request<{ success: boolean; data: MasterData }>(
        `/api/pos/v1/sync/master?${params.toString()}`
      )

      // Store last sync timestamp
      this.lastMasterSyncAt = response.data.syncTimestamp

      console.log('[POS Client] Master data synced successfully', {
        incremental,
        timestamp: this.lastMasterSyncAt,
        counts: {
          products: response.data.products?.length || 0,
          categories: response.data.categories?.length || 0,
          customers: response.data.customers?.length || 0,
          employees: response.data.employees?.length || 0,
        },
      })

      // Store data locally
      await this.storeMasterDataLocally(response.data)

      // Callback
      this.config.onSyncComplete(response.data)

      return response.data
    } catch (error: any) {
      console.error('[POS Client] Master sync error:', error)
      this.config.onError(error)
      throw error
    }
  }

  // ==========================================================================
  // ORDER SYNC
  // ==========================================================================

  /**
   * Upload single order to server
   * @param order - Order data to upload
   */
  async uploadOrder(order: Order): Promise<void> {
    return this.uploadOrders([order])
  }

  /**
   * Upload multiple orders in batch
   * @param orders - Array of orders to upload
   */
  async uploadOrders(orders: Order[]): Promise<any> {
    try {
      const response = await this.request<any>(
        `/api/pos/v1/sync/orders?tenantId=${this.config.tenantId}`,
        {
          method: 'POST',
          body: JSON.stringify({ orders }),
        }
      )

      console.log('[POS Client] Orders uploaded:', response.results)

      // If any orders failed, queue them for retry
      if (response.results.failed > 0) {
        console.warn('[POS Client] Some orders failed:', response.results.errors)
        // TODO: Implement retry queue
      }

      return response.results
    } catch (error: any) {
      console.error('[POS Client] Order upload error:', error)
      
      // Queue orders for retry when back online
      await this.queueOrdersForRetry(orders)
      
      this.config.onError(error)
      throw error
    }
  }

  /**
   * Download orders from server
   * @param incremental - If true, only fetch changes since last sync
   * @param limit - Maximum number of orders to fetch
   * @param status - Filter by order status
   */
  async downloadOrders(
    incremental: boolean = false,
    limit: number = 100,
    status?: string
  ): Promise<any[]> {
    try {
      const params = new URLSearchParams({
        tenantId: this.config.tenantId,
        limit: limit.toString(),
      })

      if (incremental && this.lastOrderSyncAt) {
        params.append('lastSyncAt', this.lastOrderSyncAt)
      }

      if (status) {
        params.append('status', status)
      }

      const response = await this.request<{ success: boolean; data: any }>(
        `/api/pos/v1/sync/orders?${params.toString()}`
      )

      this.lastOrderSyncAt = response.data.syncTimestamp

      console.log(`[POS Client] Downloaded ${response.data.count} orders`)

      return response.data.orders
    } catch (error: any) {
      console.error('[POS Client] Order download error:', error)
      this.config.onError(error)
      throw error
    }
  }

  // ==========================================================================
  // LOCAL STORAGE (TO BE IMPLEMENTED BY USER)
  // ==========================================================================

  /**
   * Store master data locally
   * Implement based on your storage solution (IndexedDB, SQLite, AsyncStorage, etc.)
   */
  private async storeMasterDataLocally(data: MasterData): Promise<void> {
    // TODO: Implement local storage
    // Examples:
    // - IndexedDB for web/Electron
    // - SQLite for React Native/Electron
    // - AsyncStorage for React Native
    // - LocalStorage for simple web apps
    console.log('[POS Client] Storing master data locally...')
  }

  /**
   * Queue orders for retry when offline
   * Implement based on your storage solution
   */
  private async queueOrdersForRetry(orders: Order[]): Promise<void> {
    // TODO: Implement queue system
    // Store in local database and retry when online
    console.log(`[POS Client] Queued ${orders.length} order(s) for retry`)
  }

  /**
   * Process retry queue
   * Call this when coming back online
   */
  async processRetryQueue(): Promise<void> {
    // TODO: Implement retry logic
    // 1. Get queued orders from local storage
    // 2. Try to upload each order
    // 3. Remove successful orders from queue
    // 4. Keep failed orders for next retry
    console.log('[POS Client] Processing retry queue...')
  }

  // ==========================================================================
  // NETWORK INFO (PLATFORM-SPECIFIC)
  // ==========================================================================

  /**
   * Get local IP address
   * Implement based on your platform
   */
  private async getLocalIP(): Promise<string | undefined> {
    // TODO: Implement based on platform
    // React Native: react-native-device-info
    // Electron: require('os').networkInterfaces()
    // Web: Use WebRTC (see heartbeat example)
    // Node.js: require('os').networkInterfaces()
    return undefined
  }

  /**
   * Get MAC address
   * Implement based on your platform
   */
  private async getMacAddress(): Promise<string | undefined> {
    // TODO: Implement based on platform
    // React Native: react-native-device-info
    // Electron: require('node-mac-address') or os.networkInterfaces()
    // Web: Not available for security reasons
    // Node.js: os.networkInterfaces()
    return undefined
  }

  // ==========================================================================
  // LIFECYCLE MANAGEMENT
  // ==========================================================================

  /**
   * Cleanup and disconnect
   */
  disconnect() {
    this.stopHeartbeat()
    this.stopAutoSync()
    console.log('[POS Client] Disconnected')
  }

  /**
   * Reset sync state (useful for testing or full re-sync)
   */
  resetSyncState() {
    this.lastMasterSyncAt = undefined
    this.lastOrderSyncAt = undefined
    console.log('[POS Client] Sync state reset')
  }
}

// ============================================================================
// USAGE EXAMPLE
// ============================================================================

/**
 * Example: Initialize and use POS Client
 */
async function initializePOSDevice() {
  // Initialize POS client
  const posClient = new POSClient({
    apiBaseUrl: 'https://your-domain.com',
    tenantId: 'tenant_123',
    deviceId: 'device_456',
    apiKey: 'pos_abc123...',
    heartbeatInterval: 2, // 2 minutes
    syncInterval: 5, // 5 minutes
    onError: (error) => {
      console.error('POS Error:', error)
      // Show notification to user
    },
    onSyncComplete: (data) => {
      console.log('Sync complete:', data)
      // Update UI
    },
  })

  // Start heartbeat and auto-sync
  posClient.startHeartbeat()
  posClient.startAutoSync()

  // Or manually sync
  try {
    // Full sync on app start
    const masterData = await posClient.syncMasterData(false)
    console.log('Products:', masterData.products?.length)
    console.log('Categories:', masterData.categories?.length)

    // Incremental sync (only changes)
    await posClient.syncMasterData(true)

    // Partial sync (specific data)
    await posClient.syncMasterData(false, ['products', 'categories'])
  } catch (error) {
    console.error('Sync failed:', error)
  }

  // Upload order when completed
  const order: Order = {
    orderNumber: 'ORD-2025-001',
    orderType: 'DINE_IN',
    orderStatus: 'COMPLETED',
    customerId: 'cust_123',
    employeeId: 'emp_456',
    tableNumber: 'T5',
    totalAmount: 25.5,
    subtotal: 23.0,
    taxAmount: 2.5,
    paymentStatus: 'PAID',
    paymentMethod: 'CASH',
    items: [
      {
        productId: 'prod_001',
        quantity: 2,
        unitPrice: 3.5,
        totalPrice: 7.0,
      },
    ],
  }

  try {
    await posClient.uploadOrder(order)
    console.log('Order uploaded successfully')
  } catch (error) {
    console.error('Order upload failed (will retry when online)')
  }

  // Download orders for viewing history
  try {
    const orders = await posClient.downloadOrders(false, 50)
    console.log('Downloaded orders:', orders.length)
  } catch (error) {
    console.error('Order download failed:', error)
  }

  // Check online status
  console.log('Device online:', posClient.getOnlineStatus())

  // Process retry queue (call when coming back online)
  if (posClient.getOnlineStatus()) {
    await posClient.processRetryQueue()
  }

  // Cleanup on app close
  // posClient.disconnect()

  return posClient
}

// Export for use in your app
export default initializePOSDevice

// ============================================================================
// LEGACY HEARTBEAT CODE (for reference)
// ============================================================================

export interface POSHeartbeatConfig {
  deviceId: string
  tenantId: string
  apiKey: string
  apiBaseUrl: string
  intervalMinutes?: number
  onSuccess?: (data: any) => void
  onError?: (error: Error) => void
}

export class POSHeartbeat {
  private config: Required<POSHeartbeatConfig>
  private intervalId?: NodeJS.Timeout | number
  private isRunning = false
  private consecutiveFailures = 0
  private maxConsecutiveFailures = 3

  constructor(config: POSHeartbeatConfig) {
    this.config = {
      intervalMinutes: 2,
      onSuccess: () => {},
      onError: () => {},
      ...config,
    }
  }

  /**
   * Start sending periodic heartbeats
   */
  start() {
    if (this.isRunning) {
      console.warn('[POSHeartbeat] Already running')
      return
    }

    this.isRunning = true
    console.log(`[POSHeartbeat] Starting heartbeat every ${this.config.intervalMinutes} minutes`)

    // Send initial heartbeat immediately
    this.sendHeartbeat()

    // Setup recurring heartbeat
    this.intervalId = setInterval(
      () => this.sendHeartbeat(),
      this.config.intervalMinutes * 60 * 1000
    )
  }

  /**
   * Stop sending heartbeats
   */
  stop() {
    if (!this.isRunning) {
      return
    }

    console.log('[POSHeartbeat] Stopping heartbeat')
    this.isRunning = false

    if (this.intervalId) {
      clearInterval(this.intervalId as number)
      this.intervalId = undefined
    }
  }

  /**
   * Send a single heartbeat ping
   */
  async sendHeartbeat(): Promise<void> {
    if (!this.isRunning) {
      return
    }

    try {
      const url = `${this.config.apiBaseUrl}/api/tenant/pos-devices/${this.config.deviceId}/heartbeat?tenantId=${this.config.tenantId}`

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': this.config.apiKey,
        },
        body: JSON.stringify({
          ipAddress: await this.getLocalIP(),
          macAddress: await this.getMacAddress(),
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const data = await response.json()
      
      // Reset failure counter on success
      this.consecutiveFailures = 0
      
      console.log('[POSHeartbeat] Heartbeat sent successfully:', data.timestamp)
      this.config.onSuccess(data)

    } catch (error) {
      this.consecutiveFailures++
      
      console.error(
        `[POSHeartbeat] Heartbeat failed (${this.consecutiveFailures}/${this.maxConsecutiveFailures}):`,
        error
      )
      
      const err = error instanceof Error ? error : new Error(String(error))
      this.config.onError(err)

      // Stop if too many consecutive failures
      if (this.consecutiveFailures >= this.maxConsecutiveFailures) {
        console.error('[POSHeartbeat] Too many failures, stopping heartbeat')
        this.stop()
      }
    }
  }

  /**
   * Get local IP address
   * Override this method for platform-specific implementation
   */
  protected async getLocalIP(): Promise<string | undefined> {
    try {
      // Browser implementation using WebRTC
      if (typeof window !== 'undefined' && window.RTCPeerConnection) {
        return await this.getLocalIPBrowser()
      }
      
      // Node.js implementation
      if (typeof process !== 'undefined') {
        return await this.getLocalIPNode()
      }
    } catch (error) {
      console.warn('[POSHeartbeat] Could not get local IP:', error)
    }
    
    return undefined
  }

  /**
   * Get local IP in browser using WebRTC
   */
  private async getLocalIPBrowser(): Promise<string | undefined> {
    return new Promise((resolve) => {
      try {
        const pc = new RTCPeerConnection({ iceServers: [] })
        pc.createDataChannel('')
        
        pc.createOffer()
          .then(offer => pc.setLocalDescription(offer))
          .catch(() => resolve(undefined))
        
        pc.onicecandidate = (ice) => {
          if (!ice || !ice.candidate || !ice.candidate.candidate) {
            resolve(undefined)
            return
          }
          
          const match = /([0-9]{1,3}(\.[0-9]{1,3}){3}|[a-f0-9]{1,4}(:[a-f0-9]{1,4}){7})/.exec(
            ice.candidate.candidate
          )
          
          if (match) {
            resolve(match[1])
            pc.close()
          }
        }
        
        // Timeout after 2 seconds
        setTimeout(() => {
          pc.close()
          resolve(undefined)
        }, 2000)
      } catch (error) {
        resolve(undefined)
      }
    })
  }

  /**
   * Get local IP in Node.js
   */
  private async getLocalIPNode(): Promise<string | undefined> {
    try {
      const os = await import('os')
      const interfaces = os.networkInterfaces()
      
      for (const name of Object.keys(interfaces)) {
        const iface = interfaces[name]
        if (!iface) continue
        
        for (const addr of iface) {
          // Skip internal and non-IPv4 addresses
          if (addr.family === 'IPv4' && !addr.internal) {
            return addr.address
          }
        }
      }
    } catch (error) {
      console.warn('[POSHeartbeat] Could not get Node.js IP:', error)
    }
    
    return undefined
  }

  /**
   * Get MAC address
   * Override this method for platform-specific implementation
   */
  protected async getMacAddress(): Promise<string | undefined> {
    try {
      // This is platform-specific and may require native modules
      // For Electron apps, you might use electron-mac-address
      // For React Native, you might use react-native-device-info
      
      // Example for Node.js using os module
      if (typeof process !== 'undefined') {
        const os = await import('os')
        const interfaces = os.networkInterfaces()
        
        for (const name of Object.keys(interfaces)) {
          const iface = interfaces[name]
          if (!iface) continue
          
          for (const addr of iface) {
            if (addr.mac && addr.mac !== '00:00:00:00:00:00') {
              return addr.mac
            }
          }
        }
      }
    } catch (error) {
      console.warn('[POSHeartbeat] Could not get MAC address:', error)
    }
    
    return undefined
  }

  /**
   * Check if heartbeat is currently running
   */
  isActive(): boolean {
    return this.isRunning
  }

  /**
   * Get number of consecutive failures
   */
  getConsecutiveFailures(): number {
    return this.consecutiveFailures
  }
}

// React Hook for easy integration
export function usePOSHeartbeat(config: POSHeartbeatConfig) {
  const heartbeatRef = React.useRef<POSHeartbeat | null>(null)

  React.useEffect(() => {
    // Create and start heartbeat
    heartbeatRef.current = new POSHeartbeat(config)
    heartbeatRef.current.start()

    // Cleanup on unmount
    return () => {
      if (heartbeatRef.current) {
        heartbeatRef.current.stop()
      }
    }
  }, [config.deviceId, config.tenantId, config.apiKey])

  return heartbeatRef.current
}

// Vue Composable for easy integration
export function usePOSHeartbeatVue(config: POSHeartbeatConfig) {
  const heartbeat = ref<POSHeartbeat | null>(null)

  onMounted(() => {
    heartbeat.value = new POSHeartbeat(config)
    heartbeat.value.start()
  })

  onUnmounted(() => {
    if (heartbeat.value) {
      heartbeat.value.stop()
    }
  })

  return { heartbeat }
}
