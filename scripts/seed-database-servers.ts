/**
 * Seed Database Servers
 * Run this script to initialize database server configurations
 * Usage: npx tsx scripts/seed-database-servers.ts
 */

// Load environment variables FIRST before any other imports
import { config } from 'dotenv'
import { resolve } from 'path'

config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

// Now import after env is loaded
import('../lib/prisma-main').then(({ default: mainPrisma }) => {
  return seedDatabaseServers(mainPrisma)
}).catch((error) => {
  console.error('Fatal error:', error)
  process.exit(1)
})

async function seedDatabaseServers(mainPrisma: any) {
  console.log('🌱 Seeding database servers...')

  try {
    // Create Starter Server
    const starterServer = await mainPrisma.databaseServer.upsert({
      where: { identifier: 'pg-starter-local' },
      update: {},
      create: {
        name: 'Starter Database Server (Local)',
        identifier: 'pg-starter-local',
        host: 'localhost',
        port: 5432,
        username: 'saas',
        password: 'pelang1',
        maxDatabases: 100,
        currentDatabases: 0,
        allowedPlans: ['STARTER'],
        isActive: true,
        isDefault: true,
        region: 'local',
        description: 'Shared PostgreSQL server for starter plan tenants',
      },
    })
    console.log('✅ Created/Updated Starter Server:', starterServer.identifier)


    const professionalServer = await mainPrisma.databaseServer.upsert({
      where: { identifier: 'pg-professional-local' },
      update: {},
      create: {
        name: 'Professional Database Server (Local)',
        identifier: 'pg-professional-local',
        host: 'localhost',
        port: 5432,
        username: 'saas',
        password: 'pelang1',
        maxDatabases: 50,
        currentDatabases: 0,
        allowedPlans: ['PROFESSIONAL'],
        isActive: true,
        isDefault: true,
        region: 'local',
        description: 'Shared PostgreSQL server for professional plan tenants',
      },
    })
    console.log('✅ Created/Updated Professional Server:', professionalServer.identifier)

    const enterpriseServer = await mainPrisma.databaseServer.upsert({
      where: { identifier: 'pg-enterprise-local' },
      update: {},
      create: {
        name: 'Enterprise Database Server (Local)',
        identifier: 'pg-enterprise-local',
        host: 'localhost',
        port: 5432,
        username: 'saas',
        password: 'pelang1',
        maxDatabases: 50,
        currentDatabases: 0,
        allowedPlans: ['ENTERPRISE'],
        isActive: true,
        isDefault: true,
        region: 'local',
        description: 'Shared PostgreSQL server for enterprise plan tenants',
      },
    })
    console.log('✅ Created/Updated Enterprise Server:', enterpriseServer.identifier)

    // Create Professional Server
    // const proServer = await mainPrisma.databaseServer.upsert({
    //   where: { identifier: 'pg-professional-local' },
    //   update: {},
    //   create: {
    //     name: 'Professional Database Server (Local)',
    //     identifier: 'pg-professional-local',
    //     host: process.env.PG_PRO_HOST || 'localhost',
    //     port: parseInt(process.env.PG_PRO_PORT || '5433'),
    //     username: process.env.PG_PRO_USER || 'postgres',
    //     password: process.env.PG_PRO_PASSWORD || 'postgres',
    //     maxDatabases: 50,
    //     currentDatabases: 0,
    //     allowedPlans: ['PROFESSIONAL'],
    //     isActive: true,
    //     isDefault: true,
    //     region: 'local',
    //     description: 'Dedicated PostgreSQL server for professional plan tenants',
    //   },
    // })
    // console.log('✅ Created/Updated Professional Server:', proServer.identifier)

    // Create Enterprise Server
    // const enterpriseServer = await mainPrisma.databaseServer.upsert({
    //   where: { identifier: 'pg-enterprise-local' },
    //   update: {},
    //   create: {
    //     name: 'Enterprise Database Server (Local)',
    //     identifier: 'pg-enterprise-local',
    //     host: process.env.PG_ENTERPRISE_HOST || 'localhost',
    //     port: parseInt(process.env.PG_ENTERPRISE_PORT || '5434'),
    //     username: process.env.PG_ENTERPRISE_USER || 'postgres',
    //     password: process.env.PG_ENTERPRISE_PASSWORD || 'postgres',
    //     maxDatabases: 10,
    //     currentDatabases: 0,
    //     allowedPlans: ['ENTERPRISE'],
    //     isActive: true,
    //     isDefault: true,
    //     region: 'local',
    //     description: 'High-performance PostgreSQL server for enterprise tenants',
    //   },
    // })
    // console.log('✅ Created/Updated Enterprise Server:', enterpriseServer.identifier)

    console.log('\n📊 Database Servers Summary:')
    const allServers = await mainPrisma.databaseServer.findMany({
      orderBy: { createdAt: 'asc' },
    })
    
    allServers.forEach((server: {
      id: string
      name: string
      identifier: string
      host: string
      port: number
      allowedPlans: string[]
      currentDatabases: number
      maxDatabases: number
      isActive: boolean
      isDefault: boolean
    }) => {
      console.log(`\n${server.name}`)
      console.log(`  ID: ${server.id}`)
      console.log(`  Identifier: ${server.identifier}`)
      console.log(`  Host: ${server.host}:${server.port}`)
      console.log(`  Plans: ${server.allowedPlans.join(', ')}`)
      console.log(`  Usage: ${server.currentDatabases}/${server.maxDatabases || '∞'}`)
      console.log(`  Status: ${server.isActive ? '🟢 Active' : '🔴 Inactive'}`)
      console.log(`  Default: ${server.isDefault ? 'Yes' : 'No'}`)
    })

    console.log('\n✅ Database servers seeded successfully!')
  } catch (error) {
    console.error('❌ Error seeding database servers:', error)
    throw error
  } finally {
    await mainPrisma.$disconnect()
  }
}
