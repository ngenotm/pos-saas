import { NextRequest, NextResponse } from "next/server"
import mainPrisma from "@/lib/prisma-main"
import { generateOTP, sendOTPEmail } from "@/lib/email"
import { otpStore } from "@/lib/otp-store"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, password, name, tenantName, plan } = body

    // Validate input
    if (!email || !password || !name || !tenantName || !plan) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      )
    }

    // Normalize email to lowercase and trim
    const normalizedEmail = email.toLowerCase().trim()

    // Check if email already exists
    const existingUser = await mainPrisma.user.findUnique({
      where: { email: normalizedEmail },
    })

    if (existingUser) {
      return NextResponse.json(
        { error: "Email already registered" },
        { status: 400 }
      )
    }

    // Check if tenant slug already exists
    const slug = tenantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")

    const existingTenant = await mainPrisma.tenant.findUnique({
      where: { slug },
    })

    if (existingTenant) {
      return NextResponse.json(
        { error: "Business name already taken. Please choose a different name." },
        { status: 400 }
      )
    }

    // Generate OTP
    const otp = generateOTP()
    const expiresAt = Date.now() + 10 * 60 * 1000 // 10 minutes

    // Store OTP and user data temporarily (use normalized email as key)
    otpStore.set(normalizedEmail, {
      otp,
      expiresAt,
      userData: { email: normalizedEmail, password, name, tenantName, plan }
    })

    // Send OTP email
    await sendOTPEmail(normalizedEmail, otp, name)

    console.log(`🔐 OTP sent to ${normalizedEmail}: ${otp}`) // For development
    console.log(`📦 OTP Store size: ${otpStore.size}`)
    console.log(`⏰ OTP expires at: ${new Date(expiresAt).toLocaleTimeString()}`)
    console.log(`💾 OTP stored with key: ${normalizedEmail}`)

    return NextResponse.json({
      success: true,
      message: "OTP sent to your email",
      email: normalizedEmail,
    })
  } catch (error) {
    console.error("Send OTP error:", error)
    return NextResponse.json(
      { error: "Failed to send OTP. Please try again." },
      { status: 500 }
    )
  }
}
