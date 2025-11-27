import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import mainPrisma from "@/lib/prisma-main"
import { TenantDatabaseManager } from "@/lib/tenant-database-manager"
import { getDatabaseServerForPlan, buildDatabaseUrl, incrementServerUsage } from "@/lib/database-servers"

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { 
      email, 
      password, 
      name, 
      tenantName, 
      tenantSlug,
      plan = "STARTER" 
    } = body

    // Validation
    if (!email || !password || !name || !tenantName) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      )
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      )
    }

    // Generate slug from tenant name if not provided
    const slug = tenantSlug || tenantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')

    // Check if email already exists
    const existingUser = await mainPrisma.user.findUnique({
      where: { email },
    })

    if (existingUser) {
      return NextResponse.json(
        { error: "Email already registered" },
        { status: 400 }
      )
    }

    // Check if tenant slug already exists
    const existingTenant = await mainPrisma.tenant.findUnique({
      where: { slug },
    })

    if (existingTenant) {
      return NextResponse.json(
        { error: "Business name already taken. Please choose another name." },
        { status: 400 }
      )
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Generate database name for tenant
    const databaseName = `tenant_${slug}_${Date.now()}`

    // Get the appropriate database server for the plan (now async)
    const dbServer = await getDatabaseServerForPlan(plan)
    
    console.log('🔧 Database Server Config:', {
      id: dbServer.id,
      host: dbServer.host,
      port: dbServer.port,
      plan: plan,
    })
    
    // Get the actual database server record to save its ID
    let databaseServerId: string | null = null
    try {
      const serverRecord = await mainPrisma.databaseServer.findUnique({
        where: { identifier: dbServer.id }
      })
      if (serverRecord) {
        databaseServerId = serverRecord.id
        console.log('📍 Database Server Record ID:', databaseServerId)
      }
    } catch (error) {
      console.error('⚠️  Could not fetch database server record:', error)
    }
    
    // Build the master database URL for this server
    const masterDatabaseUrl = `postgresql://${dbServer.user}:${dbServer.password}@${dbServer.host}:${dbServer.port}/postgres`
    
    // Build the tenant database URL (now async)
    const tenantDatabaseUrl = await buildDatabaseUrl(dbServer.id, databaseName)
    
    console.log('🗄️  Database URLs:', {
      databaseName,
      masterUrl: masterDatabaseUrl.replace(/:[^:@]+@/, ':****@'), // Hide password
      tenantUrl: tenantDatabaseUrl.replace(/:[^:@]+@/, ':****@'),
    })

    // Create tenant database on the appropriate server
    try {
      await TenantDatabaseManager.createTenantDatabase(
        masterDatabaseUrl,
        databaseName,
        dbServer.id
      )
      console.log('✅ Tenant database created successfully:', databaseName)
    } catch (error: any) {
      console.error("❌ Error creating tenant database:", error)
      console.error("Error details:", {
        message: error.message,
        code: error.code,
        stack: error.stack?.split('\n')[0],
      })
      return NextResponse.json(
        { error: "Failed to create business database", details: error.message },
        { status: 500 }
      )
    }

    // Run migrations on tenant database
    try {
      await TenantDatabaseManager.migrateTenantDatabase(tenantDatabaseUrl)
      console.log('✅ Database migrations completed')
    } catch (error: any) {
      console.error("⚠️  Error migrating tenant database:", error.message)
      // Continue - migrations can be run later
    }

    // Create user, tenant, and membership in a transaction
    try {
      console.log('🔄 Starting database transaction...')
      
      const result = await mainPrisma.$transaction(async (tx) => {
        // Create user
        console.log('👤 Creating user:', email)
        const user = await tx.user.create({
          data: {
            email,
            password: hashedPassword,
            name,
            role: "USER",
            isActive: true,
          },
        })
        console.log('✅ User created:', user.id)

        // Calculate trial end date (14 days from now)
        const trialEndsAt = new Date()
        trialEndsAt.setDate(trialEndsAt.getDate() + 14)

        // Create tenant
        console.log('🏢 Creating tenant:', tenantName)
        const tenant = await tx.tenant.create({
          data: {
            name: tenantName,
            slug,
            databaseUrl: tenantDatabaseUrl,
            databaseName,
            databaseServerId, // Link to database server
            plan,
            status: "TRIAL",
            trialEndsAt,
            ownerId: user.id,
            maxUsers: plan === "STARTER" ? 5 : plan === "PROFESSIONAL" ? 20 : 100,
            maxStores: plan === "STARTER" ? 1 : plan === "PROFESSIONAL" ? 5 : 999,
            maxProducts: plan === "STARTER" ? 100 : plan === "PROFESSIONAL" ? 1000 : 999999,
          },
        })
        console.log('✅ Tenant created:', tenant.id)

        // Create tenant membership for owner
        console.log('👥 Creating tenant membership...')
        await tx.tenantMember.create({
          data: {
            tenantId: tenant.id,
            userId: user.id,
            role: "OWNER",
            status: "ACTIVE",
            invitedBy: user.id,
            joinedAt: new Date(),
          },
        })
        console.log('✅ Tenant membership created')

        // Create initial subscription record
        console.log('💳 Creating subscription...')
        await tx.subscription.create({
          data: {
            tenantId: tenant.id,
            plan,
            status: "ACTIVE",
            amount: 0, // Free trial
            currency: "USD",
            billingCycle: "MONTHLY",
            startDate: new Date(),
            nextBillingDate: trialEndsAt,
          },
        })
        console.log('✅ Subscription created')

        return { user, tenant }
      })
      
      console.log('✅ Transaction completed successfully')
      
      // Increment server usage counter after successful tenant creation
      await incrementServerUsage(dbServer.id)

      // Return success (don't include sensitive data)
      return NextResponse.json({
        success: true,
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
        },
        tenant: {
          id: result.tenant.id,
          name: result.tenant.name,
          slug: result.tenant.slug,
          plan: result.tenant.plan,
          trialEndsAt: result.tenant.trialEndsAt,
        },
      }, { status: 201 })

    } catch (transactionError: any) {
      console.error("❌ Transaction error:", transactionError)
      console.error("Error details:", {
        message: transactionError.message,
        code: transactionError.code,
      })
      return NextResponse.json(
        { 
          error: "Failed to create tenant account", 
          details: transactionError.message 
        },
        { status: 500 }
      )
    }

  } catch (error) {
    console.error("Signup error:", error)
    return NextResponse.json(
      { error: "Failed to create account. Please try again." },
      { status: 500 }
    )
  }
}
