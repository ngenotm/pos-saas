import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function checkPurchaseModule() {
  try {
    const modules = await prisma.module.findMany({
      where: {
        OR: [
          { id: { contains: 'purchase' } },
          { name: { contains: 'Purchase' } }
        ]
      }
    })
    
    console.log('Found modules:', JSON.stringify(modules, null, 2))
    
    if (modules.length === 0) {
      console.log('\n❌ No purchase-orders module found!')
      console.log('Creating purchase-orders module...')
      
      const newModule = await prisma.module.create({
        data: {
          id: 'purchase-orders',
          name: 'Purchase Orders',
          description: 'Manage purchase orders from suppliers',
          path: '/dashboard/purchase-orders',
          icon: 'IconShoppingCart',
          isEnabled: true,
          order: 5
        }
      })
      
      console.log('✅ Created module:', newModule)
    } else {
      console.log('✅ Purchase module exists')
    }
  } catch (error) {
    console.error('Error:', error)
  } finally {
    await prisma.$disconnect()
  }
}

checkPurchaseModule()
