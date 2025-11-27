/**
 * Quick Tenant Database Migration
 * Applies schema-tenant.prisma to all tenant databases
 * Run: npx tsx scripts/quick-migrate-tenants.ts
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

// Load environment
config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

const execAsync = promisify(exec)

async function main() {
  try {
    // Import after env loaded
    const mainPrisma = (await import('../lib/prisma-main')).default
    const { buildDatabaseUrl } = await import('../lib/database-servers')

    console.log('🔄 Starting tenant migrations...\n')

    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseName: true,
        databaseServerId: true,
      }
    })

    console.log(`📦 Found ${tenants.length} tenant(s)\n`)

    for (const tenant of tenants) {
      console.log(`\n📁 ${tenant.name} (${tenant.slug})`)

      if (!tenant.databaseServerId) {
        console.log('   ⚠️  No database server - skipping')
        continue
      }

      try {
        const dbUrl = await buildDatabaseUrl(tenant.databaseName, tenant.databaseServerId)
        
        console.log('   🔄 Running Prisma push...')

        // Use db push instead of migrate (faster for development)
        const { stdout, stderr } = await execAsync(
          'npx prisma db push --schema=./prisma/schema-tenant.prisma --accept-data-loss',
          {
            env: {
              ...process.env,
              DATABASE_URL: dbUrl,
            },
          }
        )

        if (stdout.includes('database is now in sync') || stdout.includes('already in sync')) {
          console.log('   ✅ Database synced successfully')
        } else {
          console.log('   ℹ️  Output:', stdout.split('\n')[0])
        }

      } catch (error: any) {
        console.error(`   ❌ Error: ${error.message}`)
      }
    }

    console.log('\n✨ Migration complete!\n')
    await mainPrisma.$disconnect()
    process.exit(0)

  } catch (error) {
    console.error('❌ Fatal error:', error)
    process.exit(1)
  }
}

main()
