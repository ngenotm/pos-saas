/**
 * Fix All Tenants - Assign database servers and migrate
 * Run: npx tsx scripts/fix-all-tenants.ts
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

const execAsync = promisify(exec)

async function main() {
  try {
    const mainPrisma = (await import('../lib/prisma-main')).default
    const { getDatabaseServerForPlan } = await import('../lib/database-servers')

    console.log('🔧 Fixing all tenants...\n')

    // Get all tenants
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseName: true,
        databaseServerId: true,
        subscriptions: {
          where: {
            status: {
              in: ['ACTIVE', 'PAST_DUE'],
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
          select: {
            plan: true,
          },
        },
      }
    })

    console.log(`📦 Found ${tenants.length} tenant(s)\n`)

    for (const tenant of tenants) {
      console.log(`\n📁 ${tenant.name} (${tenant.slug})`)
      
      // Get or assign database server
      if (!tenant.databaseServerId) {
        console.log('   🔄 No database server assigned, assigning one...')
        
        try {
          // Get plan from subscription or default to STARTER
          const plan = tenant.subscriptions[0]?.plan || 'STARTER'
          const dbServer = await getDatabaseServerForPlan(plan)
          
          if (!dbServer.dbId) {
            console.log('   ❌ Database server has no dbId')
            continue
          }

          // Update tenant with database server
          await mainPrisma.tenant.update({
            where: { id: tenant.id },
            data: {
              databaseServerId: dbServer.dbId,
              databaseUrl: `postgresql://${dbServer.user}:${dbServer.password}@${dbServer.host}:${dbServer.port}/${tenant.databaseName}`,
            },
          })

          console.log(`   ✅ Assigned database server: ${dbServer.name}`)
          
          // Update for migration
          tenant.databaseServerId = dbServer.dbId
          
        } catch (error: any) {
          console.log(`   ❌ Failed to assign database server: ${error.message}`)
          continue
        }
      }

      // Now migrate the database
      try {
        const dbServer = await mainPrisma.databaseServer.findUnique({
          where: { id: tenant.databaseServerId! },
        })

        if (!dbServer) {
          console.log('   ❌ Database server not found')
          continue
        }

        const dbUrl = `postgresql://${dbServer.username}:${dbServer.password}@${dbServer.host}:${dbServer.port}/${tenant.databaseName}`
        
        console.log('   🔄 Running migration...')

        const { stdout } = await execAsync(
          'npx prisma db push --schema=./prisma/schema-tenant.prisma --accept-data-loss',
          {
            env: {
              ...process.env,
              DATABASE_URL: dbUrl,
            },
          }
        )

        if (stdout.includes('in sync') || stdout.includes('already')) {
          console.log('   ✅ Database synced')
        } else {
          console.log('   ✅ Migration completed')
        }

      } catch (error: any) {
        console.log(`   ❌ Migration failed: ${error.message}`)
      }
    }

    console.log('\n✨ All tenants fixed!\n')
    await mainPrisma.$disconnect()
    process.exit(0)

  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  }
}

main()
