// Shared OTP store for send-otp and verify-otp endpoints
// Uses file system to persist across hot reloads in development
// In production, use Redis or another persistent storage

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs'
import { join } from 'path'

export interface OTPData {
  otp: string
  expiresAt: number
  userData: {
    email: string
    password: string
    name: string
    tenantName: string
    plan: string
  }
}

const STORE_FILE = join(process.cwd(), '.next', 'otp-store.json')

// Ensure .next directory exists
if (!existsSync(join(process.cwd(), '.next'))) {
  mkdirSync(join(process.cwd(), '.next'), { recursive: true })
}

// Load store from file if exists
function loadStore(): Map<string, OTPData> {
  try {
    if (existsSync(STORE_FILE)) {
      const data = readFileSync(STORE_FILE, 'utf-8')
      const parsed = JSON.parse(data)
      const store = new Map<string, OTPData>()
      
      // Only load non-expired entries
      const now = Date.now()
      for (const [email, otpData] of Object.entries(parsed) as [string, OTPData][]) {
        if (otpData.expiresAt > now) {
          store.set(email, otpData)
        }
      }
      
      console.log(`🗄️  OTP Store loaded from file: ${store.size} entries`)
      return store
    }
  } catch (error) {
    console.error('❌ Error loading OTP store:', error)
  }
  
  console.log(`🗄️  OTP Store initialized (empty)`)
  return new Map<string, OTPData>()
}

// Save store to file
function saveStore(store: Map<string, OTPData>): void {
  try {
    const obj = Object.fromEntries(store.entries())
    writeFileSync(STORE_FILE, JSON.stringify(obj, null, 2), 'utf-8')
  } catch (error) {
    console.error('❌ Error saving OTP store:', error)
  }
}

// Store OTP data with email as key
export const otpStore = loadStore()

// Override Map methods to auto-save
const originalSet = otpStore.set.bind(otpStore)
const originalDelete = otpStore.delete.bind(otpStore)
const originalClear = otpStore.clear.bind(otpStore)

otpStore.set = function(email: string, data: OTPData) {
  const result = originalSet(email, data)
  saveStore(otpStore)
  return result
}

otpStore.delete = function(email: string) {
  const result = originalDelete(email)
  saveStore(otpStore)
  return result
}

otpStore.clear = function() {
  originalClear()
  saveStore(otpStore)
}

// Clean up expired OTPs every 5 minutes
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now()
    let cleaned = 0
    for (const [email, data] of otpStore.entries()) {
      if (now > data.expiresAt) {
        otpStore.delete(email)
        cleaned++
        console.log(`🧹 Cleaned up expired OTP for: ${email}`)
      }
    }
    if (cleaned > 0) {
      console.log(`🧹 Cleaned up ${cleaned} expired OTP(s)`)
    }
  }, 5 * 60 * 1000) // 5 minutes
}
