import 'dotenv/config'
import { getUserTenants } from '../lib/tenant-context'

async function testTenantAPI() {
  try {
    // Use one of the existing user IDs from check-data
    const userId = 'cmiep0kas000888uuevoh84jm' // store03@a.com
    
    console.log(`\n🔍 Testing getUserTenants for user: ${userId}`)
    
    const tenants = await getUserTenants(userId)
    
    console.log('\n📊 Tenants returned:')
    console.log(JSON.stringify(tenants, null, 2))
    
    if (tenants.length > 0) {
      console.log('\n✅ First tenant structure:')
      const first = tenants[0]
      console.log(`  - id: ${first.id}`)
      console.log(`  - name: ${first.name}`)
      console.log(`  - slug: ${first.slug}`)
      console.log(`  - role: ${first.role}`)
      console.log(`  - status: ${first.status}`)
      console.log(`  - subscription:`, first.subscription)
    } else {
      console.log('\n❌ No tenants found!')
    }
  } catch (error) {
    console.error('Error:', error)
  }
}

testTenantAPI()
