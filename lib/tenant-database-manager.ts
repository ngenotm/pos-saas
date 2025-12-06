import { PrismaClient } from '@prisma/client'
import { PrismaClient as TenantPrismaClient } from '@prisma/client-tenant'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

// Cache for tenant database connections
const tenantClients = new Map<string, TenantPrismaClient>()
const tenantPools = new Map<string, Pool>()

export class TenantDatabaseManager {
  /**
   * Get or create a Prisma client for a specific tenant database
   */
  static getTenantClient(databaseUrl: string, tenantId: string): TenantPrismaClient {
    // Check if we already have a client for this tenant
    if (tenantClients.has(tenantId)) {
      return tenantClients.get(tenantId)!
    }

    // Create connection pool for this tenant
    const pool = new Pool({
      connectionString: databaseUrl,
    })
    tenantPools.set(tenantId, pool)

    // Create adapter
    const adapter = new PrismaPg(pool)

    // Create new client for this tenant
    const client = new TenantPrismaClient({
      adapter,
      log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
    })

    tenantClients.set(tenantId, client)
    return client
  }

  /**
   * Disconnect a tenant client
   */
  static async disconnectTenant(tenantId: string): Promise<void> {
    const client = tenantClients.get(tenantId)
    const pool = tenantPools.get(tenantId)
    
    if (client) {
      await client.$disconnect()
      tenantClients.delete(tenantId)
    }
    
    if (pool) {
      await pool.end()
      tenantPools.delete(tenantId)
    }
  }

  /**
   * Disconnect all tenant clients
   */
  static async disconnectAll(): Promise<void> {
    const disconnectPromises = Array.from(tenantClients.values()).map((client) =>
      client.$disconnect()
    )
    const poolEndPromises = Array.from(tenantPools.values()).map((pool) =>
      pool.end()
    )
    
    await Promise.all([...disconnectPromises, ...poolEndPromises])
    tenantClients.clear()
    tenantPools.clear()
  }

  /**
   * Create a new tenant database on a specific server
   * @param masterDatabaseUrl - Connection URL to an existing database (usually 'postgres') on the target server
   * @param databaseName - Name of the new tenant database to create
   * @param serverId - Optional server identifier
   * @returns Database connection info for the newly created tenant database
   * 
   * Note: PostgreSQL requires connecting to an existing database to create new databases.
   * The masterDatabaseUrl should point to 'postgres' database, e.g.:
   * postgresql://user:pass@host:5432/postgres
   */
  static async createTenantDatabase(
    masterDatabaseUrl: string,
    databaseName: string,
    serverId?: string // Optional: which server to create on
  ): Promise<{ databaseUrl: string; serverId: string; host: string; port: number }> {
    const pool = new Pool({ connectionString: masterDatabaseUrl })

    try {
      // Check if database exists
      const checkQuery = `SELECT 1 FROM pg_database WHERE datname = $1`
      const checkResult = await pool.query(checkQuery, [databaseName])

      if (checkResult.rows.length > 0) {
        throw new Error(`Database ${databaseName} already exists`)
      }

      // Create the database
      await pool.query(`CREATE DATABASE "${databaseName}"`)

      // Parse master URL and create tenant URL
      const url = new URL(masterDatabaseUrl)
      url.pathname = `/${databaseName}`
      const tenantDatabaseUrl = url.toString()

      return {
        databaseUrl: tenantDatabaseUrl,
        serverId: serverId || 'default',
        host: url.hostname,
        port: parseInt(url.port || '5432'),
      }
    } finally {
      await pool.end()
    }
  }

