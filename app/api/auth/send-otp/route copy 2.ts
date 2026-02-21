import mainPrisma from "@/lib/prisma-main";
import { NextRequest, NextResponse } from "next/server";
// OTP/verification logic imports commented out for disabling
// import { generateOTP, sendOTPEmail } from "@/lib/email"
// import { otpStore } from "@/lib/otp-store"

/**
 * OTP and email verification is disabled in this endpoint.
 * This function simply performs basic uniqueness checks for email and tenant name,
 * then immediately responds with a "success", skipping OTP/verification steps.
 */

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, name, tenantName, plan } = body;

    // Validate input
    if (!email || !password || !name || !tenantName || !plan) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    // Normalize email to lowercase and trim
    const normalizedEmail = email.toLowerCase().trim();

    // Check if email already exists
    const existingUser = await mainPrisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return NextResponse.json({ error: "Email already registered" }, { status: 400 });
    }

    // Check if tenant slug already exists
    const slug = tenantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const existingTenant = await mainPrisma.tenant.findUnique({
      where: { slug },
    });

    if (existingTenant) {
      return NextResponse.json(
        { error: "Business name already taken. Please choose a different name." },
        { status: 400 }
      );
    }

    // OTP and email verification disabled:
    // const otp = generateOTP()
    // const expiresAt = Date.now() + 10 * 60 * 1000 // 10 minutes
    // otpStore.set(normalizedEmail, {
    //   otp,
    //   expiresAt,
    //   userData: { email: normalizedEmail, password, name, tenantName, plan }
    // })
    // await sendOTPEmail(normalizedEmail, otp, name)

    // Always return successful OTP send step (but skip real OTP and email)
    return NextResponse.json({
      success: true,
      message: "OTP step disabled. Continuing registration.",
      email: normalizedEmail,
    });
  } catch (error) {
    console.error("Send OTP error:", error);
    return NextResponse.json(
      { error: "Failed to initiate registration. Please try again." },
      { status: 500 }
    );
  }
}
