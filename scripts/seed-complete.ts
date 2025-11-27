import 'dotenv/config'
import { config } from 'dotenv'
import { resolve } from 'path'
import bcrypt from 'bcryptjs'
import mainPrisma from '../lib/prisma-main'
import { getTenantClient } from '../lib/tenant-context'

// Load environment variables
config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

async function main() {
  console.log('🌱 Starting complete database seeding...\n')

  try {
    // 1. Create a test user
    console.log('👤 Creating test user...')
    const hashedPassword = await bcrypt.hash('password123', 10)
    
    const user = await mainPrisma.user.upsert({
      where: { email: 'test@example.com' },
      update: {},
      create: {
        email: 'test@example.com',
        password: hashedPassword,
        name: 'Test User',
        role: 'ADMIN',
        isActive: true,
      },
    })
    console.log(`✅ User created: ${user.email} (ID: ${user.id})`)

    // 2. Create a tenant
    console.log('\n🏢 Creating tenant...')
    const dbName = 'tenant_test-store_' + Date.now()
    const tenant = await mainPrisma.tenant.upsert({
      where: { slug: 'test-store' },
      update: {},
      create: {
        name: 'Test Store',
        slug: 'test-store',
        ownerId: user.id,
        plan: 'STARTER',
        status: 'ACTIVE',
        databaseServerId: 'cmieofw4r0000houuko27b707', // Use the seeded database server ID
        databaseName: dbName,
        databaseUrl: `postgresql://postgres:postgres@localhost:5432/${dbName}`,
      },
    })
    console.log(`✅ Tenant created: ${tenant.name} (ID: ${tenant.id})`)

    // 3. Create tenant member relationship
    console.log('\n👥 Creating tenant member...')
    await mainPrisma.tenantMember.upsert({
      where: {
        tenantId_userId: {
          tenantId: tenant.id,
          userId: user.id,
        },
      },
      update: {},
      create: {
        tenantId: tenant.id,
        userId: user.id,
        role: 'OWNER',
        status: 'ACTIVE',
        joinedAt: new Date(),
      },
    })
    console.log('✅ Tenant member created')

    // 4. Create subscription
    console.log('\n💳 Creating subscription...')
    await mainPrisma.subscription.create({
      data: {
        tenantId: tenant.id,
        plan: 'STARTER',
        status: 'ACTIVE',
        amount: 0, // Free for starter
      },
    })
    console.log('✅ Subscription created')

    // 5. Seed tenant database
    console.log('\n📦 Seeding tenant database...')
    const tenantDb = await getTenantClient(user.id, tenant.id)

    // Create a store
    console.log('  🏪 Creating store...')
    const store = await tenantDb.store.create({
      data: {
        name: 'Main Store',
        address: '123 Main St',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
        country: 'USA',
        phone: '+1-555-0100',
        email: 'store@example.com',
        taxRate: 8.5,
        isActive: true,
      },
    })
    console.log(`  ✅ Store created: ${store.name}`)

    // Create categories
    console.log('  📁 Creating categories...')
    const categories = await Promise.all([
      tenantDb.category.create({
        data: { name: 'Electronics', description: 'Electronic devices and accessories', isActive: true },
      }),
      tenantDb.category.create({
        data: { name: 'Clothing', description: 'Apparel and fashion items', isActive: true },
      }),
      tenantDb.category.create({
        data: { name: 'Food & Beverage', description: 'Food and drink products', isActive: true },
      }),
    ])
    console.log(`  ✅ ${categories.length} categories created`)

    // Create products
    console.log('  📦 Creating products...')
    const products = await Promise.all([
      tenantDb.product.create({
        data: {
          name: 'Wireless Mouse',
          description: 'Ergonomic wireless mouse',
          sku: 'MOUSE-001',
          barcode: '1234567890123',
          price: 29.99,
          cost: 15.00,
          categoryId: categories[0].id,
          stock: 50,
          isActive: true,
        },
      }),
      tenantDb.product.create({
        data: {
          name: 'USB Cable',
          description: 'USB-C to USB-A cable',
          sku: 'CABLE-001',
          barcode: '1234567890124',
          price: 9.99,
          cost: 3.00,
          categoryId: categories[0].id,
          stock: 100,
          isActive: true,
        },
      }),
      tenantDb.product.create({
        data: {
          name: 'T-Shirt',
          description: 'Cotton t-shirt',
          sku: 'SHIRT-001',
          barcode: '1234567890125',
          price: 19.99,
          cost: 8.00,
          categoryId: categories[1].id,
          stock: 75,
          isActive: true,
        },
      }),
    ])
    console.log(`  ✅ ${products.length} products created`)

    // Create customers
    console.log('  👥 Creating customers...')
    const customers = await Promise.all([
      tenantDb.customer.create({
        data: {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          phone: '+1-555-0101',
          address: '456 Oak Ave',
          city: 'New York',
          state: 'NY',
          zipCode: '10002',
          country: 'USA',
          loyaltyPoints: 100,
          totalSpent: 250.00,
          visitCount: 5,
          isActive: true,
        },
      }),
      tenantDb.customer.create({
        data: {
          firstName: 'Jane',
          lastName: 'Smith',
          email: 'jane.smith@example.com',
          phone: '+1-555-0102',
          address: '789 Pine Rd',
          city: 'Brooklyn',
          state: 'NY',
          zipCode: '11201',
          country: 'USA',
          loyaltyPoints: 250,
          totalSpent: 500.00,
          visitCount: 10,
          isActive: true,
        },
      }),
      tenantDb.customer.create({
        data: {
          firstName: 'Bob',
          lastName: 'Johnson',
          email: 'bob.johnson@example.com',
          phone: '+1-555-0103',
          loyaltyPoints: 50,
          totalSpent: 100.00,
          visitCount: 2,
          isActive: true,
        },
      }),
    ])
    console.log(`  ✅ ${customers.length} customers created`)

    console.log('\n✨ Database seeding completed successfully!\n')
    console.log('📝 Test Credentials:')
    console.log('   Email: test@example.com')
    console.log('   Password: password123')
    console.log('\n🔗 Login at: http://localhost:3000/login')

  } catch (error) {
    console.error('❌ Error seeding database:', error)
    throw error
  } finally {
    await mainPrisma.$disconnect()
  }
}

main()
  .catch((error) => {
    console.error('Fatal error:', error)
    process.exit(1)
  })