  /**
   * Run migrations on tenant database using SQL CREATE TABLE statements
   * This creates all tables based on schema-tenant.prisma
   */
  static async migrateTenantDatabase(databaseUrl: string): Promise<void> {
    const pool = new Pool({ connectionString: databaseUrl })
    
    try {
      console.log('🔄 Creating tenant database tables...')
      
      // Create ENUM types first
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED', 'REFUNDED');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'REFUNDED');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "FulfillmentStatus" AS ENUM ('PENDING', 'PROCESSING', 'READY', 'COMPLETED', 'CANCELLED');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "TaxType" AS ENUM ('INCLUDE', 'EXCLUDE');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "CashRoundMethod" AS ENUM ('up', 'down', 'nearest');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "InventoryTransactionType" AS ENUM ('IN', 'OUT');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'SICK_LEAVE', 'VACATION', 'PERSONAL_LEAVE', 'HALF_DAY', 'EMERGENCY');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create payment_methods table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS payment_methods (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          "isCash" BOOLEAN NOT NULL DEFAULT false,
          "isCashRounded" BOOLEAN NOT NULL DEFAULT false,
          "cashRoundPrecision" DECIMAL(3, 2) NOT NULL DEFAULT 0,
          "cashRoundMethod" "CashRoundMethod" NOT NULL DEFAULT 'nearest',
          "isVoucher" BOOLEAN NOT NULL DEFAULT false,
          "isRounded" BOOLEAN NOT NULL DEFAULT false,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      // Create stores table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS stores (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          address TEXT,
          city TEXT,
          state TEXT,
          "zipCode" TEXT,
          country TEXT,
          phone TEXT,
          email TEXT,
          "taxRate" DECIMAL(5, 2),
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      // Create taxes table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS taxes (
          id TEXT PRIMARY KEY,
          "storeId" TEXT NOT NULL,
          name TEXT NOT NULL,
          amount DECIMAL(5, 2) NOT NULL,
          type "TaxType" NOT NULL,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "taxes_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "taxes_storeId_idx" ON taxes("storeId")
      `)

      // Create categories table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS categories (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          image TEXT,
          "parentId" TEXT,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "sortOrder" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES categories(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "categories_parentId_idx" ON categories("parentId")
      `)

      // Create products table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS products (
          id TEXT PRIMARY KEY,
          "categoryId" TEXT,
          sku TEXT UNIQUE NOT NULL,
          barcode TEXT UNIQUE,
          name TEXT NOT NULL,
          description TEXT,
          price DECIMAL(10, 2) NOT NULL,
          cost DECIMAL(10, 2),
          "compareAtPrice" DECIMAL(10, 2),
          "trackInventory" BOOLEAN NOT NULL DEFAULT true,
          stock INTEGER NOT NULL DEFAULT 0,
          "lowStockThreshold" INTEGER DEFAULT 10,
          image TEXT,
          images TEXT[],
          brand TEXT,
          weight DECIMAL(10, 2),
          "weightUnit" TEXT DEFAULT 'kg',
          taxable BOOLEAN NOT NULL DEFAULT true,
          "taxRate" DECIMAL(5, 2),
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "products_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES categories(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "products_categoryId_idx" ON products("categoryId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "products_sku_idx" ON products(sku)
      `)

      // Create product_taxes table (many-to-many relationship between products and taxes)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS product_taxes (
          id TEXT PRIMARY KEY,
          "productId" TEXT NOT NULL,
          "taxId" TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_taxes_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE,
          CONSTRAINT "product_taxes_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES taxes(id) ON DELETE CASCADE,
          CONSTRAINT "product_taxes_productId_taxId_key" UNIQUE ("productId", "taxId")
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_taxes_productId_idx" ON product_taxes("productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_taxes_taxId_idx" ON product_taxes("taxId")
      `)

