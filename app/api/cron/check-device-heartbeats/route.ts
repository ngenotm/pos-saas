import { NextRequest, NextResponse } from "next/server"
import { checkAllTenantsHeartbeats } from "@/lib/pos-heartbeat-monitor"

/**
 * GET /api/cron/check-device-heartbeats
 * 
 * Cron job endpoint to check all POS devices across all tenants
 * and mark offline those that haven't sent a heartbeat recently.
 * 
 * This should be configured in vercel.json to run every 5 minutes.
 * 
 * Security: Protected by CRON_SECRET environment variable
 */
export async function GET(request: NextRequest) {
  try {
    // Verify cron secret for security
    const authHeader = request.headers.get("authorization")
    const cronSecret = process.env.CRON_SECRET

    if (!cronSecret) {
      console.error("[Cron] CRON_SECRET environment variable is not set")
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      )
    }

    if (authHeader !== `Bearer ${cronSecret}`) {
      console.warn("[Cron] Unauthorized heartbeat check attempt")
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    console.log("[Cron] Starting heartbeat check for all tenants...")
    const startTime = Date.now()

    // Check heartbeats for all active tenants
    // Mark devices offline if they haven't sent heartbeat in last 5 minutes
    const results = await checkAllTenantsHeartbeats(5)

    const duration = Date.now() - startTime
    const totalDevicesMarkedOffline = results.reduce(
      (sum, r) => sum + r.devicesMarkedOffline,
      0
    )

    console.log(
      `[Cron] Heartbeat check completed in ${duration}ms. ` +
      `Marked ${totalDevicesMarkedOffline} device(s) offline across ${results.length} tenant(s)`
    )

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      duration: `${duration}ms`,
      summary: {
        tenantsChecked: results.length,
        totalDevicesMarkedOffline,
        errors: results.filter(r => r.error).length,
      },
      results,
    })
  } catch (error: any) {
    console.error("[Cron] Error during heartbeat check:", error)
    return NextResponse.json(
      {
        error: error.message || "Failed to run heartbeat check",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    )
  }
}

// Allow POST as well for manual testing
export async function POST(request: NextRequest) {
  return GET(request)
}
