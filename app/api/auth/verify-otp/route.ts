import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import mainPrisma from "@/lib/prisma-main"
import { TenantDatabaseManager } from "@/lib/tenant-database-manager"
import { getDatabaseServerForPlan, incrementServerUsage } from "@/lib/database-servers"
import { otpStore } from "@/lib/otp-store"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, otp } = body

    console.log(`\n=== VERIFY OTP REQUEST ===`)
    console.log(`📧 Email: ${email}`)
    console.log(`🔢 OTP: ${otp}`)

    if (!email || !otp) {
      console.log(`❌ Missing required fields`)
      return NextResponse.json(
        { error: "Email and OTP are required" },
        { status: 400 }
      )
    }

    // Normalize email to lowercase for comparison
    const normalizedEmail = email.toLowerCase().trim()

    // Check if OTP exists
    console.log(`🔍 Checking OTP for email: ${normalizedEmail}`)
    console.log(`📊 OTP Store size: ${otpStore.size}`)
    
    const storedData = otpStore.get(normalizedEmail)

    if (!storedData) {
      console.log(`❌ OTP not found for email: ${normalizedEmail}`)
      console.log(`Available emails:`, Array.from(otpStore.keys()))
      return NextResponse.json(
        { error: "OTP not found or expired. Please request a new one." },
        { status: 400 }
      )
    }

    console.log(`✅ OTP found in store`)
    console.log(`🕐 Expires at: ${new Date(storedData.expiresAt).toLocaleString()}`)
    console.log(`⏰ Current time: ${new Date().toLocaleString()}`)

    // Verify OTP
    if (storedData.otp !== otp) {
      console.log(`❌ Invalid OTP`)
      return NextResponse.json(
        { error: "Invalid OTP" },
        { status: 400 }
      )
    }

    // Check if expired
    if (Date.now() > storedData.expiresAt) {
      console.log(`❌ OTP expired`)
      otpStore.delete(normalizedEmail)
      return NextResponse.json(
        { error: "OTP expired. Please request a new one." },
        { status: 400 }
      )
    }

    console.log(`✅ OTP verified successfully`)

    // Get user data from OTP store
    const { password, name, tenantName, plan } = storedData.userData

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create slug from tenant name
    const slug = tenantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")

    // Get database server for plan
    const dbServer = await getDatabaseServerForPlan(plan)
    if (!dbServer) {
      return NextResponse.json(
        { error: "No available database server for the selected plan" },
        { status: 500 }
      )
    }

    // Connect to 'postgres' database to create new tenant database
    const masterDatabaseUrl = `postgresql://${dbServer.user}:${dbServer.password}@${dbServer.host}:${dbServer.port}/postgres`
    const databaseName = `tenant_${slug}_${Date.now()}`

    console.log(`📝 Creating tenant database: ${databaseName}`)

    // Create tenant database
    let tenantInfo
    try {
      tenantInfo = await TenantDatabaseManager.createTenantDatabase(
        masterDatabaseUrl,
        databaseName
      )
      console.log(`✅ Tenant database created: ${databaseName}`)
    } catch (error: any) {
      console.error("Failed to create business database:", error)
      return NextResponse.json(
        { error: `Failed to create business database: ${error.message}` },
        { status: 500 }
      )
    }

    // Run migrations on tenant database
    try {
      console.log(`🔄 Running migrations on tenant database...`)
      await TenantDatabaseManager.migrateTenantDatabase(tenantInfo.databaseUrl)
      console.log(`✅ Migrations completed successfully`)
      
      // Seed default accounts
      console.log(`🌱 Seeding default accounts...`)
      await TenantDatabaseManager.seedDefaultAccounts(tenantInfo.databaseUrl)
      console.log(`✅ Default accounts seeded successfully`)
      
      // Seed default store
      console.log(`🏪 Seeding default store...`)
      await TenantDatabaseManager.seedDefaultStore(tenantInfo.databaseUrl, tenantName)
      console.log(`✅ Default store seeded successfully`)
      
      // Seed appointment system
      console.log(`📅 Seeding appointment system...`)
      await TenantDatabaseManager.seedAppointmentSystem(tenantInfo.databaseUrl)
      console.log(`✅ Appointment system seeded successfully`)
    } catch (error: any) {
      console.error("Migration/seeding error:", error)
      
      // Clean up database if migration failed
      try {
        await TenantDatabaseManager.deleteTenantDatabase(masterDatabaseUrl, databaseName)
      } catch (cleanupError) {
        console.error("Cleanup error:", cleanupError)
      }

      return NextResponse.json(
        { error: `Failed to initialize business database: ${error.message}` },
        { status: 500 }
      )
    }

    // Create user and tenant in transaction
    try {
      const result = await mainPrisma.$transaction(async (tx) => {
        // Create user
        const user = await tx.user.create({
          data: {
            email: normalizedEmail,
            password: hashedPassword,
            name,
            role: "USER",
            isActive: true,
            emailVerified: new Date(),
          },
        })

        // Create tenant
        const tenant = await tx.tenant.create({
          data: {
            name: tenantName,
            slug,
            databaseUrl: tenantInfo.databaseUrl,
            databaseName,
            databaseServerId: dbServer.dbId,
            plan: plan as "STARTER" | "PROFESSIONAL" | "ENTERPRISE",
            status: "TRIAL",
            ownerId: user.id,
            trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
            maxUsers: plan === "STARTER" ? 5 : plan === "PROFESSIONAL" ? 20 : 100,
            maxStores: plan === "STARTER" ? 1 : plan === "PROFESSIONAL" ? 5 : 999,
            maxProducts: plan === "STARTER" ? 100 : plan === "PROFESSIONAL" ? 1000 : 999999,
          },
        })

        // Create tenant membership
        await tx.tenantMember.create({
          data: {
            tenantId: tenant.id,
            userId: user.id,
            role: "OWNER",
            status: "ACTIVE",
            joinedAt: new Date(),
          },
        })

        // Create subscription
        await tx.subscription.create({
          data: {
            tenantId: tenant.id,
            plan: plan as "STARTER" | "PROFESSIONAL" | "ENTERPRISE",
            status: "ACTIVE",
            amount: 0,
            currency: "USD",
            billingCycle: "MONTHLY",
            startDate: new Date(),
            nextBillingDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          },
        })

        return { user, tenant }
      })

      // Increment server usage counter
      if (dbServer.dbId) {
        await incrementServerUsage(dbServer.dbId)
      }

      // Create employee record for the owner in tenant database
      try {
        console.log('👔 Creating employee record for owner in tenant database...')
        
        // Delay to ensure migrations are complete
        await new Promise(resolve => setTimeout(resolve, 3000))
        
        // Get tenant database client
        const tenantPrisma = TenantDatabaseManager.getTenantClient(
          tenantInfo.databaseUrl, 
          result.tenant.id
        )

        // Verify tables exist with retry logic
        let roleCount = 0
        let retries = 3
        while (retries > 0) {
          try {
            roleCount = await tenantPrisma.role.count()
            console.log('✅ Role table accessible, count:', roleCount)
            break
          } catch (tableError: any) {
            retries--
            if (retries === 0) {
              console.error('❌ Role table not accessible after retries:', tableError.message)
              throw new Error('Role table not found. Migrations may not be complete.')
            }
            console.log(`⚠️  Role table not ready, retrying... (${retries} attempts left)`)
            await new Promise(resolve => setTimeout(resolve, 1000))
          }
        }

        // First, check if Administrator role exists, create if not
        let adminRole = await tenantPrisma.role.findFirst({
          where: { name: 'Administrator' }
        })

        if (!adminRole) {
          console.log('🔧 Creating Administrator role...')
          adminRole = await tenantPrisma.role.create({
            data: {
              name: 'Administrator',
              description: 'Full system administrator with all permissions',
              isActive: true,
              isDefault: false,
            }
          })
          console.log('✅ Administrator role created:', adminRole.id)
        } else {
          console.log('✅ Administrator role found:', adminRole.id)
        }

        // Split name into first and last name
        const nameParts = name.trim().split(' ')
        const firstName = nameParts[0] || name
        const lastName = nameParts.slice(1).join(' ') || ''

        console.log('👤 Creating employee record with user linkage:', {
          firstName,
          lastName,
          email: normalizedEmail,
          role: 'Administrator',
          roleId: adminRole.id,
          userId: result.user.id,
        })

        // Create employee record for the owner with userId already linked
        const ownerEmployee = await tenantPrisma.employee.create({
          data: {
            firstName,
            lastName,
            email: normalizedEmail,
            role: 'Administrator',
            roleId: adminRole.id,
            isActive: true,
            hiredAt: new Date(),
            userId: result.user.id, // Link to the user account immediately
          }
        })

        console.log('✅ Owner employee record created successfully!')
        console.log('   Employee ID:', ownerEmployee.id)
        console.log('   Linked to User ID:', ownerEmployee.userId)
        console.log('   Login enabled: YES')

        // Verify the employee was created correctly
        const verifyEmployee = await tenantPrisma.employee.findUnique({
          where: { id: ownerEmployee.id }
        })
        
        if (verifyEmployee && verifyEmployee.userId === result.user.id) {
          console.log('✅ Employee verification successful - user linkage confirmed')
        } else {
          console.error('⚠️  Employee verification failed - user linkage may be incorrect')
        }

        // Disconnect the tenant client after use
        await TenantDatabaseManager.disconnectTenant(result.tenant.id)
      } catch (employeeError: any) {
        console.error('⚠️  Error creating owner employee record:', employeeError)
        console.error('Error details:', {
          message: employeeError.message,
          code: employeeError.code,
          meta: employeeError.meta,
          stack: employeeError.stack?.split('\n').slice(0, 5).join('\n'),
        })
        // Don't fail the entire signup if employee creation fails
        console.error('💡 To fix this later, run: npx tsx scripts/fix-missing-owner-employees-after-signup.ts')
      }

      // Clear OTP from store using normalized email
      otpStore.delete(normalizedEmail)

      console.log(`✅ Account created successfully: ${result.user.email}`)
      console.log(`✅ OTP cleared for: ${normalizedEmail}`)

      return NextResponse.json(
        {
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
        },
        { status: 201 }
      )
    } catch (error: any) {
      console.error("Account creation error:", error)
      
      // Clean up tenant database if account creation failed
      try {
        await TenantDatabaseManager.deleteTenantDatabase(masterDatabaseUrl, databaseName)
      } catch (cleanupError) {
        console.error("Cleanup error:", cleanupError)
      }

      return NextResponse.json(
        { error: `Failed to create account: ${error.message}` },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error("Verify OTP error:", error)
    return NextResponse.json(
      { error: "An error occurred. Please try again." },
      { status: 500 }
    )
  }
}