      // Create product_variants table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS product_variants (
          id TEXT PRIMARY KEY,
          "productId" TEXT NOT NULL,
          name TEXT NOT NULL,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isRequired" BOOLEAN NOT NULL DEFAULT false,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_variants_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variants_productId_idx" ON product_variants("productId")
      `)

      // Create product_variant_items table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS product_variant_items (
          id TEXT PRIMARY KEY,
          "variantId" TEXT NOT NULL,
          value TEXT NOT NULL,
          "priceAdjustment" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          sku TEXT,
          stock INTEGER,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_variant_items_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES product_variants(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_items_variantId_idx" ON product_variant_items("variantId")
      `)

      // Create variant_templates table (master variant templates like "Size", "Color")
      await pool.query(`
        CREATE TABLE IF NOT EXISTS variant_templates (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      // Create variant_options table (options for templates like "Small", "Red")
      await pool.query(`
        CREATE TABLE IF NOT EXISTS variant_options (
          id TEXT PRIMARY KEY,
          "templateId" TEXT NOT NULL,
          value TEXT NOT NULL,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "variant_options_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES variant_templates(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "variant_options_templateId_idx" ON variant_options("templateId")
      `)

      // Create product_variant_dimensions table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS product_variant_dimensions (
          id TEXT PRIMARY KEY,
          "productId" TEXT NOT NULL,
          "templateId" TEXT NOT NULL,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isRequired" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_variant_dimensions_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE,
          CONSTRAINT "product_variant_dimensions_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES variant_templates(id) ON DELETE CASCADE,
          CONSTRAINT "product_variant_dimensions_productId_templateId_key" UNIQUE ("productId", "templateId")
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_dimensions_productId_idx" ON product_variant_dimensions("productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_dimensions_templateId_idx" ON product_variant_dimensions("templateId")
      `)

      // Create product_variant_combinations table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS product_variant_combinations (
          id TEXT PRIMARY KEY,
          "productId" TEXT NOT NULL,
          sku TEXT UNIQUE NOT NULL,
          barcode TEXT UNIQUE,
          price DECIMAL(10, 2) NOT NULL,
          cost DECIMAL(10, 2),
          stock INTEGER NOT NULL DEFAULT 0,
          "lowStockThreshold" INTEGER DEFAULT 10,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          image TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_variant_combinations_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_combinations_productId_idx" ON product_variant_combinations("productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_combinations_sku_idx" ON product_variant_combinations(sku)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_combinations_barcode_idx" ON product_variant_combinations(barcode)
      `)

      // Create product_variant_combination_options table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS product_variant_combination_options (
          id TEXT PRIMARY KEY,
          "combinationId" TEXT NOT NULL,
          "optionId" TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_variant_combination_options_combinationId_fkey" FOREIGN KEY ("combinationId") REFERENCES product_variant_combinations(id) ON DELETE CASCADE,
          CONSTRAINT "product_variant_combination_options_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES variant_options(id) ON DELETE CASCADE,
          CONSTRAINT "product_variant_combination_options_combinationId_optionId_key" UNIQUE ("combinationId", "optionId")
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_combination_options_combinationId_idx" ON product_variant_combination_options("combinationId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_combination_options_optionId_idx" ON product_variant_combination_options("optionId")
      `)

      // Create customers table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS customers (
          id TEXT PRIMARY KEY,
          "firstName" TEXT NOT NULL,
          "lastName" TEXT NOT NULL,
          email TEXT UNIQUE,
          phone TEXT,
          address TEXT,
          city TEXT,
          state TEXT,
          "zipCode" TEXT,
          country TEXT,
          "loyaltyPoints" INTEGER NOT NULL DEFAULT 0,
          "totalSpent" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          "visitCount" INTEGER NOT NULL DEFAULT 0,
          notes TEXT,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      // ====================================
      // ROLE-BASED ACCESS CONTROL TABLES
      // ====================================

      // Create roles table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS roles (
          id TEXT PRIMARY KEY,
          name TEXT UNIQUE NOT NULL,
          description TEXT,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "isDefault" BOOLEAN NOT NULL DEFAULT false,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      // Create modules table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS modules (
          id TEXT PRIMARY KEY,
          name TEXT UNIQUE NOT NULL,
          "displayName" TEXT NOT NULL,
          description TEXT,
          category TEXT,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "sortOrder" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      // Create role_modules junction table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS role_modules (
          id TEXT PRIMARY KEY,
          "roleId" TEXT NOT NULL,
          "moduleId" TEXT NOT NULL,
          "canRead" BOOLEAN NOT NULL DEFAULT false,
          "canWrite" BOOLEAN NOT NULL DEFAULT false,
          "canDelete" BOOLEAN NOT NULL DEFAULT false,
          "canAdmin" BOOLEAN NOT NULL DEFAULT false,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "role_modules_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES roles(id) ON DELETE CASCADE,
          CONSTRAINT "role_modules_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES modules(id) ON DELETE CASCADE
        )
      `)

      // Add unique constraint for role-module combination
      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS "role_modules_roleId_moduleId_key" ON role_modules("roleId", "moduleId")
      `)

      // Add indexes for better performance
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "role_modules_roleId_idx" ON role_modules("roleId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "role_modules_moduleId_idx" ON role_modules("moduleId")
      `)

      // Create employees table (before orders - required for foreign key)
      // Note: roleId foreign key constraint will be added later after RBAC data is seeded
      await pool.query(`
        CREATE TABLE IF NOT EXISTS employees (
          id TEXT PRIMARY KEY,
          "userId" TEXT UNIQUE,
          "firstName" TEXT NOT NULL,
          "lastName" TEXT NOT NULL,
          email TEXT UNIQUE,
          phone TEXT,
          "roleId" TEXT,
          role TEXT NOT NULL,
          "hourlyRate" DECIMAL(10, 2),
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "hiredAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      // Note: Index for roleId will be created after ALTER TABLE statements

      // Create pos_devices table (before orders - required for foreign key)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pos_devices (
          id TEXT PRIMARY KEY,
          "storeId" TEXT NOT NULL,
          "deviceName" TEXT NOT NULL,
          "deviceCode" TEXT UNIQUE NOT NULL,
          "deviceType" TEXT,
          "macAddress" TEXT,
          "ipAddress" TEXT,
          "allowedUserIds" TEXT[] DEFAULT '{}',
          "allowPayment" BOOLEAN NOT NULL DEFAULT true,
          "allowRefund" BOOLEAN NOT NULL DEFAULT false,
          "allowDiscount" BOOLEAN NOT NULL DEFAULT true,
          "allowVoid" BOOLEAN NOT NULL DEFAULT false,
          "requirePin" BOOLEAN NOT NULL DEFAULT false,
          pin TEXT,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "lastActiveAt" TIMESTAMP(3),
          notes TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "pos_devices_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_devices_storeId_idx" ON pos_devices("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_devices_deviceCode_idx" ON pos_devices("deviceCode")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_devices_isActive_idx" ON pos_devices("isActive")
      `)

      // Create orders table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS orders (
          id TEXT PRIMARY KEY,
          "storeId" TEXT NOT NULL,
          "customerId" TEXT,
          "employeeId" TEXT,
          "posDeviceId" TEXT,
          "orderNumber" TEXT UNIQUE NOT NULL,
          subtotal DECIMAL(10, 2) NOT NULL,
          tax DECIMAL(10, 2) NOT NULL,
          discount DECIMAL(10, 2) NOT NULL DEFAULT 0,
          tip DECIMAL(10, 2) NOT NULL DEFAULT 0,
          total DECIMAL(10, 2) NOT NULL,
          status "OrderStatus" NOT NULL DEFAULT 'PENDING',
          "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
          "fulfillmentStatus" "FulfillmentStatus" NOT NULL DEFAULT 'PENDING',
          "isRefund" BOOLEAN NOT NULL DEFAULT false,
          "originalOrderId" TEXT,
          notes TEXT,
          "createdBy" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "orders_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE RESTRICT,
          CONSTRAINT "orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE SET NULL,
          CONSTRAINT "orders_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE SET NULL,
          CONSTRAINT "orders_posDeviceId_fkey" FOREIGN KEY ("posDeviceId") REFERENCES pos_devices(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_storeId_idx" ON orders("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_customerId_idx" ON orders("customerId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_employeeId_idx" ON orders("employeeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_posDeviceId_idx" ON orders("posDeviceId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_orderNumber_idx" ON orders("orderNumber")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_createdAt_idx" ON orders("createdAt")
      `)

      // Note: Index for originalOrderId is created later after ALTER TABLE adds the column

      // Create order_items table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS order_items (
          id TEXT PRIMARY KEY,
          "orderId" TEXT NOT NULL,
          "productId" TEXT NOT NULL,
          "variantCombinationId" TEXT,
          quantity INTEGER NOT NULL,
          price DECIMAL(10, 2) NOT NULL,
          tax DECIMAL(10, 2) NOT NULL DEFAULT 0,
          discount DECIMAL(10, 2) NOT NULL DEFAULT 0,
          subtotal DECIMAL(10, 2) NOT NULL,
          "refundedQty" INTEGER NOT NULL DEFAULT 0,
          notes TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "order_items_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES orders(id) ON DELETE CASCADE,
          CONSTRAINT "order_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE RESTRICT,
          CONSTRAINT "order_items_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "order_items_orderId_idx" ON order_items("orderId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "order_items_productId_idx" ON order_items("productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "order_items_variantCombinationId_idx" ON order_items("variantCombinationId")
      `)

      // Create payments table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS payments (
          id TEXT PRIMARY KEY,
          "orderId" TEXT NOT NULL,
          amount DECIMAL(10, 2) NOT NULL,
          "paymentMethodId" TEXT NOT NULL,
          "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
          "transactionId" TEXT,
          reference TEXT,
          notes TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "payments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES orders(id) ON DELETE CASCADE,
          CONSTRAINT "payments_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES payment_methods(id) ON DELETE RESTRICT
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "payments_orderId_idx" ON payments("orderId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "payments_paymentMethodId_idx" ON payments("paymentMethodId")
      `)

      // Create inventory table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS inventory (
          id TEXT PRIMARY KEY,
          "storeId" TEXT NOT NULL,
          "productId" TEXT NOT NULL,
          quantity INTEGER NOT NULL,
          "lastRestocked" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "inventory_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
          CONSTRAINT "inventory_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE,
          CONSTRAINT "inventory_storeId_productId_key" UNIQUE ("storeId", "productId")
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_storeId_idx" ON inventory("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_productId_idx" ON inventory("productId")
      `)



      // Create inventory_transactions table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS inventory_transactions (
          id TEXT PRIMARY KEY,
          "productId" TEXT NOT NULL,
          "variantCombinationId" TEXT,
          "storeId" TEXT NOT NULL,
          type "InventoryTransactionType" NOT NULL,
          quantity INTEGER NOT NULL,
          "previousStock" INTEGER NOT NULL,
          "newStock" INTEGER NOT NULL,
          reason TEXT,
          "referenceNumber" TEXT,
          notes TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "inventory_transactions_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE,
          CONSTRAINT "inventory_transactions_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE CASCADE,
          CONSTRAINT "inventory_transactions_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_transactions_productId_idx" ON inventory_transactions("productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_transactions_variantCombinationId_idx" ON inventory_transactions("variantCombinationId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_transactions_storeId_idx" ON inventory_transactions("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_transactions_type_idx" ON inventory_transactions(type)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_transactions_createdAt_idx" ON inventory_transactions("createdAt")
      `)

      // Create employee_attendances table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS employee_attendances (
          id TEXT PRIMARY KEY,
          "employeeId" TEXT NOT NULL,
          "storeId" TEXT,
          "clockIn" TIMESTAMP(3) NOT NULL,
          "clockOut" TIMESTAMP(3),
          status "AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
          "workHours" DECIMAL(5, 2),
          notes TEXT,
          "approvedBy" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "employee_attendances_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE CASCADE,
          CONSTRAINT "employee_attendances_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "employee_attendances_employeeId_idx" ON employee_attendances("employeeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "employee_attendances_storeId_idx" ON employee_attendances("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "employee_attendances_clockIn_idx" ON employee_attendances("clockIn")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "employee_attendances_status_idx" ON employee_attendances(status)
      `)

      // ============================================
      // ALTER TABLE statements for existing databases
      // Add new columns that were added after initial migration
      // ============================================
      
      console.log('🔄 Adding new columns to existing tables...')
      
      // Add refund-related columns to orders table
      await pool.query(`
        DO $$ BEGIN
          -- Add isRefund column if it doesn't exist
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'orders' AND column_name = 'isRefund'
          ) THEN
            ALTER TABLE orders ADD COLUMN "isRefund" BOOLEAN NOT NULL DEFAULT false;
          END IF;
          
          -- Add originalOrderId column if it doesn't exist
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'orders' AND column_name = 'originalOrderId'
          ) THEN
            ALTER TABLE orders ADD COLUMN "originalOrderId" TEXT;
          END IF;
        END $$;
      `)
      
      // Create index for originalOrderId if it doesn't exist
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_originalOrderId_idx" ON orders("originalOrderId")
      `)
      
      // Add refundedQty column to order_items table
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'order_items' AND column_name = 'refundedQty'
          ) THEN
            ALTER TABLE order_items ADD COLUMN "refundedQty" INTEGER NOT NULL DEFAULT 0;
          END IF;
        END $$;
      `)
      
      // Add variantCombinationId column to order_items table
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'order_items' AND column_name = 'variantCombinationId'
          ) THEN
            ALTER TABLE order_items ADD COLUMN "variantCombinationId" TEXT;
            ALTER TABLE order_items ADD CONSTRAINT "order_items_variantCombinationId_fkey" 
              FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL;
          END IF;
        END $$;
      `)
      
      // Create index for variantCombinationId in order_items if it doesn't exist
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "order_items_variantCombinationId_idx" ON order_items("variantCombinationId")
      `)
      
      // Add variantCombinationId column to inventory_transactions table
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'inventory_transactions' AND column_name = 'variantCombinationId'
          ) THEN
            ALTER TABLE inventory_transactions ADD COLUMN "variantCombinationId" TEXT;
            ALTER TABLE inventory_transactions ADD CONSTRAINT "inventory_transactions_variantCombinationId_fkey" 
              FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE CASCADE;
          END IF;
        END $$;
      `)
      
      // Create index for variantCombinationId in inventory_transactions if it doesn't exist
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_transactions_variantCombinationId_idx" ON inventory_transactions("variantCombinationId")
      `)

      // Add roleId column to employees table if it doesn't exist
      // Note: Foreign key constraint is added after RBAC seeding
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
      
      // Create index for roleId in employees if it doesn't exist
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "employees_roleId_idx" ON employees("roleId")
      `)

      // Create promotions table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS promotions (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          "promotionType" TEXT NOT NULL,
          "discountValue" DECIMAL(10, 2) NOT NULL,
          "discountType" TEXT NOT NULL,
          "minQuantity" INTEGER,
          "maxQuantity" INTEGER,
          "minAmount" DECIMAL(10, 2),
          "maxAmount" DECIMAL(10, 2),
          "startDate" TIMESTAMP(3) NOT NULL,
          "endDate" TIMESTAMP(3) NOT NULL,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "maxUses" INTEGER,
          "usageCount" INTEGER NOT NULL DEFAULT 0,
          "storeId" TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "promotions_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotions_storeId_idx" ON promotions("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotions_promotionType_idx" ON promotions("promotionType")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotions_startDate_endDate_idx" ON promotions("startDate", "endDate")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotions_isActive_idx" ON promotions("isActive")
      `)

      // Create promotion_products table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS promotion_products (
          id TEXT PRIMARY KEY,
          "promotionId" TEXT NOT NULL,
          "productId" TEXT NOT NULL,
          quantity INTEGER,
          "isRequired" BOOLEAN NOT NULL DEFAULT false,
          "isFree" BOOLEAN NOT NULL DEFAULT false,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "promotion_products_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE,
          CONSTRAINT "promotion_products_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS "promotion_products_promotionId_productId_key" ON promotion_products("promotionId", "productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_products_promotionId_idx" ON promotion_products("promotionId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_products_productId_idx" ON promotion_products("productId")
      `)

      // Create promotion_categories table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS promotion_categories (
          id TEXT PRIMARY KEY,
          "promotionId" TEXT NOT NULL,
          "categoryId" TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "promotion_categories_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE,
          CONSTRAINT "promotion_categories_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES categories(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS "promotion_categories_promotionId_categoryId_key" ON promotion_categories("promotionId", "categoryId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_categories_promotionId_idx" ON promotion_categories("promotionId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_categories_categoryId_idx" ON promotion_categories("categoryId")
      `)

      // Create promotion_usages table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS promotion_usages (
          id TEXT PRIMARY KEY,
          "promotionId" TEXT NOT NULL,
          "orderId" TEXT,
          "customerId" TEXT,
          "discountAmount" DECIMAL(10, 2) NOT NULL,
          "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "promotion_usages_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE,
          CONSTRAINT "promotion_usages_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES orders(id) ON DELETE SET NULL,
          CONSTRAINT "promotion_usages_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_usages_promotionId_idx" ON promotion_usages("promotionId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_usages_orderId_idx" ON promotion_usages("orderId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_usages_customerId_idx" ON promotion_usages("customerId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_usages_usedAt_idx" ON promotion_usages("usedAt")
      `)

      // Create promotion_conditions table (for Buy X Get Y promotions)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS promotion_conditions (
          id TEXT PRIMARY KEY,
          "promotionId" TEXT NOT NULL,
          "productXId" TEXT,
          operator TEXT NOT NULL DEFAULT 'greater_than_or_eql',
          "quantityX" DECIMAL(10, 2) NOT NULL,
          "productYId" TEXT,
          "quantityY" DECIMAL(10, 2),
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "promotion_conditions_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE,
          CONSTRAINT "promotion_conditions_productXId_fkey" FOREIGN KEY ("productXId") REFERENCES products(id) ON DELETE SET NULL,
          CONSTRAINT "promotion_conditions_productYId_fkey" FOREIGN KEY ("productYId") REFERENCES products(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_conditions_promotionId_idx" ON promotion_conditions("promotionId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_conditions_productXId_idx" ON promotion_conditions("productXId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_conditions_productYId_idx" ON promotion_conditions("productYId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_conditions_isActive_idx" ON promotion_conditions("isActive")
      `)

      // Create promotion_quantity_discounts table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS promotion_quantity_discounts (
          id TEXT PRIMARY KEY,
          "promotionId" TEXT NOT NULL,
          quantity INTEGER NOT NULL,
          "discountPercent" DECIMAL(5, 2) NOT NULL,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "promotion_quantity_discounts_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_quantity_discounts_promotionId_idx" ON promotion_quantity_discounts("promotionId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_quantity_discounts_quantity_idx" ON promotion_quantity_discounts(quantity)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_quantity_discounts_isActive_idx" ON promotion_quantity_discounts("isActive")
      `)

      // Create promotion_quantity_discount_amounts table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS promotion_quantity_discount_amounts (
          id TEXT PRIMARY KEY,
          "promotionId" TEXT NOT NULL,
          quantity INTEGER NOT NULL,
          "discountPrice" DECIMAL(10, 2) NOT NULL,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "promotion_quantity_discount_amounts_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_quantity_discount_amounts_promotionId_idx" ON promotion_quantity_discount_amounts("promotionId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_quantity_discount_amounts_quantity_idx" ON promotion_quantity_discount_amounts(quantity)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "promotion_quantity_discount_amounts_isActive_idx" ON promotion_quantity_discount_amounts("isActive")
      `)

      // Create partial_quantity_fixed_prices table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS partial_quantity_fixed_prices (
          id TEXT PRIMARY KEY,
          "promotionId" TEXT NOT NULL,
          operator TEXT NOT NULL DEFAULT 'greater_than_or_eql',
          quantity INTEGER NOT NULL,
          "quantityAmt" INTEGER NOT NULL DEFAULT 0,
          "fixedPrice" DECIMAL(10, 2) NOT NULL,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "partial_quantity_fixed_prices_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES promotions(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "partial_quantity_fixed_prices_promotionId_idx" ON partial_quantity_fixed_prices("promotionId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "partial_quantity_fixed_prices_quantity_idx" ON partial_quantity_fixed_prices(quantity)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "partial_quantity_fixed_prices_isActive_idx" ON partial_quantity_fixed_prices("isActive")
      `)

      // Create partial_quantity_fixed_price_products table (many-to-many relationship)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS partial_quantity_fixed_price_products (
          id TEXT PRIMARY KEY,
          "partialQuantityFixedPriceId" TEXT NOT NULL,
          "productId" TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "partial_quantity_fixed_price_products_partialQuantityFixedPriceId_fkey" FOREIGN KEY ("partialQuantityFixedPriceId") REFERENCES partial_quantity_fixed_prices(id) ON DELETE CASCADE,
          CONSTRAINT "partial_quantity_fixed_price_products_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS "partial_quantity_fixed_price_products_partialQuantityFixedPriceId_productId_key" ON partial_quantity_fixed_price_products("partialQuantityFixedPriceId", "productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "partial_quantity_fixed_price_products_partialQuantityFixedPriceId_idx" ON partial_quantity_fixed_price_products("partialQuantityFixedPriceId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "partial_quantity_fixed_price_products_productId_idx" ON partial_quantity_fixed_price_products("productId")
      `)

      // ====================================
      // SEED ROLE-BASED ACCESS CONTROL DATA
      // ====================================
      
      console.log('🔄 Seeding roles and modules...')

      // Insert default modules
      await pool.query(`
        INSERT INTO modules (id, name, "displayName", description, category, "sortOrder") VALUES
        (gen_random_uuid()::text, 'dashboard', 'Dashboard', 'Main dashboard and overview', 'core', 1),
        (gen_random_uuid()::text, 'products', 'Products', 'Product management', 'inventory', 2),
        (gen_random_uuid()::text, 'inventory', 'Inventory', 'Stock and inventory tracking', 'inventory', 3),
        (gen_random_uuid()::text, 'orders', 'Orders', 'Order management and processing', 'sales', 4),
        (gen_random_uuid()::text, 'customers', 'Customers', 'Customer management', 'sales', 5),
        (gen_random_uuid()::text, 'suppliers', 'Suppliers', 'Supplier management', 'inventory', 6),
        (gen_random_uuid()::text, 'reports', 'Reports', 'Analytics and reporting', 'management', 7),
        (gen_random_uuid()::text, 'settings', 'Settings', 'System settings and configuration', 'management', 8),
        (gen_random_uuid()::text, 'user_management', 'User Management', 'Employee and user management', 'management', 9),
        (gen_random_uuid()::text, 'employees', 'Employees', 'Employee management and records', 'management', 10),
        (gen_random_uuid()::text, 'financial', 'Financial', 'Financial management and accounting', 'management', 11),
        (gen_random_uuid()::text, 'promotions', 'Promotions', 'Discount and promotion management', 'sales', 12),
        (gen_random_uuid()::text, 'sync', 'Data Sync', 'Data synchronization', 'core', 13)
        ON CONFLICT (name) DO NOTHING
      `)

      // Insert default roles
      await pool.query(`
        INSERT INTO roles (id, name, description, "isDefault") VALUES
        (gen_random_uuid()::text, 'Administrator', 'Full system access', false),
        (gen_random_uuid()::text, 'Store Manager', 'Store management and operations', false),
        (gen_random_uuid()::text, 'Assistant Manager', 'Assistant management role', false),
        (gen_random_uuid()::text, 'Inventory Manager', 'Inventory and product management', false),
        (gen_random_uuid()::text, 'Cashier', 'Point of sale operations', true),
        (gen_random_uuid()::text, 'Sales Associate', 'Sales and customer service', false),
        (gen_random_uuid()::text, 'Customer Service', 'Customer support and service', false),
        (gen_random_uuid()::text, 'Security', 'Security and monitoring', false),
        (gen_random_uuid()::text, 'Maintenance', 'System maintenance', false)
        ON CONFLICT (name) DO NOTHING
      `)

      // Set up default permissions for Administrator role (full access)
      await pool.query(`
        WITH admin_role AS (
          SELECT id FROM roles WHERE name = 'Administrator'
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          admin_role.id,
          modules.id,
          true,
          true,
          true,
          true
        FROM admin_role, modules
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      // Set up default permissions for Store Manager role
      await pool.query(`
        WITH manager_role AS (
          SELECT id FROM roles WHERE name = 'Store Manager'
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          manager_role.id,
          modules.id,
          true,
          CASE 
            WHEN modules.name IN ('settings', 'user_management', 'employees', 'sync') THEN false 
            ELSE true 
          END,
          CASE 
            WHEN modules.name IN ('financial', 'settings', 'user_management', 'employees', 'sync') THEN false 
            ELSE true 
          END,
          false
        FROM manager_role, modules
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      // Set up default permissions for Cashier role
      await pool.query(`
        WITH cashier_role AS (
          SELECT id FROM roles WHERE name = 'Cashier'
        ),
        cashier_modules AS (
          SELECT id FROM modules 
          WHERE name IN ('dashboard', 'products', 'inventory', 'orders', 'customers', 'promotions')
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          cashier_role.id,
          cashier_modules.id,
          true,
          CASE 
            WHEN modules.name IN ('orders', 'customers') THEN true 
            ELSE false 
          END,
          false,
          false
        FROM cashier_role, cashier_modules
        JOIN modules ON cashier_modules.id = modules.id
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      // Set up default permissions for Inventory Manager role
      await pool.query(`
        WITH inventory_role AS (
          SELECT id FROM roles WHERE name = 'Inventory Manager'
        ),
        inventory_modules AS (
          SELECT id FROM modules 
          WHERE name IN ('dashboard', 'products', 'inventory', 'orders', 'customers', 'suppliers', 'reports', 'promotions', 'sync')
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          inventory_role.id,
          inventory_modules.id,
          true,
          CASE 
            WHEN modules.name IN ('products', 'inventory', 'suppliers') THEN true 
            ELSE false 
          END,
          CASE 
            WHEN modules.name IN ('products', 'inventory') THEN true 
            ELSE false 
          END,
          false
        FROM inventory_role, inventory_modules
        JOIN modules ON inventory_modules.id = modules.id
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      // Set up default permissions for Sales Associate role
      await pool.query(`
        WITH sales_role AS (
          SELECT id FROM roles WHERE name = 'Sales Associate'
        ),
        sales_modules AS (
          SELECT id FROM modules 
          WHERE name IN ('dashboard', 'products', 'inventory', 'orders', 'customers', 'reports', 'promotions')
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          sales_role.id,
          sales_modules.id,
          true,
          CASE 
            WHEN modules.name IN ('orders', 'customers', 'promotions') THEN true 
            ELSE false 
          END,
          CASE 
            WHEN modules.name IN ('customers') THEN true 
            ELSE false 
          END,
          false
        FROM sales_role, sales_modules
        JOIN modules ON sales_modules.id = modules.id
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      console.log('✅ Roles and modules seeded successfully')

      // Add foreign key constraint for employees.roleId -> roles.id after roles are seeded
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE constraint_name = 'employees_roleId_fkey' 
            AND table_name = 'employees'
          ) THEN
            ALTER TABLE employees ADD CONSTRAINT "employees_roleId_fkey" 
              FOREIGN KEY ("roleId") REFERENCES roles(id) ON DELETE RESTRICT;
          END IF;
        END $$;
      `)

      // Seed default payment methods
      // Check if source column exists (for existing databases that still have it)
      const sourceColumnCheck = await pool.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = 'payment_methods' AND column_name = 'source'
      `)
      
      const hasSourceColumn = sourceColumnCheck.rows.length > 0
      
      if (hasSourceColumn) {
        // For existing databases that still have the source column
        await pool.query(`
          INSERT INTO payment_methods (id, name, source, "isCash", "isActive")
          VALUES 
            ('cash_001', 'Cash', 'INTERNAL', true, true),
            ('cc_001', 'Credit Card', 'INTERNAL', false, true),
            ('dc_001', 'Debit Card', 'INTERNAL', false, true),
            ('mp_001', 'Mobile Payment', 'INTERNAL', false, true),
            ('bt_001', 'Bank Transfer', 'INTERNAL', false, true),
            ('check_001', 'Check', 'INTERNAL', false, true),
            ('other_001', 'Other', 'INTERNAL', false, true)
          ON CONFLICT (id) DO NOTHING
        `)
      } else {
        // For new databases without the source column
        await pool.query(`
          INSERT INTO payment_methods (id, name, "isCash", "isActive")
          VALUES 
            ('cash_001', 'Cash', true, true),
            ('cc_001', 'Credit Card', false, true),
            ('dc_001', 'Debit Card', false, true),
            ('mp_001', 'Mobile Payment', false, true),
            ('bt_001', 'Bank Transfer', false, true),
            ('check_001', 'Check', false, true),
            ('other_001', 'Other', false, true)
          ON CONFLICT (id) DO NOTHING
        `)
      }
      
      console.log('✅ Tax tables migration completed successfully')
      console.log('✅ Payment methods seeded successfully')
      console.log('✅ Column migration completed successfully')
      console.log('✅ Tenant database tables created successfully')
    } catch (error) {
      console.error('❌ Error creating tenant database tables:', error)
      throw new Error(`Failed to create tenant database tables: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      await pool.end()
    }
  }

  /**
   * Alternative: Check if tenant database schema exists, run migration if needed
   * This is more reliable for checking schema state
   */
  static async migrateTenantDatabaseProgrammatic(databaseUrl: string, tenantId: string): Promise<void> {
    const pool = new Pool({ connectionString: databaseUrl })
    
    try {
      console.log('🔄 Checking tenant database schema...')
      
      // Check if tables already exist
      const checkResult = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'stores'
        );
      `)
      
      if (checkResult.rows[0].exists) {
        console.log('✅ Tenant database schema already exists')
        return
      }
      
      // If tables don't exist, run SQL-based migration
      console.log('📦 Schema not found, creating tables...')
      await this.migrateTenantDatabase(databaseUrl)
      
    } catch (error) {
      console.error('❌ Error checking tenant database schema:', error)
      throw error
    } finally {
      await pool.end()
    }
  }

  /**
   * Delete a tenant database
   */
  static async deleteTenantDatabase(
    masterDatabaseUrl: string,
    databaseName: string
  ): Promise<void> {
    const pool = new Pool({ connectionString: masterDatabaseUrl })

    try {
      // Terminate all connections to the database
      await pool.query(`
        SELECT pg_terminate_backend(pg_stat_activity.pid)
        FROM pg_stat_activity
        WHERE pg_stat_activity.datname = $1
        AND pid <> pg_backend_pid()
      `, [databaseName])

      // Drop the database
      await pool.query(`DROP DATABASE IF EXISTS "${databaseName}"`)
    } finally {
      await pool.end()
    }
  }

  /**
   * Check database connection
   */
  static async checkConnection(databaseUrl: string): Promise<boolean> {
    const pool = new Pool({ connectionString: databaseUrl })
    const adapter = new PrismaPg(pool)
    
    const client = new TenantPrismaClient({
      adapter,
    })

    try {
      await client.$queryRaw`SELECT 1`
      return true
    } catch (error) {
      console.error('Database connection error:', error)
      return false
    } finally {
      await client.$disconnect()
      await pool.end()
    }
  }
}

export default TenantDatabaseManager
