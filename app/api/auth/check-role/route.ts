import { NextRequest, NextResponse } from "next/server"
import mainPrisma from "@/lib/prisma-main"

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    const user = await mainPrisma.user.findUnique({
      where: { email },
      select: { role: true, isActive: true },
    })

    if (!user || !user.isActive) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    return NextResponse.json({ role: user.role })
  } catch (error) {
    console.error("Error checking user role:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
