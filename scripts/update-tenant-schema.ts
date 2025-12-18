/**
 * Migration Script: Update Tenant Database Schema
 * 
 * This script updates all existing tenant databases with new schema changes.
 * It's safe to run multiple times (uses CREATE TABLE IF NOT EXISTS and conditional ALTER statements).
 * 
 * Usage:
 *   npx tsx scripts/update-tenant-schema.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Creates new ENUM types
 *    - Creates new tables (Sales Orders, Appointments, Delivery Orders)
 *    - Adds new columns to existing tables
 *    - Creates foreign key constraints and indexes
 * 4. Reports success/failure for each tenant
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma
 * - Documentation: TENANT_SCHEMA_UPDATE_GUIDE.md
 */

// Load environment variables FIRST
import './load-env'

import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface Tenant {
  id: string
  name: string
  slug: string
  databaseUrl: string
}

async function updateTenantSchema(tenant: Tenant): Promise<void> {
  console.log(`\n📦 Updating schema for tenant: ${tenant.name} (${tenant.slug})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    // ====================================
    // CREATE ENUM TYPES
    // ====================================
    
    console.log('  � Creating ENUM types...')
    
    const enums = [
      {
        name: 'SalesOrderStatus',
        values: ['DRAFT', 'CONFIRMED', 'PROCESSING', 'PARTIALLY_DELIVERED', 'DELIVERED', 'INVOICED', 'CANCELLED', 'CLOSED']
      },
      {
        name: 'SalesOrderFulfillmentStatus',
        values: ['PENDING', 'PROCESSING', 'PARTIALLY_FULFILLED', 'FULFILLED', 'CANCELLED']
      },
      {
        name: 'DeliveryStatus',
        values: ['PENDING', 'SCHEDULED', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'CANCELLED']
      },
      {
        name: 'ResourceType',
        values: ['STAFF', 'ROOM', 'EQUIPMENT', 'VEHICLE', 'OTHER']
      },
      {
        name: 'AppointmentStatus',
        values: ['BOOKING', 'SCHEDULED', 'CONFIRMED', 'REMINDED', 'CHECKED_IN', 'IN_PROGRESS', 'CHECKOUT', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'RESCHEDULED']
      },
      {
        name: 'AppointmentPaymentStatus',
        values: ['UNPAID', 'DEPOSIT_PAID', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED']
      },
      {
        name: 'InvoiceStatus',
        values: ['DRAFT', 'SENT', 'VIEWED', 'OVERDUE', 'PAID', 'PARTIALLY_PAID', 'CANCELLED', 'VOID']
      },
      {
        name: 'InvoicePaymentStatus',
        values: ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERPAID']
      },
      {
        name: 'BillStatus',
        values: ['DRAFT', 'RECEIVED', 'OVERDUE', 'PAID', 'PARTIALLY_PAID', 'CANCELLED', 'VOID']
      },
      {
        name: 'BillPaymentStatus',
        values: ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERPAID']
      },
      {
        name: 'PurchaseOrderStatus',
        values: ['DRAFT', 'SENT', 'CONFIRMED', 'RECEIVING', 'RECEIVED', 'CANCELLED', 'CLOSED']
      },
      {
        name: 'JournalEntryStatus',
        values: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'POSTED', 'REJECTED', 'VOID']
      },
      {
        name: 'ProjectStatus',
        values: ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']
      },
      {
        name: 'TaskStatus',
        values: ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'BLOCKED', 'DONE', 'CANCELLED']
      },
      {
        name: 'TaskPriority',
        values: ['LOW', 'MEDIUM', 'HIGH', 'URGENT']
      },
      {
        name: 'TimesheetStatus',
        values: ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED']
      },
      {
        name: 'GiftCardStatus',
        values: ['ACTIVE', 'PARTIALLY_USED', 'USED', 'EXPIRED', 'CANCELLED']
      },
      {
        name: 'KitchenTicketStatus',
        values: ['PENDING', 'PREPARING', 'READY', 'SERVED', 'CANCELLED']
      },
      {
        name: 'SyncStatus',
        values: ['PENDING', 'SYNCING', 'SYNCED', 'FAILED']
      },
      {
        name: 'RefundMethod',
        values: ['CASH', 'CREDIT_CARD', 'DEBIT_CARD', 'BANK_TRANSFER', 'STORE_CREDIT', 'OTHER']
      }
    ]

    for (const enumDef of enums) {
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "${enumDef.name}" AS ENUM (${enumDef.values.map(v => `'${v}'`).join(', ')});
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)
    }
    
    // 2. Create new tables
    console.log('   📊 Creating new tables...')
    
    // Sales Orders table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS sales_orders (
        id TEXT PRIMARY KEY,
        "orderNumber" TEXT UNIQUE NOT NULL,
        "storeId" TEXT NOT NULL,
        "customerId" TEXT,
        "employeeId" TEXT,
        subtotal DECIMAL(10, 2) NOT NULL DEFAULT 0,
        tax DECIMAL(10, 2) NOT NULL DEFAULT 0,
        discount DECIMAL(10, 2) NOT NULL DEFAULT 0,
        total DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "paidAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "balanceDue" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        status "SalesOrderStatus" NOT NULL DEFAULT 'DRAFT',
        "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
        "fulfillmentStatus" "SalesOrderFulfillmentStatus" NOT NULL DEFAULT 'PENDING',
        "orderDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "dueDate" TIMESTAMP(3),
        notes TEXT,
        "createdBy" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "sales_orders_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
        CONSTRAINT "sales_orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE SET NULL,
        CONSTRAINT "sales_orders_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE SET NULL
      )
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "sales_orders_storeId_idx" ON sales_orders("storeId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "sales_orders_customerId_idx" ON sales_orders("customerId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "sales_orders_employeeId_idx" ON sales_orders("employeeId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "sales_orders_orderNumber_idx" ON sales_orders("orderNumber")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "sales_orders_orderDate_idx" ON sales_orders("orderDate")`)
    
    // Sales Order Items table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS sales_order_items (
        id TEXT PRIMARY KEY,
        "salesOrderId" TEXT NOT NULL,
        "productId" TEXT,
        "variantCombinationId" TEXT,
        name TEXT NOT NULL,
        sku TEXT,
        quantity INTEGER NOT NULL,
        "unitPrice" DECIMAL(10, 2) NOT NULL,
        "totalPrice" DECIMAL(10, 2) NOT NULL,
        "quantityFulfilled" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "sales_order_items_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES sales_orders(id) ON DELETE CASCADE,
        CONSTRAINT "sales_order_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE SET NULL,
        CONSTRAINT "sales_order_items_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
      )
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "sales_order_items_salesOrderId_idx" ON sales_order_items("salesOrderId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "sales_order_items_productId_idx" ON sales_order_items("productId")`)
    
    // Delivery Orders table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS delivery_orders (
        id TEXT PRIMARY KEY,
        "deliveryNumber" TEXT UNIQUE NOT NULL,
        "salesOrderId" TEXT UNIQUE NOT NULL,
        "storeId" TEXT NOT NULL,
        "customerId" TEXT,
        "driverId" TEXT,
        "deliveryDate" TIMESTAMP(3),
        "deliveryAddress" TEXT,
        "deliveryCity" TEXT,
        "deliveryZip" TEXT,
        "deliveryPhone" TEXT,
        "deliveryNotes" TEXT,
        status "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
        "createdBy" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "delivery_orders_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES sales_orders(id) ON DELETE CASCADE,
        CONSTRAINT "delivery_orders_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
        CONSTRAINT "delivery_orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE SET NULL,
        CONSTRAINT "delivery_orders_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES employees(id) ON DELETE SET NULL
      )
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "delivery_orders_salesOrderId_idx" ON delivery_orders("salesOrderId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "delivery_orders_storeId_idx" ON delivery_orders("storeId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "delivery_orders_customerId_idx" ON delivery_orders("customerId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "delivery_orders_driverId_idx" ON delivery_orders("driverId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "delivery_orders_deliveryDate_idx" ON delivery_orders("deliveryDate")`)
    
    // Appointment Services table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS appointment_services (
        id TEXT PRIMARY KEY,
        "storeId" TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        category TEXT,
        duration INTEGER NOT NULL,
        "bufferTime" INTEGER NOT NULL DEFAULT 0,
        "allowBooking" BOOLEAN NOT NULL DEFAULT true,
        "advanceBookingDays" INTEGER,
        price DECIMAL(10, 2) NOT NULL,
        currency TEXT NOT NULL DEFAULT 'IDR',
        deposit DECIMAL(10, 2),
        "maxCapacity" INTEGER NOT NULL DEFAULT 1,
        "displayOrder" INTEGER NOT NULL DEFAULT 0,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "appointment_services_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
      )
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_services_storeId_idx" ON appointment_services("storeId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_services_isActive_idx" ON appointment_services("isActive")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_services_category_idx" ON appointment_services(category)`)
    
    // Appointment Resources table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS appointment_resources (
        id TEXT PRIMARY KEY,
        "storeId" TEXT NOT NULL,
        type "ResourceType" NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        "employeeId" TEXT,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "defaultStartTime" TEXT,
        "defaultEndTime" TEXT,
        "displayOrder" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "appointment_resources_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
        CONSTRAINT "appointment_resources_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE SET NULL
      )
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resources_storeId_idx" ON appointment_resources("storeId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resources_type_idx" ON appointment_resources(type)`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resources_isActive_idx" ON appointment_resources("isActive")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resources_employeeId_idx" ON appointment_resources("employeeId")`)
    
    // Appointment Service Resources junction table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS appointment_service_resources (
        id TEXT PRIMARY KEY,
        "serviceId" TEXT NOT NULL,
        "resourceId" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "appointment_service_resources_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES appointment_services(id) ON DELETE CASCADE,
        CONSTRAINT "appointment_service_resources_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES appointment_resources(id) ON DELETE CASCADE,
        CONSTRAINT "appointment_service_resources_serviceId_resourceId_key" UNIQUE ("serviceId", "resourceId")
      )
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_service_resources_serviceId_idx" ON appointment_service_resources("serviceId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_service_resources_resourceId_idx" ON appointment_service_resources("resourceId")`)
    
    // Appointment Resource Time Off table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS appointment_resource_time_off (
        id TEXT PRIMARY KEY,
        "resourceId" TEXT NOT NULL,
        "startTime" TIMESTAMP(3) NOT NULL,
        "endTime" TIMESTAMP(3) NOT NULL,
        reason TEXT,
        "isRecurring" BOOLEAN NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "appointment_resource_time_off_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES appointment_resources(id) ON DELETE CASCADE
      )
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resource_time_off_resourceId_idx" ON appointment_resource_time_off("resourceId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resource_time_off_startTime_idx" ON appointment_resource_time_off("startTime")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_resource_time_off_endTime_idx" ON appointment_resource_time_off("endTime")`)
    
    // Appointments table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS appointments (
        id TEXT PRIMARY KEY,
        "storeId" TEXT NOT NULL,
        "serviceId" TEXT NOT NULL,
        "customerId" TEXT NOT NULL,
        "employeeId" TEXT,
        "appointmentNumber" TEXT NOT NULL,
        "startTime" TIMESTAMP(3) NOT NULL,
        "endTime" TIMESTAMP(3) NOT NULL,
        "actualStartTime" TIMESTAMP(3),
        "actualEndTime" TIMESTAMP(3),
        status "AppointmentStatus" NOT NULL DEFAULT 'SCHEDULED',
        "paymentStatus" "AppointmentPaymentStatus" NOT NULL DEFAULT 'UNPAID',
        "customerName" TEXT NOT NULL,
        "customerPhone" TEXT NOT NULL,
        "customerEmail" TEXT,
        price DECIMAL(10, 2) NOT NULL,
        "depositPaid" DECIMAL(10, 2),
        "totalPaid" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        notes TEXT,
        "cancelReason" TEXT,
        "noShowReason" TEXT,
        "internalNotes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "appointments_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
        CONSTRAINT "appointments_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES appointment_services(id) ON DELETE CASCADE,
        CONSTRAINT "appointments_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE CASCADE,
        CONSTRAINT "appointments_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE SET NULL,
        CONSTRAINT "appointments_appointmentNumber_storeId_key" UNIQUE ("appointmentNumber", "storeId")
      )
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_storeId_idx" ON appointments("storeId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_serviceId_idx" ON appointments("serviceId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_customerId_idx" ON appointments("customerId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_employeeId_idx" ON appointments("employeeId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_startTime_idx" ON appointments("startTime")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_endTime_idx" ON appointments("endTime")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_status_idx" ON appointments(status)`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointments_paymentStatus_idx" ON appointments("paymentStatus")`)
    
    // Appointment Service Items table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS appointment_service_items (
        id TEXT PRIMARY KEY,
        appointment_id TEXT NOT NULL,
        service_id TEXT NOT NULL,
        resource_id TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        unit_price DECIMAL(10, 2) NOT NULL,
        total_price DECIMAL(10, 2) NOT NULL,
        duration INTEGER NOT NULL,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "appointment_service_items_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
        CONSTRAINT "appointment_service_items_service_id_fkey" FOREIGN KEY (service_id) REFERENCES appointment_services(id) ON DELETE CASCADE,
        CONSTRAINT "appointment_service_items_resource_id_fkey" FOREIGN KEY (resource_id) REFERENCES appointment_resources(id) ON DELETE CASCADE
      )
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_service_items_appointment_id_idx" ON appointment_service_items(appointment_id)`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_service_items_service_id_idx" ON appointment_service_items(service_id)`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_service_items_resource_id_idx" ON appointment_service_items(resource_id)`)
    
    // Appointment History table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS appointment_history (
        id TEXT PRIMARY KEY,
        "appointmentId" TEXT NOT NULL,
        action TEXT NOT NULL,
        "oldValue" TEXT,
        "newValue" TEXT,
        reason TEXT,
        "changedBy" TEXT,
        "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "appointment_history_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES appointments(id) ON DELETE CASCADE
      )
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_history_appointmentId_idx" ON appointment_history("appointmentId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "appointment_history_changedAt_idx" ON appointment_history("changedAt")`)
    
    // 3. Add new columns to existing tables
    console.log('   🔧 Adding new columns to existing tables...')
    
    // Add new columns to orders table
    await pool.query(`
      DO $$ BEGIN
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS "isRefund" BOOLEAN DEFAULT false;
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS "originalOrderId" TEXT;
      EXCEPTION
        WHEN duplicate_column THEN null;
      END $$;
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "orders_originalOrderId_idx" ON orders("originalOrderId")`)
    
    // Add roleId to employees table
    await pool.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'employees' AND column_name = 'roleId'
        ) THEN
          ALTER TABLE employees ADD COLUMN "roleId" TEXT;
        END IF;
      END $$;
    `)
    
    await pool.query(`CREATE INDEX IF NOT EXISTS "employees_roleId_idx" ON employees("roleId")`)
    
    console.log(`  ✅ Schema update completed for ${tenant.name}`)
    
  } catch (error: any) {
    console.error(`  ❌ Error updating schema for ${tenant.name}:`, error.message)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting Tenant Schema Update...\n')
  console.log('=' .repeat(60))
  
  try {
    // Get all tenants from main database
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    console.log(`\n📊 Found ${tenants.length} tenant(s) to update\n`)

    if (tenants.length === 0) {
      console.log('⚠️  No tenants found. Exiting.')
      return
    }

    // Update each tenant
    let successCount = 0
    let failCount = 0
    const failedTenants: string[] = []

    for (const tenant of tenants) {
      try {
        await updateTenantSchema(tenant)
        successCount++
      } catch (error) {
        failCount++
        failedTenants.push(tenant.name)
        console.error(`Failed to update ${tenant.name}:`, error)
        // Continue with next tenant instead of stopping
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('\n📋 UPDATE SUMMARY')
    console.log('='.repeat(60))
    console.log(`✅ Successful: ${successCount}`)
    console.log(`❌ Failed: ${failCount}`)
    
    if (failedTenants.length > 0) {
      console.log('\n❌ Failed tenants:')
      failedTenants.forEach(name => console.log(`   - ${name}`))
    }
    
    console.log('\n' + '='.repeat(60))
    console.log('\n🎉 Update process completed!')
    
  } catch (error) {
    console.error('\n❌ Fatal error during update:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the update
main()
  .then(() => {
    console.log('\n✅ Script finished successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })

