/**
 * Tenant Database Schema Sync Script
 * 
 * This script synchronizes all tenant databases with the latest schema-tenant.prisma
 * Adds all missing ENUM types and tables from the schema
 * 
 * Usage: npx tsx scripts/sync-tenant-database-schema.ts
 */

import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface Tenant {
  id: string
  name: string
  slug: string
  databaseUrl: string
}

async function syncTenantSchema(tenant: Tenant): Promise<void> {
  console.log(`\n📦 Syncing schema for tenant: ${tenant.name} (${tenant.slug})`)
  
  const pool = new Pool({
    connectionString: tenant.databaseUrl,
  })

  try {
    // ====================================
    // CREATE ALL MISSING ENUM TYPES
    // ====================================

    console.log('  🔄 Creating missing ENUM types...')

    // Project Management Enums
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "ProjectStatus" AS ENUM (
          'PLANNING',
          'ACTIVE',
          'ON_HOLD',
          'COMPLETED',
          'CANCELLED',
          'ARCHIVED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "ProjectPriority" AS ENUM (
          'LOW',
          'MEDIUM',
          'HIGH',
          'URGENT'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "ProjectMemberRole" AS ENUM (
          'OWNER',
          'MANAGER',
          'MEMBER',
          'VIEWER'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "TaskStatus" AS ENUM (
          'TODO',
          'IN_PROGRESS',
          'IN_REVIEW',
          'BLOCKED',
          'DONE',
          'CANCELLED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "TaskPriority" AS ENUM (
          'LOW',
          'MEDIUM',
          'HIGH',
          'URGENT'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "TimesheetStatus" AS ENUM (
          'DRAFT',
          'SUBMITTED',
          'APPROVED',
          'REJECTED',
          'INVOICED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    // POS Enhancement Enums
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "OrderType" AS ENUM (
          'WALK_IN',
          'TAKEAWAY',
          'DELIVERY',
          'DINE_IN',
          'RESERVATION',
          'WHOLESALE'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "RefundReason" AS ENUM (
          'CUSTOMER_REQUEST',
          'DEFECTIVE_PRODUCT',
          'WRONG_ITEM',
          'DAMAGED_IN_TRANSIT',
          'NOT_AS_DESCRIBED',
          'DUPLICATE_ORDER',
          'OTHER'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "CashDrawerActionType" AS ENUM (
          'OPEN_SHIFT',
          'CLOSE_SHIFT',
          'CASH_IN',
          'CASH_OUT',
          'PAYOUT',
          'SALE',
          'REFUND'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "GiftCardStatus" AS ENUM (
          'ACTIVE',
          'INACTIVE',
          'EXPIRED',
          'DEPLETED',
          'CANCELLED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)
    
    console.log('  ✅ All ENUM types created')

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "CouponType" AS ENUM (
          'PERCENTAGE',
          'FIXED_AMOUNT',
          'FREE_SHIPPING',
          'FREE_PRODUCT',
          'BUY_X_GET_Y'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "LoyaltyTransactionType" AS ENUM (
          'EARN',
          'REDEEM',
          'EXPIRE',
          'ADJUST',
          'BONUS'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "ReceiptType" AS ENUM (
          'SALE',
          'REFUND',
          'QUOTE',
          'INVOICE',
          'PACKING_SLIP'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "DeliveryStatus" AS ENUM (
          'PENDING',
          'ASSIGNED',
          'PICKED_UP',
          'IN_TRANSIT',
          'DELIVERED',
          'FAILED',
          'CANCELLED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "KitchenTicketStatus" AS ENUM (
          'NEW',
          'PREPARING',
          'READY',
          'SERVED',
          'CANCELLED'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "SyncStatus" AS ENUM (
          'PENDING',
          'SYNCED',
          'FAILED',
          'CONFLICT'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `)

    console.log('  ✅ ENUM types created successfully')

    // ====================================
    // CREATE ALL MISSING TABLES
    // ====================================

    console.log('  🔄 Creating missing tables...')

    // Check if appointment system tables exist
    const appointmentTablesCheck = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('appointments', 'appointment_services', 'appointment_resources')
    `)
    
    const hasAppointmentSystem = appointmentTablesCheck.rows.length === 3

    if (hasAppointmentSystem) {
      console.log('  📅 Appointment system detected, adding related tables...')
      
      try {
        // Appointment Service Items
        await pool.query(`
          CREATE TABLE IF NOT EXISTS appointment_service_items (
            id TEXT PRIMARY KEY,
            "appointmentId" TEXT NOT NULL,
            "serviceId" TEXT NOT NULL,
            "resourceId" TEXT,
            "startTime" TIMESTAMP(3) NOT NULL,
            "endTime" TIMESTAMP(3) NOT NULL,
            "actualStartTime" TIMESTAMP(3),
            "actualEndTime" TIMESTAMP(3),
            price DECIMAL(10, 2) NOT NULL,
            duration INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'SCHEDULED',
            notes TEXT,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "appointment_service_items_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES appointments(id) ON DELETE CASCADE,
            CONSTRAINT "appointment_service_items_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES appointment_services(id) ON DELETE CASCADE,
            CONSTRAINT "appointment_service_items_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES appointment_resources(id) ON DELETE SET NULL
          )
        `)

        await pool.query(`
          CREATE INDEX IF NOT EXISTS "appointment_service_items_appointmentId_idx" ON appointment_service_items("appointmentId")
        `)

        await pool.query(`
          CREATE INDEX IF NOT EXISTS "appointment_service_items_serviceId_idx" ON appointment_service_items("serviceId")
        `)

        await pool.query(`
          CREATE INDEX IF NOT EXISTS "appointment_service_items_resourceId_idx" ON appointment_service_items("resourceId")
        `)

        // Appointment History
        await pool.query(`
          CREATE TABLE IF NOT EXISTS appointment_history (
            id TEXT PRIMARY KEY,
            "appointmentId" TEXT NOT NULL,
            "oldStatus" TEXT,
            "newStatus" TEXT NOT NULL,
            "changedBy" TEXT,
            "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            reason TEXT,
            notes TEXT,
            CONSTRAINT "appointment_history_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES appointments(id) ON DELETE CASCADE
          )
        `)

        await pool.query(`
          CREATE INDEX IF NOT EXISTS "appointment_history_appointmentId_idx" ON appointment_history("appointmentId")
        `)

        // Appointment Settings
        await pool.query(`
          CREATE TABLE IF NOT EXISTS appointment_settings (
            id TEXT PRIMARY KEY,
            "storeId" TEXT UNIQUE NOT NULL,
            "allowOnlineBooking" BOOLEAN NOT NULL DEFAULT true,
            "requireDeposit" BOOLEAN NOT NULL DEFAULT false,
            "depositPercentage" DECIMAL(5, 2) DEFAULT 0,
            "minAdvanceBookingMinutes" INTEGER DEFAULT 60,
            "maxAdvanceBookingDays" INTEGER DEFAULT 90,
            "allowCancellation" BOOLEAN NOT NULL DEFAULT true,
            "cancellationHours" INTEGER DEFAULT 24,
            "sendConfirmationEmail" BOOLEAN NOT NULL DEFAULT true,
            "sendReminderEmail" BOOLEAN NOT NULL DEFAULT true,
            "reminderHours" INTEGER DEFAULT 24,
            "businessHoursStart" TEXT DEFAULT '09:00',
            "businessHoursEnd" TEXT DEFAULT '17:00',
            "slotDuration" INTEGER DEFAULT 30,
            "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "appointment_settings_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
          )
        `)
        
        console.log('  ✅ Appointment system tables created')
      } catch (error: any) {
        console.log(`  ⚠️  Could not add appointment system tables: ${error.message}`)
        // Continue with other tables - this is not critical
      }
    } else {
      console.log('  ⏭️  Skipping appointment tables (base system not present)')
    }

    // Cash Drawer Sessions
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cash_drawer_sessions (
        id TEXT PRIMARY KEY,
        "storeId" TEXT NOT NULL,
        "posDeviceId" TEXT,
        "employeeId" TEXT NOT NULL,
        "sessionNumber" TEXT UNIQUE NOT NULL,
        "openingFloat" DECIMAL(10, 2) NOT NULL,
        "closingFloat" DECIMAL(10, 2),
        "expectedFloat" DECIMAL(10, 2),
        "totalCashSales" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "totalCashIn" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "totalCashOut" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "totalRefunds" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "totalCardSales" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "totalOtherSales" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        "cashVariance" DECIMAL(10, 2),
        "isOpen" BOOLEAN NOT NULL DEFAULT true,
        "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "closedAt" TIMESTAMP(3),
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "cash_drawer_sessions_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
        CONSTRAINT "cash_drawer_sessions_posDeviceId_fkey" FOREIGN KEY ("posDeviceId") REFERENCES pos_devices(id) ON DELETE SET NULL,
        CONSTRAINT "cash_drawer_sessions_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE RESTRICT
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "cash_drawer_sessions_storeId_idx" ON cash_drawer_sessions("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "cash_drawer_sessions_posDeviceId_idx" ON cash_drawer_sessions("posDeviceId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "cash_drawer_sessions_employeeId_idx" ON cash_drawer_sessions("employeeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "cash_drawer_sessions_isOpen_idx" ON cash_drawer_sessions("isOpen")
    `)

    // Cash Drawer Actions
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cash_drawer_actions (
        id TEXT PRIMARY KEY,
        "cashDrawerSessionId" TEXT NOT NULL,
        "actionType" "CashDrawerActionType" NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        "orderId" TEXT,
        "paymentId" TEXT,
        reason TEXT,
        notes TEXT,
        "performedBy" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "cash_drawer_actions_cashDrawerSessionId_fkey" FOREIGN KEY ("cashDrawerSessionId") REFERENCES cash_drawer_sessions(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "cash_drawer_actions_cashDrawerSessionId_idx" ON cash_drawer_actions("cashDrawerSessionId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "cash_drawer_actions_actionType_idx" ON cash_drawer_actions("actionType")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "cash_drawer_actions_orderId_idx" ON cash_drawer_actions("orderId")
    `)

    // Receipt Templates
    await pool.query(`
      CREATE TABLE IF NOT EXISTS receipt_templates (
        id TEXT PRIMARY KEY,
        "storeId" TEXT NOT NULL,
        name TEXT NOT NULL,
        "receiptType" "ReceiptType" NOT NULL,
        "headerText" TEXT,
        "footerText" TEXT,
        "logoUrl" TEXT,
        "paperWidth" INTEGER NOT NULL DEFAULT 80,
        "fontSize" INTEGER NOT NULL DEFAULT 12,
        "fontFamily" TEXT NOT NULL DEFAULT 'monospace',
        "showBarcode" BOOLEAN NOT NULL DEFAULT true,
        "showQrCode" BOOLEAN NOT NULL DEFAULT false,
        "showLogo" BOOLEAN NOT NULL DEFAULT true,
        "showTaxDetails" BOOLEAN NOT NULL DEFAULT true,
        "showEmployee" BOOLEAN NOT NULL DEFAULT true,
        "showCustomer" BOOLEAN NOT NULL DEFAULT true,
        "isDefault" BOOLEAN NOT NULL DEFAULT false,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "receipt_templates_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "receipt_templates_storeId_idx" ON receipt_templates("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "receipt_templates_receiptType_idx" ON receipt_templates("receiptType")
    `)

    // Refunds
    await pool.query(`
      CREATE TABLE IF NOT EXISTS refunds (
        id TEXT PRIMARY KEY,
        "refundNumber" TEXT UNIQUE NOT NULL,
        "originalOrderId" TEXT NOT NULL,
        "customerId" TEXT,
        "employeeId" TEXT NOT NULL,
        "storeId" TEXT NOT NULL,
        subtotal DECIMAL(10, 2) NOT NULL,
        tax DECIMAL(10, 2) NOT NULL,
        total DECIMAL(10, 2) NOT NULL,
        reason "RefundReason" NOT NULL,
        "reasonNotes" TEXT,
        "restockItems" BOOLEAN NOT NULL DEFAULT true,
        restocked BOOLEAN NOT NULL DEFAULT false,
        status "OrderStatus" NOT NULL DEFAULT 'PENDING',
        "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
        "authorizedBy" TEXT,
        "authorizedAt" TIMESTAMP(3),
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "refunds_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
        CONSTRAINT "refunds_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE SET NULL,
        CONSTRAINT "refunds_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE RESTRICT
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "refunds_storeId_idx" ON refunds("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "refunds_originalOrderId_idx" ON refunds("originalOrderId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "refunds_customerId_idx" ON refunds("customerId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "refunds_employeeId_idx" ON refunds("employeeId")
    `)

    // Refund Items
    await pool.query(`
      CREATE TABLE IF NOT EXISTS refund_items (
        id TEXT PRIMARY KEY,
        "refundId" TEXT NOT NULL,
        "productId" TEXT NOT NULL,
        "variantCombinationId" TEXT,
        quantity INTEGER NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        tax DECIMAL(10, 2) NOT NULL DEFAULT 0,
        subtotal DECIMAL(10, 2) NOT NULL,
        restocked BOOLEAN NOT NULL DEFAULT false,
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "refund_items_refundId_fkey" FOREIGN KEY ("refundId") REFERENCES refunds(id) ON DELETE CASCADE,
        CONSTRAINT "refund_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE RESTRICT,
        CONSTRAINT "refund_items_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "refund_items_refundId_idx" ON refund_items("refundId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "refund_items_productId_idx" ON refund_items("productId")
    `)

    // Refund Payments
    await pool.query(`
      CREATE TABLE IF NOT EXISTS refund_payments (
        id TEXT PRIMARY KEY,
        "refundId" TEXT NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        "paymentMethodId" TEXT NOT NULL,
        "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
        "transactionId" TEXT,
        reference TEXT,
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "refund_payments_refundId_fkey" FOREIGN KEY ("refundId") REFERENCES refunds(id) ON DELETE CASCADE,
        CONSTRAINT "refund_payments_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES payment_methods(id) ON DELETE RESTRICT
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "refund_payments_refundId_idx" ON refund_payments("refundId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "refund_payments_paymentMethodId_idx" ON refund_payments("paymentMethodId")
    `)

    // Gift Cards
    await pool.query(`
      CREATE TABLE IF NOT EXISTS gift_cards (
        id TEXT PRIMARY KEY,
        "cardNumber" TEXT UNIQUE NOT NULL,
        pin TEXT,
        "initialBalance" DECIMAL(10, 2) NOT NULL,
        "currentBalance" DECIMAL(10, 2) NOT NULL,
        "customerId" TEXT,
        "recipientName" TEXT,
        "recipientEmail" TEXT,
        "senderName" TEXT,
        message TEXT,
        status "GiftCardStatus" NOT NULL DEFAULT 'INACTIVE',
        "issuedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "activatedDate" TIMESTAMP(3),
        "expiryDate" TIMESTAMP(3),
        "purchasedOrderId" TEXT,
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "gift_cards_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE SET NULL
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "gift_cards_cardNumber_idx" ON gift_cards("cardNumber")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "gift_cards_customerId_idx" ON gift_cards("customerId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "gift_cards_status_idx" ON gift_cards(status)
    `)

    // Gift Card Transactions
    await pool.query(`
      CREATE TABLE IF NOT EXISTS gift_card_transactions (
        id TEXT PRIMARY KEY,
        "giftCardId" TEXT NOT NULL,
        "orderId" TEXT,
        type TEXT NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        "balanceBefore" DECIMAL(10, 2) NOT NULL,
        "balanceAfter" DECIMAL(10, 2) NOT NULL,
        notes TEXT,
        "createdBy" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "gift_card_transactions_giftCardId_fkey" FOREIGN KEY ("giftCardId") REFERENCES gift_cards(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "gift_card_transactions_giftCardId_idx" ON gift_card_transactions("giftCardId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "gift_card_transactions_orderId_idx" ON gift_card_transactions("orderId")
    `)

    // Coupons
    await pool.query(`
      CREATE TABLE IF NOT EXISTS coupons (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        "couponType" "CouponType" NOT NULL,
        "discountValue" DECIMAL(10, 2) NOT NULL,
        "minPurchaseAmount" DECIMAL(10, 2),
        "maxDiscountAmount" DECIMAL(10, 2),
        "applicableProductIds" TEXT[] DEFAULT '{}',
        "applicableCategoryIds" TEXT[] DEFAULT '{}',
        "maxUses" INTEGER,
        "maxUsesPerCustomer" INTEGER,
        "usageCount" INTEGER NOT NULL DEFAULT 0,
        "startDate" TIMESTAMP(3) NOT NULL,
        "endDate" TIMESTAMP(3) NOT NULL,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "coupons_code_idx" ON coupons(code)
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "coupons_couponType_idx" ON coupons("couponType")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "coupons_isActive_idx" ON coupons("isActive")
    `)

    // Coupon Usages
    await pool.query(`
      CREATE TABLE IF NOT EXISTS coupon_usages (
        id TEXT PRIMARY KEY,
        "couponId" TEXT NOT NULL,
        "orderId" TEXT NOT NULL,
        "customerId" TEXT,
        "discountAmount" DECIMAL(10, 2) NOT NULL,
        "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "coupon_usages_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES coupons(id) ON DELETE CASCADE,
        CONSTRAINT "coupon_usages_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE SET NULL
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "coupon_usages_couponId_idx" ON coupon_usages("couponId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "coupon_usages_orderId_idx" ON coupon_usages("orderId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "coupon_usages_customerId_idx" ON coupon_usages("customerId")
    `)

    // Loyalty Tiers
    await pool.query(`
      CREATE TABLE IF NOT EXISTS loyalty_tiers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        "minPoints" INTEGER NOT NULL DEFAULT 0,
        "minSpent" DECIMAL(10, 2),
        "minVisits" INTEGER,
        "pointsMultiplier" DECIMAL(5, 2) NOT NULL DEFAULT 1.0,
        "discountPercent" DECIMAL(5, 2) NOT NULL DEFAULT 0,
        color TEXT NOT NULL DEFAULT '#000000',
        icon TEXT,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "loyalty_tiers_minPoints_idx" ON loyalty_tiers("minPoints")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "loyalty_tiers_isActive_idx" ON loyalty_tiers("isActive")
    `)

    // Loyalty Transactions
    await pool.query(`
      CREATE TABLE IF NOT EXISTS loyalty_transactions (
        id TEXT PRIMARY KEY,
        "customerId" TEXT NOT NULL,
        "orderId" TEXT,
        type "LoyaltyTransactionType" NOT NULL,
        points INTEGER NOT NULL,
        "pointsBefore" INTEGER NOT NULL,
        "pointsAfter" INTEGER NOT NULL,
        description TEXT,
        "expiresAt" TIMESTAMP(3),
        "createdBy" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "loyalty_transactions_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "loyalty_transactions_customerId_idx" ON loyalty_transactions("customerId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "loyalty_transactions_orderId_idx" ON loyalty_transactions("orderId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "loyalty_transactions_type_idx" ON loyalty_transactions(type)
    `)

    // Kitchen Tickets
    await pool.query(`
      CREATE TABLE IF NOT EXISTS kitchen_tickets (
        id TEXT PRIMARY KEY,
        "ticketNumber" TEXT UNIQUE NOT NULL,
        "orderId" TEXT NOT NULL,
        "orderItemId" TEXT NOT NULL,
        "storeId" TEXT NOT NULL,
        station TEXT,
        "productName" TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        modifiers TEXT,
        status "KitchenTicketStatus" NOT NULL DEFAULT 'NEW',
        priority INTEGER NOT NULL DEFAULT 0,
        "sentToKitchenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "startedAt" TIMESTAMP(3),
        "readyAt" TIMESTAMP(3),
        "servedAt" TIMESTAMP(3),
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "kitchen_tickets_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "kitchen_tickets_orderId_idx" ON kitchen_tickets("orderId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "kitchen_tickets_storeId_idx" ON kitchen_tickets("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "kitchen_tickets_status_idx" ON kitchen_tickets(status)
    `)

    // Payment Gateway Config
    await pool.query(`
      CREATE TABLE IF NOT EXISTS payment_gateway_configs (
        id TEXT PRIMARY KEY,
        "storeId" TEXT NOT NULL,
        "gatewayName" TEXT NOT NULL,
        "gatewayType" TEXT NOT NULL,
        "publicKey" TEXT,
        "secretKey" TEXT,
        "merchantId" TEXT,
        "isTestMode" BOOLEAN NOT NULL DEFAULT true,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "supportsSplit" BOOLEAN NOT NULL DEFAULT false,
        "supportsRefund" BOOLEAN NOT NULL DEFAULT true,
        "supportsCapture" BOOLEAN NOT NULL DEFAULT true,
        "minAmount" DECIMAL(10, 2),
        "maxAmount" DECIMAL(10, 2),
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "payment_gateway_configs_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "payment_gateway_configs_storeId_gatewayName_gatewayType_key" ON payment_gateway_configs("storeId", "gatewayName", "gatewayType")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "payment_gateway_configs_storeId_idx" ON payment_gateway_configs("storeId")
    `)

    // Inventory Batches
    await pool.query(`
      CREATE TABLE IF NOT EXISTS inventory_batches (
        id TEXT PRIMARY KEY,
        "productId" TEXT NOT NULL,
        "variantCombinationId" TEXT,
        "storeId" TEXT NOT NULL,
        "batchNumber" TEXT NOT NULL,
        "lotNumber" TEXT,
        "initialQuantity" INTEGER NOT NULL,
        "currentQuantity" INTEGER NOT NULL,
        "manufacturedDate" TIMESTAMP(3),
        "expiryDate" TIMESTAMP(3),
        "receivedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "costPerUnit" DECIMAL(10, 2),
        "supplierName" TEXT,
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "inventory_batches_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE,
        CONSTRAINT "inventory_batches_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL,
        CONSTRAINT "inventory_batches_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "inventory_batches_batchNumber_productId_storeId_key" ON inventory_batches("batchNumber", "productId", "storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "inventory_batches_productId_idx" ON inventory_batches("productId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "inventory_batches_storeId_idx" ON inventory_batches("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "inventory_batches_expiryDate_idx" ON inventory_batches("expiryDate")
    `)

    // Serial Numbers
    await pool.query(`
      CREATE TABLE IF NOT EXISTS serial_numbers (
        id TEXT PRIMARY KEY,
        "productId" TEXT NOT NULL,
        "variantCombinationId" TEXT,
        "storeId" TEXT NOT NULL,
        "serialNumber" TEXT UNIQUE NOT NULL,
        status TEXT NOT NULL DEFAULT 'IN_STOCK',
        "soldOrderId" TEXT,
        "soldDate" TIMESTAMP(3),
        "costPrice" DECIMAL(10, 2),
        notes TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "serial_numbers_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE,
        CONSTRAINT "serial_numbers_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL,
        CONSTRAINT "serial_numbers_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "serial_numbers_serialNumber_idx" ON serial_numbers("serialNumber")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "serial_numbers_productId_idx" ON serial_numbers("productId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "serial_numbers_storeId_idx" ON serial_numbers("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "serial_numbers_status_idx" ON serial_numbers(status)
    `)

    // POS Sync Queue
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pos_sync_queue (
        id TEXT PRIMARY KEY,
        "storeId" TEXT NOT NULL,
        "posDeviceId" TEXT,
        "entityType" TEXT NOT NULL,
        "entityId" TEXT,
        action TEXT NOT NULL,
        payload TEXT NOT NULL,
        "clientTimestamp" TIMESTAMP(3) NOT NULL,
        "localId" TEXT,
        "idempotencyKey" TEXT UNIQUE NOT NULL,
        status "SyncStatus" NOT NULL DEFAULT 'PENDING',
        attempts INTEGER NOT NULL DEFAULT 0,
        "maxAttempts" INTEGER NOT NULL DEFAULT 3,
        "errorMessage" TEXT,
        "syncedAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_sync_queue_storeId_idx" ON pos_sync_queue("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_sync_queue_posDeviceId_idx" ON pos_sync_queue("posDeviceId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_sync_queue_entityType_idx" ON pos_sync_queue("entityType")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_sync_queue_status_idx" ON pos_sync_queue(status)
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "pos_sync_queue_idempotencyKey_idx" ON pos_sync_queue("idempotencyKey")
    `)

    // Audit Logs
    await pool.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "userName" TEXT NOT NULL,
        "entityType" TEXT NOT NULL,
        "entityId" TEXT NOT NULL,
        action TEXT NOT NULL,
        changes TEXT,
        "oldValues" TEXT,
        "newValues" TEXT,
        "ipAddress" TEXT,
        "userAgent" TEXT,
        "storeId" TEXT,
        "posDeviceId" TEXT,
        reason TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "audit_logs_userId_idx" ON audit_logs("userId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "audit_logs_entityType_entityId_idx" ON audit_logs("entityType", "entityId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "audit_logs_action_idx" ON audit_logs(action)
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "audit_logs_storeId_idx" ON audit_logs("storeId")
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "audit_logs_createdAt_idx" ON audit_logs("createdAt")
    `)

    // Add loyaltyTierId to customers if not exists
    await pool.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'customers' AND column_name = 'loyaltyTierId'
        ) THEN
          ALTER TABLE customers ADD COLUMN "loyaltyTierId" TEXT;
          ALTER TABLE customers ADD CONSTRAINT "customers_loyaltyTierId_fkey" 
            FOREIGN KEY ("loyaltyTierId") REFERENCES loyalty_tiers(id) ON DELETE SET NULL;
        END IF;
      END $$;
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "customers_loyaltyTierId_idx" ON customers("loyaltyTierId")
    `)

    console.log('  ✅ All missing tables created successfully')
    console.log(`  ✅ Schema sync completed for ${tenant.name}`)

  } catch (error: any) {
    console.error(`  ❌ Error syncing schema for ${tenant.name}:`, error.message)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('🚀 Starting Tenant Database Schema Sync...\n')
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

    console.log(`\n📊 Found ${tenants.length} tenant(s) to sync\n`)

    if (tenants.length === 0) {
      console.log('⚠️  No tenants found. Exiting.')
      return
    }

    // Sync each tenant
    let successCount = 0
    let failCount = 0
    const failedTenants: string[] = []

    for (const tenant of tenants) {
      try {
        await syncTenantSchema(tenant)
        successCount++
      } catch (error) {
        failCount++
        failedTenants.push(tenant.name)
        console.error(`Failed to sync ${tenant.name}:`, error)
        // Continue with next tenant instead of stopping
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('\n📋 SYNC SUMMARY')
    console.log('='.repeat(60))
    console.log(`✅ Successful: ${successCount}`)
    console.log(`❌ Failed: ${failCount}`)
    
    if (failedTenants.length > 0) {
      console.log('\n❌ Failed tenants:')
      failedTenants.forEach(name => console.log(`   - ${name}`))
    }
    
    console.log('\n' + '='.repeat(60))
    console.log('\n🎉 Sync process completed!')
    
  } catch (error) {
    console.error('\n❌ Fatal error during sync:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run the sync
main()
  .then(() => {
    console.log('\n✅ Script finished successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })
