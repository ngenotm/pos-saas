import 'dotenv/config'
import mainPrisma from '../lib/prisma-main'

async function checkData() {
  try {
    const users = await mainPrisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
      },
    })

    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        databaseUrl: true,
      },
    })

    const members = await mainPrisma.tenantMember.findMany({
      select: {
        userId: true,
        tenantId: true,
        role: true,
        status: true,
      },
    })

    console.log('\n📊 Database Status:\n')
    console.log(`👤 Users: ${users.length}`)
    users.forEach(u => console.log(`  - ${u.email} (${u.id})`))
    
    console.log(`\n🏢 Tenants: ${tenants.length}`)
    tenants.forEach(t => console.log(`  - ${t.name} (${t.slug}) - Status: ${t.status}`))
    tenants.forEach(t => console.log(`    DB URL: ${t.databaseUrl || 'NOT SET'}`))
    
    console.log(`\n👥 Tenant Members: ${members.length}`)
    members.forEach(m => console.log(`  - User ${m.userId} -> Tenant ${m.tenantId} (${m.role}, ${m.status})`))
  } catch (error) {
    console.error('Error:', error)
  } finally {
    await mainPrisma.$disconnect()
  }
}

checkData()
