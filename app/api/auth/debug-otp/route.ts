import { NextRequest, NextResponse } from "next/server"
import { otpStore } from "@/lib/otp-store"

// Debug endpoint to check OTP store status
// Only use in development!
export async function GET(request: NextRequest) {
  // Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Not available in production" },
      { status: 403 }
    )
  }

  const entries = Array.from(otpStore.entries()).map(([email, data]) => ({
    email,
    otp: data.otp,
    expiresAt: new Date(data.expiresAt).toLocaleString(),
    expiresIn: Math.max(0, Math.floor((data.expiresAt - Date.now()) / 1000)) + "s",
    isExpired: Date.now() > data.expiresAt,
  }))

  return NextResponse.json({
    storeSize: otpStore.size,
    currentTime: new Date().toLocaleString(),
    entries,
  })
}
