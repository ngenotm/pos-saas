import { PrismaClient } from '.prisma/client-main'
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

      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "OrderType" AS ENUM ('WALK_IN', 'TAKEAWAY', 'DELIVERY', 'DINE_IN', 'RESERVATION', 'WHOLESALE');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "ProductType" AS ENUM ('SIMPLE', 'COMBO');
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
          "productType" "ProductType" NOT NULL DEFAULT 'SIMPLE',
          "allowComboCustomization" BOOLEAN NOT NULL DEFAULT false,
          "comboTrackInventory" BOOLEAN NOT NULL DEFAULT true,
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

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "products_productType_idx" ON products("productType")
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

      // Create product_store_prices table (store-specific pricing for products)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS product_store_prices (
          id TEXT PRIMARY KEY,
          "productId" TEXT NOT NULL,
          "storeId" TEXT NOT NULL,
          price DECIMAL(10, 2) NOT NULL,
          cost DECIMAL(10, 2),
          "compareAtPrice" DECIMAL(10, 2),
          "lowStockThreshold" INTEGER,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_store_prices_productId_storeId_key" UNIQUE ("productId", "storeId"),
          CONSTRAINT "product_store_prices_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE,
          CONSTRAINT "product_store_prices_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_store_prices_productId_idx" ON product_store_prices("productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_store_prices_storeId_idx" ON product_store_prices("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_store_prices_isActive_idx" ON product_store_prices("isActive")
      `)

      // Create product_variant_store_prices table (store-specific pricing for product variants)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS product_variant_store_prices (
          id TEXT PRIMARY KEY,
          "variantCombinationId" TEXT NOT NULL,
          "storeId" TEXT NOT NULL,
          price DECIMAL(10, 2) NOT NULL,
          cost DECIMAL(10, 2),
          stock INTEGER,
          "lowStockThreshold" INTEGER,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_variant_store_prices_variantCombinationId_storeId_key" UNIQUE ("variantCombinationId", "storeId"),
          CONSTRAINT "product_variant_store_prices_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE CASCADE,
          CONSTRAINT "product_variant_store_prices_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_store_prices_variantCombinationId_idx" ON product_variant_store_prices("variantCombinationId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_store_prices_storeId_idx" ON product_variant_store_prices("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_variant_store_prices_isActive_idx" ON product_variant_store_prices("isActive")
      `)

      // Create product_combo_items table (junction table for combo products)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS product_combo_items (
          id TEXT PRIMARY KEY,
          "comboProductId" TEXT NOT NULL,
          "componentProductId" TEXT NOT NULL,
          "variantCombinationId" TEXT,
          "groupId" TEXT,
          "groupName" TEXT,
          "groupDescription" TEXT,
          quantity INTEGER NOT NULL DEFAULT 1,
          "minQuantity" INTEGER NOT NULL DEFAULT 0,
          "maxQuantity" INTEGER,
          "isRequired" BOOLEAN NOT NULL DEFAULT false,
          "isDefault" BOOLEAN NOT NULL DEFAULT false,
          "allowSubstitution" BOOLEAN NOT NULL DEFAULT false,
          "priceAdjustment" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isAvailable" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "product_combo_items_comboProductId_componentProductId_groupId_variantCombinationId_key" UNIQUE ("comboProductId", "componentProductId", "groupId", "variantCombinationId"),
          CONSTRAINT "product_combo_items_comboProductId_fkey" FOREIGN KEY ("comboProductId") REFERENCES products(id) ON DELETE CASCADE,
          CONSTRAINT "product_combo_items_componentProductId_fkey" FOREIGN KEY ("componentProductId") REFERENCES products(id) ON DELETE CASCADE,
          CONSTRAINT "product_combo_items_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_combo_items_comboProductId_idx" ON product_combo_items("comboProductId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_combo_items_componentProductId_idx" ON product_combo_items("componentProductId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_combo_items_groupId_idx" ON product_combo_items("groupId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_combo_items_isAvailable_idx" ON product_combo_items("isAvailable")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "product_combo_items_displayOrder_idx" ON product_combo_items("displayOrder")
      `)

      // Create combo_selections table (customer selections when ordering combos)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS combo_selections (
          id TEXT PRIMARY KEY,
          "orderItemId" TEXT NOT NULL UNIQUE,
          selections TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "combo_selections_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES order_items(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "combo_selections_orderItemId_idx" ON combo_selections("orderItemId")
      `)

      // Create combo_selection_items table (individual selected items)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS combo_selection_items (
          id TEXT PRIMARY KEY,
          "comboSelectionId" TEXT NOT NULL,
          "groupId" TEXT,
          "productId" TEXT NOT NULL,
          "variantCombinationId" TEXT,
          quantity INTEGER NOT NULL DEFAULT 1,
          "priceAdjustment" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "combo_selection_items_comboSelectionId_fkey" FOREIGN KEY ("comboSelectionId") REFERENCES combo_selections(id) ON DELETE CASCADE,
          CONSTRAINT "combo_selection_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE RESTRICT,
          CONSTRAINT "combo_selection_items_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "combo_selection_items_comboSelectionId_idx" ON combo_selection_items("comboSelectionId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "combo_selection_items_productId_idx" ON combo_selection_items("productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "combo_selection_items_groupId_idx" ON combo_selection_items("groupId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "combo_selection_items_variantCombinationId_idx" ON combo_selection_items("variantCombinationId")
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
          "loyaltyTierId" TEXT,
          "totalSpent" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          "visitCount" INTEGER NOT NULL DEFAULT 0,
          "lastVisitDate" TIMESTAMP(3),
          "customerType" TEXT NOT NULL DEFAULT 'RETAIL',
          tags TEXT[] DEFAULT '{}',
          "creditLimit" DECIMAL(10, 2),
          "paymentTerms" INTEGER DEFAULT 0,
          "accountBalance" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          birthday TIMESTAMP(3),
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
          "allowedStoreIds" TEXT[] DEFAULT '{}',
          pin TEXT,
          "pinSalt" TEXT,
          "pinAttempts" INTEGER NOT NULL DEFAULT 0,
          "pinLockedUntil" TIMESTAMP(3),
          "canProcessRefunds" BOOLEAN NOT NULL DEFAULT false,
          "canApplyDiscounts" BOOLEAN NOT NULL DEFAULT true,
          "canOpenCashDrawer" BOOLEAN NOT NULL DEFAULT true,
          "canVoidOrders" BOOLEAN NOT NULL DEFAULT false,
          "canAccessReports" BOOLEAN NOT NULL DEFAULT false,
          "maxDiscountPercent" DECIMAL(5, 2),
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
          "apiKey" TEXT UNIQUE,
          "apiKeyHash" TEXT,
          "allowedUserIds" TEXT[] DEFAULT '{}',
          "allowDiscounts" BOOLEAN NOT NULL DEFAULT true,
          "maxDiscountPercent" DECIMAL(5, 2),
          "requireManagerForDiscount" BOOLEAN NOT NULL DEFAULT false,
          "requireCustomerForOrders" BOOLEAN NOT NULL DEFAULT false,
          "autoLogoutMinutes" INTEGER NOT NULL DEFAULT 30,
          "printReceiptAutomatically" BOOLEAN NOT NULL DEFAULT true,
          "printKitchenTicket" BOOLEAN NOT NULL DEFAULT false,
          "allowRefunds" BOOLEAN NOT NULL DEFAULT true,
          "requireManagerForRefund" BOOLEAN NOT NULL DEFAULT true,
          "allowCashDrawerOpen" BOOLEAN NOT NULL DEFAULT true,
          "requireManagerForCashDrawer" BOOLEAN NOT NULL DEFAULT true,
          "allowSuspendOrder" BOOLEAN NOT NULL DEFAULT true,
          "allowTips" BOOLEAN NOT NULL DEFAULT true,
          "suggestedTipPercents" TEXT,
          "enableOfflineMode" BOOLEAN NOT NULL DEFAULT true,
          "syncIntervalMinutes" INTEGER NOT NULL DEFAULT 5,
          "allowPayment" BOOLEAN NOT NULL DEFAULT true,
          "allowRefund" BOOLEAN NOT NULL DEFAULT false,
          "allowDiscount" BOOLEAN NOT NULL DEFAULT true,
          "allowVoid" BOOLEAN NOT NULL DEFAULT false,
          "requirePin" BOOLEAN NOT NULL DEFAULT false,
          pin TEXT,
          "receiptLogoUrl" TEXT,
          "receiptHeaderText" TEXT,
          "receiptFooterText" TEXT,
          "receiptShowTaxBreakdown" BOOLEAN NOT NULL DEFAULT true,
          "receiptShowEmployeeName" BOOLEAN NOT NULL DEFAULT true,
          "printerType" TEXT,
          "printerConnectionType" TEXT,
          "printerIpAddress" TEXT,
          "cashDrawerEnabled" BOOLEAN NOT NULL DEFAULT true,
          "barcodeReaderEnabled" BOOLEAN NOT NULL DEFAULT true,
          "cardReaderEnabled" BOOLEAN NOT NULL DEFAULT true,
          "cardReaderType" TEXT,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "isOnline" BOOLEAN NOT NULL DEFAULT false,
          "lastSyncAt" TIMESTAMP(3),
          "lastHeartbeatAt" TIMESTAMP(3),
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
        CREATE INDEX IF NOT EXISTS "pos_devices_apiKey_idx" ON pos_devices("apiKey")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_devices_isActive_idx" ON pos_devices("isActive")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_devices_isOnline_idx" ON pos_devices("isOnline")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_devices_lastSyncAt_idx" ON pos_devices("lastSyncAt")
      `)

      // Create pos_device_instructions table (remote device management)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pos_device_instructions (
          id TEXT PRIMARY KEY,
          "deviceId" TEXT NOT NULL,
          "instructionType" TEXT NOT NULL,
          priority TEXT NOT NULL DEFAULT 'NORMAL',
          status TEXT NOT NULL DEFAULT 'PENDING',
          payload JSONB,
          "createdBy" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "acknowledgedAt" TIMESTAMP(3),
          "completedAt" TIMESTAMP(3),
          "failedAt" TIMESTAMP(3),
          result JSONB,
          "errorMessage" TEXT,
          "expiresAt" TIMESTAMP(3),
          CONSTRAINT "pos_device_instructions_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES pos_devices(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_device_instructions_deviceId_status_idx" ON pos_device_instructions("deviceId", status)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_device_instructions_deviceId_createdAt_idx" ON pos_device_instructions("deviceId", "createdAt")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_device_instructions_status_expiresAt_idx" ON pos_device_instructions(status, "expiresAt")
      `)

      // Create orders table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS orders (
          id TEXT PRIMARY KEY,
          "storeId" TEXT NOT NULL,
          "customerId" TEXT,
          "employeeId" TEXT,
          "posDeviceId" TEXT,
          "cashDrawerSessionId" TEXT,
          "orderNumber" TEXT UNIQUE NOT NULL,
          "orderType" "OrderType" NOT NULL DEFAULT 'WALK_IN',
          "tableNumber" TEXT,
          "guestCount" INTEGER,
          "deliveryAddress" TEXT,
          "deliveryFee" DECIMAL(10, 2) DEFAULT 0,
          "deliveryOrderId" TEXT,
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
          "isSuspended" BOOLEAN NOT NULL DEFAULT false,
          "suspendedAt" TIMESTAMP(3),
          "suspendedBy" TEXT,
          "appliedCouponCode" TEXT,
          "appliedGiftCardNumber" TEXT,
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
        CREATE INDEX IF NOT EXISTS "orders_cashDrawerSessionId_idx" ON orders("cashDrawerSessionId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_orderNumber_idx" ON orders("orderNumber")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_orderType_idx" ON orders("orderType")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_isSuspended_idx" ON orders("isSuspended")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_createdAt_idx" ON orders("createdAt")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "orders_originalOrderId_idx" ON orders("originalOrderId")
      `)

      // Create order_items table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS order_items (
          id TEXT PRIMARY KEY,
          "orderId" TEXT NOT NULL,
          "productId" TEXT NOT NULL,
          "variantCombinationId" TEXT,
          quantity INTEGER NOT NULL,
          "unitType" TEXT DEFAULT 'piece',
          price DECIMAL(10, 2) NOT NULL,
          tax DECIMAL(10, 2) NOT NULL DEFAULT 0,
          discount DECIMAL(10, 2) NOT NULL DEFAULT 0,
          subtotal DECIMAL(10, 2) NOT NULL,
          "refundedQty" INTEGER NOT NULL DEFAULT 0,
          modifiers TEXT,
          "specialInstructions" TEXT,
          "batchNumber" TEXT,
          "serialNumber" TEXT,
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
          "purchaseOrderItemId" TEXT,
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

      // Note: purchaseOrderItemId migration for inventory_transactions will run AFTER purchase_order_items table is created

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

      // Add allowedStoreIds column to employees table if it doesn't exist
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'allowedStoreIds'
          ) THEN
            ALTER TABLE employees ADD COLUMN "allowedStoreIds" TEXT[] DEFAULT '{}';
          END IF;
        END $$;
      `)

      // Add PIN authentication columns to employees table if they don't exist
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'pin'
          ) THEN
            ALTER TABLE employees ADD COLUMN pin TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'pinSalt'
          ) THEN
            ALTER TABLE employees ADD COLUMN "pinSalt" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'pinAttempts'
          ) THEN
            ALTER TABLE employees ADD COLUMN "pinAttempts" INTEGER NOT NULL DEFAULT 0;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'pinLockedUntil'
          ) THEN
            ALTER TABLE employees ADD COLUMN "pinLockedUntil" TIMESTAMP(3);
          END IF;
        END $$;
      `)

      // Add POS permission columns to employees table if they don't exist
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'canProcessRefunds'
          ) THEN
            ALTER TABLE employees ADD COLUMN "canProcessRefunds" BOOLEAN NOT NULL DEFAULT false;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'canApplyDiscounts'
          ) THEN
            ALTER TABLE employees ADD COLUMN "canApplyDiscounts" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'canOpenCashDrawer'
          ) THEN
            ALTER TABLE employees ADD COLUMN "canOpenCashDrawer" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'canVoidOrders'
          ) THEN
            ALTER TABLE employees ADD COLUMN "canVoidOrders" BOOLEAN NOT NULL DEFAULT false;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'canAccessReports'
          ) THEN
            ALTER TABLE employees ADD COLUMN "canAccessReports" BOOLEAN NOT NULL DEFAULT false;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'employees' AND column_name = 'maxDiscountPercent'
          ) THEN
            ALTER TABLE employees ADD COLUMN "maxDiscountPercent" DECIMAL(5, 2);
          END IF;
        END $$;
      `)

      // Add new columns to customers table if they don't exist
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' AND column_name = 'loyaltyTierId'
          ) THEN
            ALTER TABLE customers ADD COLUMN "loyaltyTierId" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' AND column_name = 'lastVisitDate'
          ) THEN
            ALTER TABLE customers ADD COLUMN "lastVisitDate" TIMESTAMP(3);
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' AND column_name = 'customerType'
          ) THEN
            ALTER TABLE customers ADD COLUMN "customerType" TEXT NOT NULL DEFAULT 'RETAIL';
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' AND column_name = 'tags'
          ) THEN
            ALTER TABLE customers ADD COLUMN tags TEXT[] DEFAULT '{}';
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' AND column_name = 'creditLimit'
          ) THEN
            ALTER TABLE customers ADD COLUMN "creditLimit" DECIMAL(10, 2);
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' AND column_name = 'paymentTerms'
          ) THEN
            ALTER TABLE customers ADD COLUMN "paymentTerms" INTEGER DEFAULT 0;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' AND column_name = 'accountBalance'
          ) THEN
            ALTER TABLE customers ADD COLUMN "accountBalance" DECIMAL(10, 2) NOT NULL DEFAULT 0;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' AND column_name = 'birthday'
          ) THEN
            ALTER TABLE customers ADD COLUMN birthday TIMESTAMP(3);
          END IF;
        END $$;
      `)

      // Create indexes for customer columns if they don't exist
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "customers_loyaltyTierId_idx" ON customers("loyaltyTierId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "customers_customerType_idx" ON customers("customerType")
      `)

      // Add new columns to pos_devices table if they don't exist
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'apiKey'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "apiKey" TEXT UNIQUE;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'apiKeyHash'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "apiKeyHash" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'allowDiscounts'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "allowDiscounts" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'maxDiscountPercent'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "maxDiscountPercent" DECIMAL(5, 2);
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'requireManagerForDiscount'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "requireManagerForDiscount" BOOLEAN NOT NULL DEFAULT false;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'requireCustomerForOrders'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "requireCustomerForOrders" BOOLEAN NOT NULL DEFAULT false;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'autoLogoutMinutes'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "autoLogoutMinutes" INTEGER NOT NULL DEFAULT 30;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'printReceiptAutomatically'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "printReceiptAutomatically" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'printKitchenTicket'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "printKitchenTicket" BOOLEAN NOT NULL DEFAULT false;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'allowRefunds'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "allowRefunds" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'requireManagerForRefund'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "requireManagerForRefund" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'allowCashDrawerOpen'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "allowCashDrawerOpen" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'requireManagerForCashDrawer'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "requireManagerForCashDrawer" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'allowSuspendOrder'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "allowSuspendOrder" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'allowTips'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "allowTips" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'suggestedTipPercents'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "suggestedTipPercents" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'enableOfflineMode'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "enableOfflineMode" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'syncIntervalMinutes'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "syncIntervalMinutes" INTEGER NOT NULL DEFAULT 5;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'receiptLogoUrl'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "receiptLogoUrl" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'receiptHeaderText'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "receiptHeaderText" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'receiptFooterText'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "receiptFooterText" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'receiptShowTaxBreakdown'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "receiptShowTaxBreakdown" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'receiptShowEmployeeName'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "receiptShowEmployeeName" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'printerType'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "printerType" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'printerConnectionType'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "printerConnectionType" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'printerIpAddress'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "printerIpAddress" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'cashDrawerEnabled'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "cashDrawerEnabled" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'barcodeReaderEnabled'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "barcodeReaderEnabled" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'cardReaderEnabled'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "cardReaderEnabled" BOOLEAN NOT NULL DEFAULT true;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'cardReaderType'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "cardReaderType" TEXT;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'isOnline'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "isOnline" BOOLEAN NOT NULL DEFAULT false;
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'lastSyncAt'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "lastSyncAt" TIMESTAMP(3);
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'pos_devices' AND column_name = 'lastHeartbeatAt'
          ) THEN
            ALTER TABLE pos_devices ADD COLUMN "lastHeartbeatAt" TIMESTAMP(3);
          END IF;
        END $$;
      `)

      // Create indexes for pos_devices columns if they don't exist
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_devices_apiKey_idx" ON pos_devices("apiKey")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_devices_isOnline_idx" ON pos_devices("isOnline")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "pos_devices_lastSyncAt_idx" ON pos_devices("lastSyncAt")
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
      // INVOICE SYSTEM TABLES
      // ====================================

      console.log('🔄 Creating invoice system tables...')

      // Create Invoice Status enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "InvoiceStatus" AS ENUM (
            'DRAFT',
            'SENT',
            'VIEWED',
            'PARTIALLY_PAID',
            'PAID',
            'OVERDUE',
            'VOID',
            'REFUNDED'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create Invoice Payment Status enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "InvoicePaymentStatus" AS ENUM (
            'UNPAID',
            'PARTIALLY_PAID',
            'PAID',
            'OVERDUE',
            'REFUNDED'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create invoices table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS invoices (
          id TEXT PRIMARY KEY,
          "invoiceNumber" TEXT UNIQUE NOT NULL,
          "orderId" TEXT UNIQUE,
          "customerId" TEXT,
          "storeId" TEXT NOT NULL,
          "invoiceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "dueDate" TIMESTAMP(3),
          "billTo" TEXT,
          "billToEmail" TEXT,
          "billToPhone" TEXT,
          "billToAddress" TEXT,
          "billToCity" TEXT,
          "billToState" TEXT,
          "billToZipCode" TEXT,
          "billToCountry" TEXT,
          "billFrom" TEXT,
          "billFromEmail" TEXT,
          "billFromPhone" TEXT,
          "billFromAddress" TEXT,
          "billFromCity" TEXT,
          "billFromState" TEXT,
          "billFromZipCode" TEXT,
          "billFromCountry" TEXT,
          subtotal DECIMAL(10, 2) NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          "discountAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          "shippingAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          "tipAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          total DECIMAL(10, 2) NOT NULL,
          "amountPaid" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          "amountDue" DECIMAL(10, 2) NOT NULL,
          status "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
          "paymentStatus" "InvoicePaymentStatus" NOT NULL DEFAULT 'UNPAID',
          notes TEXT,
          terms TEXT,
          footer TEXT,
          "issuedBy" TEXT,
          "sentAt" TIMESTAMP(3),
          "paidAt" TIMESTAMP(3),
          "voidedAt" TIMESTAMP(3),
          "voidedBy" TEXT,
          "voidReason" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "invoices_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES orders(id) ON DELETE SET NULL,
          CONSTRAINT "invoices_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE SET NULL,
          CONSTRAINT "invoices_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE RESTRICT
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoices_invoiceNumber_idx" ON invoices("invoiceNumber")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoices_orderId_idx" ON invoices("orderId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoices_customerId_idx" ON invoices("customerId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoices_storeId_idx" ON invoices("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoices_status_idx" ON invoices(status)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoices_paymentStatus_idx" ON invoices("paymentStatus")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoices_invoiceDate_idx" ON invoices("invoiceDate")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoices_dueDate_idx" ON invoices("dueDate")
      `)

      // Create invoice_items table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS invoice_items (
          id TEXT PRIMARY KEY,
          "invoiceId" TEXT NOT NULL,
          "productId" TEXT,
          "variantCombinationId" TEXT,
          description TEXT NOT NULL,
          sku TEXT,
          quantity DECIMAL(10, 3) NOT NULL,
          "unitPrice" DECIMAL(10, 2) NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          "discountAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          total DECIMAL(10, 2) NOT NULL,
          "lineNumber" INTEGER NOT NULL,
          notes TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "invoice_items_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES invoices(id) ON DELETE CASCADE,
          CONSTRAINT "invoice_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE SET NULL,
          CONSTRAINT "invoice_items_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoice_items_invoiceId_idx" ON invoice_items("invoiceId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoice_items_productId_idx" ON invoice_items("productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoice_items_variantCombinationId_idx" ON invoice_items("variantCombinationId")
      `)

      // Create invoice_payments table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS invoice_payments (
          id TEXT PRIMARY KEY,
          "invoiceId" TEXT NOT NULL,
          amount DECIMAL(10, 2) NOT NULL,
          "paymentMethodId" TEXT,
          "paymentMethod" TEXT NOT NULL,
          "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "transactionId" TEXT,
          reference TEXT,
          notes TEXT,
          status "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
          "createdBy" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "invoice_payments_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES invoices(id) ON DELETE CASCADE,
          CONSTRAINT "invoice_payments_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES payment_methods(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoice_payments_invoiceId_idx" ON invoice_payments("invoiceId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoice_payments_paymentMethodId_idx" ON invoice_payments("paymentMethodId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoice_payments_paymentDate_idx" ON invoice_payments("paymentDate")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoice_payments_status_idx" ON invoice_payments(status)
      `)

      console.log('✅ Invoice system tables created successfully')

      // ====================================
      // INVOICE ITEM TAX TABLES
      // ====================================

      console.log('🔄 Creating invoice item tax tables...')

      // Create invoice_item_taxes table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS invoice_item_taxes (
          id TEXT PRIMARY KEY,
          "invoiceItemId" TEXT NOT NULL,
          "taxId" TEXT NOT NULL,
          "taxName" TEXT NOT NULL,
          "taxRate" DECIMAL(5, 2) NOT NULL,
          "taxType" "TaxType" NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "invoice_item_taxes_invoiceItemId_fkey" FOREIGN KEY ("invoiceItemId") REFERENCES invoice_items(id) ON DELETE CASCADE,
          CONSTRAINT "invoice_item_taxes_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES taxes(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoice_item_taxes_invoiceItemId_idx" ON invoice_item_taxes("invoiceItemId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "invoice_item_taxes_taxId_idx" ON invoice_item_taxes("taxId")
      `)

      console.log('✅ Invoice item tax tables created successfully')

      // ====================================
      // SUPPLIER & PURCHASE MANAGEMENT TABLES
      // ====================================

      console.log('🔄 Creating supplier and purchase management tables...')

      // Create Bill Status enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "BillStatus" AS ENUM (
            'DRAFT',
            'RECEIVED',
            'PARTIALLY_PAID',
            'PAID',
            'OVERDUE',
            'VOID',
            'DISPUTED'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create Bill Payment Status enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "BillPaymentStatus" AS ENUM (
            'UNPAID',
            'PARTIALLY_PAID',
            'PAID',
            'OVERDUE'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create Purchase Order Status enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "PurchaseOrderStatus" AS ENUM (
            'DRAFT',
            'SUBMITTED',
            'CONFIRMED',
            'PARTIALLY_RECEIVED',
            'RECEIVED',
            'CANCELLED',
            'CLOSED'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create Sales Order Status enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "SalesOrderStatus" AS ENUM (
            'DRAFT',
            'CONFIRMED',
            'PROCESSING',
            'PARTIALLY_DELIVERED',
            'DELIVERED',
            'INVOICED',
            'CANCELLED',
            'CLOSED'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // ========================================
      // APPOINTMENT SYSTEM ENUMS
      // ========================================

      // Create ResourceType enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "ResourceType" AS ENUM (
            'STAFF',
            'ROOM',
            'EQUIPMENT',
            'VEHICLE',
            'OTHER'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create AppointmentStatus enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "AppointmentStatus" AS ENUM (
            'BOOKING',
            'SCHEDULED',
            'CONFIRMED',
            'REMINDED',
            'CHECKED_IN',
            'IN_PROGRESS',
            'CHECKOUT',
            'COMPLETED',
            'NO_SHOW',
            'CANCELLED',
            'RESCHEDULED'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create AppointmentPaymentStatus enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "AppointmentPaymentStatus" AS ENUM (
            'UNPAID',
            'DEPOSIT_PAID',
            'PAID',
            'PARTIALLY_REFUNDED',
            'REFUNDED'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // ====================================
      // POS ENHANCEMENT ENUMS
      // ====================================

      console.log('🔄 Creating POS enhancement ENUMs...')

      // Create Project Management Enums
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

      console.log('✅ POS enhancement ENUMs created successfully')

      // Create suppliers table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS suppliers (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT,
          phone TEXT,
          address TEXT,
          city TEXT,
          state TEXT,
          "zipCode" TEXT,
          country TEXT,
          "taxId" TEXT,
          "registrationNo" TEXT,
          "paymentTerms" TEXT,
          "creditLimit" DECIMAL(10, 2),
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          notes TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      // Create bills table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS bills (
          id TEXT PRIMARY KEY,
          "billNumber" TEXT NOT NULL,
          "supplierId" TEXT NOT NULL,
          "storeId" TEXT NOT NULL,
          "billDate" TIMESTAMP(3) NOT NULL,
          "dueDate" TIMESTAMP(3),
          reference TEXT,
          subtotal DECIMAL(10, 2) NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL,
          total DECIMAL(10, 2) NOT NULL,
          "paidAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
          "balanceDue" DECIMAL(10, 2) NOT NULL,
          status "BillStatus" NOT NULL DEFAULT 'DRAFT',
          "paymentStatus" "BillPaymentStatus" NOT NULL DEFAULT 'UNPAID',
          notes TEXT,
          "createdBy" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "bills_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES suppliers(id) ON DELETE CASCADE,
          CONSTRAINT "bills_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
          CONSTRAINT "bills_billNumber_storeId_key" UNIQUE ("billNumber", "storeId")
        )
      `)

      // Add unique constraint for bills (skip if already exists - these databases were migrated already)
      // Constraint created as part of initial table creation

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bills_supplierId_idx" ON bills("supplierId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bills_storeId_idx" ON bills("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bills_billDate_idx" ON bills("billDate")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bills_status_idx" ON bills(status)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bills_paymentStatus_idx" ON bills("paymentStatus")
      `)

      // Create bill_items table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS bill_items (
          id TEXT PRIMARY KEY,
          "billId" TEXT NOT NULL,
          "productId" TEXT,
          description TEXT NOT NULL,
          quantity DECIMAL(10, 3) NOT NULL,
          "unitPrice" DECIMAL(10, 2) NOT NULL,
          subtotal DECIMAL(10, 2) NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL,
          total DECIMAL(10, 2) NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "bill_items_billId_fkey" FOREIGN KEY ("billId") REFERENCES bills(id) ON DELETE CASCADE,
          CONSTRAINT "bill_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bill_items_billId_idx" ON bill_items("billId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bill_items_productId_idx" ON bill_items("productId")
      `)

      // Create bill_item_taxes table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS bill_item_taxes (
          id TEXT PRIMARY KEY,
          "billItemId" TEXT NOT NULL,
          "taxId" TEXT NOT NULL,
          "taxName" TEXT NOT NULL,
          "taxRate" DECIMAL(5, 2) NOT NULL,
          "taxType" "TaxType" NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "bill_item_taxes_billItemId_fkey" FOREIGN KEY ("billItemId") REFERENCES bill_items(id) ON DELETE CASCADE,
          CONSTRAINT "bill_item_taxes_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES taxes(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bill_item_taxes_billItemId_idx" ON bill_item_taxes("billItemId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bill_item_taxes_taxId_idx" ON bill_item_taxes("taxId")
      `)

      // Create bill_payments table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS bill_payments (
          id TEXT PRIMARY KEY,
          "billId" TEXT NOT NULL,
          "paymentMethodId" TEXT,
          amount DECIMAL(10, 2) NOT NULL,
          "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "transactionId" TEXT,
          reference TEXT,
          notes TEXT,
          status "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
          "createdBy" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "bill_payments_billId_fkey" FOREIGN KEY ("billId") REFERENCES bills(id) ON DELETE CASCADE,
          CONSTRAINT "bill_payments_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES payment_methods(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bill_payments_billId_idx" ON bill_payments("billId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bill_payments_paymentMethodId_idx" ON bill_payments("paymentMethodId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bill_payments_paymentDate_idx" ON bill_payments("paymentDate")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "bill_payments_status_idx" ON bill_payments(status)
      `)

      // Create purchase_orders table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS purchase_orders (
          id TEXT PRIMARY KEY,
          "poNumber" TEXT NOT NULL,
          "supplierId" TEXT NOT NULL,
          "storeId" TEXT NOT NULL,
          "orderDate" TIMESTAMP(3) NOT NULL,
          "expectedDate" TIMESTAMP(3),
          "receivedDate" TIMESTAMP(3),
          reference TEXT,
          subtotal DECIMAL(10, 2) NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL,
          total DECIMAL(10, 2) NOT NULL,
          status "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
          notes TEXT,
          "createdBy" TEXT,
          "approvedBy" TEXT,
          "approvedAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "purchase_orders_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES suppliers(id) ON DELETE CASCADE,
          CONSTRAINT "purchase_orders_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
          CONSTRAINT "purchase_orders_poNumber_storeId_key" UNIQUE ("poNumber", "storeId")
        )
      `)

      // Add unique constraint for purchase_orders (skip if already exists - these databases were migrated already)
      // Constraint created as part of initial table creation

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "purchase_orders_supplierId_idx" ON purchase_orders("supplierId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "purchase_orders_storeId_idx" ON purchase_orders("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "purchase_orders_orderDate_idx" ON purchase_orders("orderDate")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "purchase_orders_status_idx" ON purchase_orders(status)
      `)

      // Create purchase_order_items table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS purchase_order_items (
          id TEXT PRIMARY KEY,
          "purchaseOrderId" TEXT NOT NULL,
          "productId" TEXT,
          "variantCombinationId" TEXT,
          description TEXT NOT NULL,
          quantity DECIMAL(10, 3) NOT NULL,
          "unitPrice" DECIMAL(10, 2) NOT NULL,
          "receivedQty" DECIMAL(10, 3) NOT NULL DEFAULT 0,
          subtotal DECIMAL(10, 2) NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL,
          total DECIMAL(10, 2) NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "purchase_order_items_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES purchase_orders(id) ON DELETE CASCADE,
          CONSTRAINT "purchase_order_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE SET NULL,
          CONSTRAINT "purchase_order_items_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "purchase_order_items_purchaseOrderId_idx" ON purchase_order_items("purchaseOrderId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "purchase_order_items_productId_idx" ON purchase_order_items("productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "purchase_order_items_variantCombinationId_idx" ON purchase_order_items("variantCombinationId")
      `)

      // Create purchase_order_item_taxes table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS purchase_order_item_taxes (
          id TEXT PRIMARY KEY,
          "poItemId" TEXT NOT NULL,
          "taxId" TEXT NOT NULL,
          "taxName" TEXT NOT NULL,
          "taxRate" DECIMAL(5, 2) NOT NULL,
          "taxType" "TaxType" NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "purchase_order_item_taxes_poItemId_fkey" FOREIGN KEY ("poItemId") REFERENCES purchase_order_items(id) ON DELETE CASCADE,
          CONSTRAINT "purchase_order_item_taxes_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES taxes(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "purchase_order_item_taxes_poItemId_idx" ON purchase_order_item_taxes("poItemId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "purchase_order_item_taxes_taxId_idx" ON purchase_order_item_taxes("taxId")
      `)

      console.log('✅ Supplier and purchase management tables created successfully')

      // ====================================
      // SALES ORDER MANAGEMENT
      // ====================================
      
      console.log('🔄 Creating sales order management tables...')

      // Create sales_orders table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS sales_orders (
          id TEXT PRIMARY KEY,
          "soNumber" TEXT NOT NULL,
          "customerId" TEXT NOT NULL,
          "storeId" TEXT NOT NULL,
          "orderDate" TIMESTAMP(3) NOT NULL,
          "deliveryDate" TIMESTAMP(3),
          "expectedDeliveryDate" TIMESTAMP(3),
          reference TEXT,
          subtotal DECIMAL(10, 2) NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL,
          total DECIMAL(10, 2) NOT NULL,
          status "SalesOrderStatus" NOT NULL DEFAULT 'DRAFT',
          "invoiceId" TEXT,
          notes TEXT,
          "createdBy" TEXT,
          "approvedBy" TEXT,
          "approvedAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "sales_orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES customers(id) ON DELETE CASCADE,
          CONSTRAINT "sales_orders_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
          CONSTRAINT "sales_orders_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES invoices(id) ON DELETE SET NULL,
          CONSTRAINT "sales_orders_soNumber_storeId_key" UNIQUE ("soNumber", "storeId")
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "sales_orders_customerId_idx" ON sales_orders("customerId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "sales_orders_storeId_idx" ON sales_orders("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "sales_orders_orderDate_idx" ON sales_orders("orderDate")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "sales_orders_status_idx" ON sales_orders(status)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "sales_orders_invoiceId_idx" ON sales_orders("invoiceId")
      `)

      // Create sales_order_items table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS sales_order_items (
          id TEXT PRIMARY KEY,
          "salesOrderId" TEXT NOT NULL,
          "productId" TEXT,
          "variantCombinationId" TEXT,
          description TEXT NOT NULL,
          quantity DECIMAL(10, 3) NOT NULL,
          "unitPrice" DECIMAL(10, 2) NOT NULL,
          "deliveredQty" DECIMAL(10, 3) NOT NULL DEFAULT 0,
          subtotal DECIMAL(10, 2) NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL,
          total DECIMAL(10, 2) NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "sales_order_items_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES sales_orders(id) ON DELETE CASCADE,
          CONSTRAINT "sales_order_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE SET NULL,
          CONSTRAINT "sales_order_items_variantCombinationId_fkey" FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "sales_order_items_salesOrderId_idx" ON sales_order_items("salesOrderId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "sales_order_items_productId_idx" ON sales_order_items("productId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "sales_order_items_variantCombinationId_idx" ON sales_order_items("variantCombinationId")
      `)

      // Create sales_order_item_taxes table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS sales_order_item_taxes (
          id TEXT PRIMARY KEY,
          "soItemId" TEXT NOT NULL,
          "taxId" TEXT NOT NULL,
          "taxName" TEXT NOT NULL,
          "taxRate" DECIMAL(5, 2) NOT NULL,
          "taxType" "TaxType" NOT NULL,
          "taxAmount" DECIMAL(10, 2) NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "sales_order_item_taxes_soItemId_fkey" FOREIGN KEY ("soItemId") REFERENCES sales_order_items(id) ON DELETE CASCADE,
          CONSTRAINT "sales_order_item_taxes_taxId_fkey" FOREIGN KEY ("taxId") REFERENCES taxes(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "sales_order_item_taxes_soItemId_idx" ON sales_order_item_taxes("soItemId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "sales_order_item_taxes_taxId_idx" ON sales_order_item_taxes("taxId")
      `)

      console.log('✅ Sales order management tables created successfully')

      // ========================================
      // APPOINTMENT SYSTEM TABLES
      // ========================================

      console.log('🔄 Creating appointment system tables...')

      // Create appointment_services table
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

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_services_storeId_idx" ON appointment_services("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_services_isActive_idx" ON appointment_services("isActive")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_services_category_idx" ON appointment_services(category)
      `)

      // Create appointment_resources table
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

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_resources_storeId_idx" ON appointment_resources("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_resources_type_idx" ON appointment_resources(type)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_resources_isActive_idx" ON appointment_resources("isActive")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_resources_employeeId_idx" ON appointment_resources("employeeId")
      `)

      // Create appointment_service_resources junction table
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

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_service_resources_serviceId_idx" ON appointment_service_resources("serviceId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_service_resources_resourceId_idx" ON appointment_service_resources("resourceId")
      `)

      // Create appointment_resource_time_off table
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

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_resource_time_off_resourceId_idx" ON appointment_resource_time_off("resourceId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_resource_time_off_startTime_idx" ON appointment_resource_time_off("startTime")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_resource_time_off_endTime_idx" ON appointment_resource_time_off("endTime")
      `)

      // Create appointments table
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

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointments_storeId_idx" ON appointments("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointments_serviceId_idx" ON appointments("serviceId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointments_customerId_idx" ON appointments("customerId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointments_employeeId_idx" ON appointments("employeeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointments_startTime_idx" ON appointments("startTime")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointments_endTime_idx" ON appointments("endTime")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointments_status_idx" ON appointments(status)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointments_paymentStatus_idx" ON appointments("paymentStatus")
      `)

      // Create appointment_history table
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

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_history_appointmentId_idx" ON appointment_history("appointmentId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_history_changedAt_idx" ON appointment_history("changedAt")
      `)

      // Create appointment_settings table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS appointment_settings (
          id TEXT PRIMARY KEY,
          "storeId" TEXT NOT NULL UNIQUE,
          "allowOnlineBooking" BOOLEAN NOT NULL DEFAULT true,
          "advanceBookingDays" INTEGER NOT NULL DEFAULT 30,
          "minAdvanceBookingHours" INTEGER NOT NULL DEFAULT 2,
          "maxDailyAppointments" INTEGER,
          "slotInterval" INTEGER NOT NULL DEFAULT 30,
          "startTime" TEXT NOT NULL DEFAULT '09:00',
          "endTime" TEXT NOT NULL DEFAULT '17:00',
          "workingDays" TEXT NOT NULL DEFAULT '1,2,3,4,5',
          "allowDoubleBooking" BOOLEAN NOT NULL DEFAULT false,
          "autoConfirm" BOOLEAN NOT NULL DEFAULT false,
          "sendReminderEmail" BOOLEAN NOT NULL DEFAULT true,
          "sendReminderSMS" BOOLEAN NOT NULL DEFAULT false,
          "reminderHoursBefore" INTEGER NOT NULL DEFAULT 24,
          "allowCancellation" BOOLEAN NOT NULL DEFAULT true,
          "cancellationHoursBefore" INTEGER NOT NULL DEFAULT 24,
          "chargeNoShowFee" BOOLEAN NOT NULL DEFAULT false,
          "noShowFeePercentage" DECIMAL(5, 2) NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "appointment_settings_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "appointment_settings_storeId_idx" ON appointment_settings("storeId")
      `)

      console.log('✅ Appointment system tables created successfully')

      // ====================================
      // PROJECT MANAGEMENT TABLES
      // ====================================

      console.log('🔄 Creating project management tables...')

      // Create ProjectStatus enum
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

      // Create ProjectPriority enum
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

      // Create ProjectMemberRole enum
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

      // Create TaskStatus enum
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

      // Create TaskPriority enum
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

      // Create TimesheetStatus enum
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

      // Create projects table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS projects (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          code TEXT NOT NULL UNIQUE,
          description TEXT,
          "clientId" TEXT,
          "managerId" TEXT,
          status "ProjectStatus" NOT NULL DEFAULT 'PLANNING',
          priority "ProjectPriority" NOT NULL DEFAULT 'MEDIUM',
          "startDate" TIMESTAMP(3),
          "endDate" TIMESTAMP(3),
          "actualStartDate" TIMESTAMP(3),
          "actualEndDate" TIMESTAMP(3),
          budget DECIMAL(15, 2),
          "actualCost" DECIMAL(15, 2) NOT NULL DEFAULT 0,
          currency TEXT NOT NULL DEFAULT 'IDR',
          progress INTEGER NOT NULL DEFAULT 0,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "isArchived" BOOLEAN NOT NULL DEFAULT false,
          tags TEXT[] NOT NULL DEFAULT '{}',
          color TEXT,
          attachments JSONB,
          "customFields" JSONB,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "projects_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES customers(id) ON DELETE SET NULL,
          CONSTRAINT "projects_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES employees(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`CREATE INDEX IF NOT EXISTS "projects_clientId_idx" ON projects("clientId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "projects_managerId_idx" ON projects("managerId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "projects_status_idx" ON projects(status)`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "projects_priority_idx" ON projects(priority)`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "projects_startDate_idx" ON projects("startDate")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "projects_endDate_idx" ON projects("endDate")`)

      // Create project_members table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS project_members (
          id TEXT PRIMARY KEY,
          "projectId" TEXT NOT NULL,
          "employeeId" TEXT NOT NULL,
          role "ProjectMemberRole" NOT NULL DEFAULT 'MEMBER',
          "hourlyRate" DECIMAL(10, 2),
          "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "leftAt" TIMESTAMP(3),
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "project_members_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON DELETE CASCADE,
          CONSTRAINT "project_members_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE constraint_name = 'project_members_projectId_employeeId_key'
            AND table_name = 'project_members'
          ) THEN
            ALTER TABLE project_members ADD CONSTRAINT "project_members_projectId_employeeId_key" UNIQUE ("projectId", "employeeId");
          END IF;
        END $$;
      `)

      await pool.query(`CREATE INDEX IF NOT EXISTS "project_members_projectId_idx" ON project_members("projectId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "project_members_employeeId_idx" ON project_members("employeeId")`)

      // Create tasks table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY,
          "projectId" TEXT NOT NULL,
          "parentTaskId" TEXT,
          title TEXT NOT NULL,
          description TEXT,
          "taskNumber" TEXT NOT NULL,
          "assigneeId" TEXT,
          "reporterId" TEXT,
          status "TaskStatus" NOT NULL DEFAULT 'TODO',
          priority "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
          "startDate" TIMESTAMP(3),
          "dueDate" TIMESTAMP(3),
          "completedAt" TIMESTAMP(3),
          "estimatedHours" DECIMAL(8, 2),
          "actualHours" DECIMAL(8, 2) NOT NULL DEFAULT 0,
          progress INTEGER NOT NULL DEFAULT 0,
          "sortOrder" INTEGER NOT NULL DEFAULT 0,
          tags TEXT[] NOT NULL DEFAULT '{}',
          labels TEXT[] NOT NULL DEFAULT '{}',
          attachments JSONB,
          "customFields" JSONB,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "tasks_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON DELETE CASCADE,
          CONSTRAINT "tasks_parentTaskId_fkey" FOREIGN KEY ("parentTaskId") REFERENCES tasks(id) ON DELETE SET NULL,
          CONSTRAINT "tasks_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES employees(id) ON DELETE SET NULL,
          CONSTRAINT "tasks_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES employees(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`CREATE INDEX IF NOT EXISTS "tasks_projectId_idx" ON tasks("projectId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "tasks_parentTaskId_idx" ON tasks("parentTaskId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "tasks_assigneeId_idx" ON tasks("assigneeId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "tasks_reporterId_idx" ON tasks("reporterId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "tasks_status_idx" ON tasks(status)`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "tasks_priority_idx" ON tasks(priority)`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "tasks_dueDate_idx" ON tasks("dueDate")`)

      // Create timesheets table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS timesheets (
          id TEXT PRIMARY KEY,
          "projectId" TEXT NOT NULL,
          "taskId" TEXT,
          "employeeId" TEXT NOT NULL,
          date DATE NOT NULL,
          "startTime" TIMESTAMP(3),
          "endTime" TIMESTAMP(3),
          hours DECIMAL(8, 2) NOT NULL,
          description TEXT,
          notes TEXT,
          status "TimesheetStatus" NOT NULL DEFAULT 'DRAFT',
          billable BOOLEAN NOT NULL DEFAULT true,
          "hourlyRate" DECIMAL(10, 2),
          "totalAmount" DECIMAL(12, 2),
          "approvedBy" TEXT,
          "approvedAt" TIMESTAMP(3),
          "rejectedBy" TEXT,
          "rejectedAt" TIMESTAMP(3),
          "rejectionReason" TEXT,
          attachments JSONB,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "timesheets_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON DELETE CASCADE,
          CONSTRAINT "timesheets_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON DELETE SET NULL,
          CONSTRAINT "timesheets_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE CASCADE,
          CONSTRAINT "timesheets_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES employees(id) ON DELETE SET NULL,
          CONSTRAINT "timesheets_rejectedBy_fkey" FOREIGN KEY ("rejectedBy") REFERENCES employees(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`CREATE INDEX IF NOT EXISTS "timesheets_projectId_idx" ON timesheets("projectId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "timesheets_taskId_idx" ON timesheets("taskId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "timesheets_employeeId_idx" ON timesheets("employeeId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "timesheets_date_idx" ON timesheets(date)`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "timesheets_status_idx" ON timesheets(status)`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "timesheets_approvedBy_idx" ON timesheets("approvedBy")`)

      // Create project_comments table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS project_comments (
          id TEXT PRIMARY KEY,
          "projectId" TEXT NOT NULL,
          "employeeId" TEXT NOT NULL,
          comment TEXT NOT NULL,
          attachments JSONB,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "project_comments_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON DELETE CASCADE,
          CONSTRAINT "project_comments_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`CREATE INDEX IF NOT EXISTS "project_comments_projectId_idx" ON project_comments("projectId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "project_comments_employeeId_idx" ON project_comments("employeeId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "project_comments_createdAt_idx" ON project_comments("createdAt")`)

      // Create task_comments table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS task_comments (
          id TEXT PRIMARY KEY,
          "taskId" TEXT NOT NULL,
          "employeeId" TEXT NOT NULL,
          comment TEXT NOT NULL,
          attachments JSONB,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "task_comments_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON DELETE CASCADE,
          CONSTRAINT "task_comments_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE CASCADE
        )
      `)

      await pool.query(`CREATE INDEX IF NOT EXISTS "task_comments_taskId_idx" ON task_comments("taskId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "task_comments_employeeId_idx" ON task_comments("employeeId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "task_comments_createdAt_idx" ON task_comments("createdAt")`)

      // Create task_history table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS task_history (
          id TEXT PRIMARY KEY,
          "taskId" TEXT NOT NULL,
          "employeeId" TEXT,
          action TEXT NOT NULL,
          field TEXT,
          "oldValue" TEXT,
          "newValue" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "task_history_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON DELETE CASCADE,
          CONSTRAINT "task_history_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employees(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`CREATE INDEX IF NOT EXISTS "task_history_taskId_idx" ON task_history("taskId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "task_history_employeeId_idx" ON task_history("employeeId")`)
      await pool.query(`CREATE INDEX IF NOT EXISTS "task_history_createdAt_idx" ON task_history("createdAt")`)

      console.log('✅ Project management tables created successfully')

      // ====================================
      // POST-TABLE-CREATION MIGRATIONS
      // ====================================
      
      console.log('🔄 Running post-creation migrations for existing databases...')

      // Add purchaseOrderItemId foreign key constraint to inventory_transactions
      // (This runs after purchase_order_items table is created)
      // Note: Column already exists in table, we just need to add the FK constraint
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE constraint_name = 'inventory_transactions_purchaseOrderItemId_fkey'
            AND table_name = 'inventory_transactions'
          ) THEN
            ALTER TABLE inventory_transactions ADD CONSTRAINT "inventory_transactions_purchaseOrderItemId_fkey" 
              FOREIGN KEY ("purchaseOrderItemId") REFERENCES purchase_order_items(id) ON DELETE SET NULL;
          END IF;
        END $$;
      `)
      
      // Create index for purchaseOrderItemId in inventory_transactions if it doesn't exist
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_transactions_purchaseOrderItemId_idx" ON inventory_transactions("purchaseOrderItemId")
      `)

      // Add salesOrderItemId column to inventory_transactions if it doesn't exist
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'inventory_transactions' AND column_name = 'salesOrderItemId'
          ) THEN
            ALTER TABLE inventory_transactions ADD COLUMN "salesOrderItemId" TEXT;
          END IF;
        END $$;
      `)

      // Add salesOrderItemId foreign key constraint to inventory_transactions
      // (This runs after sales_order_items table is created)
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE constraint_name = 'inventory_transactions_salesOrderItemId_fkey'
            AND table_name = 'inventory_transactions'
          ) THEN
            ALTER TABLE inventory_transactions ADD CONSTRAINT "inventory_transactions_salesOrderItemId_fkey" 
              FOREIGN KEY ("salesOrderItemId") REFERENCES sales_order_items(id) ON DELETE SET NULL;
          END IF;
        END $$;
      `)
      
      // Create index for salesOrderItemId in inventory_transactions if it doesn't exist
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "inventory_transactions_salesOrderItemId_idx" ON inventory_transactions("salesOrderItemId")
      `)

      // Add variantCombinationId column to purchase_order_items if it doesn't exist
      // (For databases created before variant support was added)
      await pool.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'purchase_order_items' AND column_name = 'variantCombinationId'
          ) THEN
            ALTER TABLE purchase_order_items ADD COLUMN "variantCombinationId" TEXT;
            ALTER TABLE purchase_order_items ADD CONSTRAINT "purchase_order_items_variantCombinationId_fkey" 
              FOREIGN KEY ("variantCombinationId") REFERENCES product_variant_combinations(id) ON DELETE SET NULL;
          END IF;
        END $$;
      `)
      
      // Create index for variantCombinationId in purchase_order_items if it doesn't exist
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "purchase_order_items_variantCombinationId_idx" ON purchase_order_items("variantCombinationId")
      `)

      console.log('✅ Post-creation migrations completed successfully')

      // ====================================
      // ACCOUNTING SYSTEM TABLES
      // ====================================

      console.log('🔄 Creating accounting system tables...')

      // Create Account Type enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "AccountType" AS ENUM (
            'ASSET',
            'LIABILITY',
            'EQUITY',
            'REVENUE',
            'EXPENSE'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create Account Category enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "AccountCategory" AS ENUM (
            'CURRENT_ASSET',
            'NON_CURRENT_ASSET',
            'CURRENT_LIABILITY',
            'NON_CURRENT_LIABILITY',
            'EQUITY',
            'OPERATING_REVENUE',
            'NON_OPERATING_REVENUE',
            'OPERATING_EXPENSE',
            'NON_OPERATING_EXPENSE',
            'COST_OF_GOODS_SOLD'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create Journal Entry Status enum
      await pool.query(`
        DO $$ BEGIN
          CREATE TYPE "JournalEntryStatus" AS ENUM (
            'DRAFT',
            'POSTED',
            'VOID'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `)

      // Create accounts table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS accounts (
          id TEXT PRIMARY KEY,
          code TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          type "AccountType" NOT NULL,
          category "AccountCategory" NOT NULL,
          description TEXT,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          balance DECIMAL(12, 2) NOT NULL DEFAULT 0,
          "parentId" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "accounts_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES accounts(id) ON DELETE SET NULL
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "accounts_code_idx" ON accounts(code)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "accounts_type_idx" ON accounts(type)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "accounts_category_idx" ON accounts(category)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "accounts_isActive_idx" ON accounts("isActive")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "accounts_parentId_idx" ON accounts("parentId")
      `)

      // Create account_mappings table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS account_mappings (
          id TEXT PRIMARY KEY,
          "tenantId" TEXT UNIQUE NOT NULL,
          "purchaseOrderMappings" JSONB,
          "billMappings" JSONB,
          "paymentMappings" JSONB,
          "salesMappings" JSONB,
          "inventoryMappings" JSONB,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "account_mappings_tenantId_idx" ON account_mappings("tenantId")
      `)

      // Create journal_entries table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS journal_entries (
          id TEXT PRIMARY KEY,
          "storeId" TEXT NOT NULL,
          "entryNumber" TEXT UNIQUE NOT NULL,
          date TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          description TEXT NOT NULL,
          reference TEXT,
          status "JournalEntryStatus" NOT NULL DEFAULT 'DRAFT',
          "createdById" TEXT NOT NULL,
          "approvedById" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "approvedAt" TIMESTAMP(3),
          CONSTRAINT "journal_entries_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
          CONSTRAINT "journal_entries_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES employees(id) ON DELETE RESTRICT,
          CONSTRAINT "journal_entries_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES employees(id) ON DELETE RESTRICT
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "journal_entries_storeId_idx" ON journal_entries("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "journal_entries_date_idx" ON journal_entries(date)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "journal_entries_status_idx" ON journal_entries(status)
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "journal_entries_createdById_idx" ON journal_entries("createdById")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "journal_entries_approvedById_idx" ON journal_entries("approvedById")
      `)

      // Create journal_entry_lines table
      await pool.query(`
        CREATE TABLE IF NOT EXISTS journal_entry_lines (
          id TEXT PRIMARY KEY,
          "journalEntryId" TEXT NOT NULL,
          "storeId" TEXT NOT NULL,
          "accountId" TEXT NOT NULL,
          description TEXT,
          debit DECIMAL(12, 2) NOT NULL DEFAULT 0,
          credit DECIMAL(12, 2) NOT NULL DEFAULT 0,
          "lineNumber" INTEGER NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "journal_entry_lines_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES journal_entries(id) ON DELETE CASCADE,
          CONSTRAINT "journal_entry_lines_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES stores(id) ON DELETE CASCADE,
          CONSTRAINT "journal_entry_lines_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON DELETE RESTRICT
        )
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "journal_entry_lines_journalEntryId_idx" ON journal_entry_lines("journalEntryId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "journal_entry_lines_storeId_idx" ON journal_entry_lines("storeId")
      `)

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "journal_entry_lines_accountId_idx" ON journal_entry_lines("accountId")
      `)

      console.log('✅ Accounting system tables created successfully')

      // ====================================
      // POS ENHANCEMENT TABLES
      // ====================================

      console.log('🔄 Creating POS enhancement tables...')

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

      // Add foreign key constraint from orders to cash_drawer_sessions (now that cash_drawer_sessions exists)
      await pool.query(`
        DO $$ 
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint 
            WHERE conname = 'orders_cashDrawerSessionId_fkey'
          ) THEN
            ALTER TABLE orders 
            ADD CONSTRAINT "orders_cashDrawerSessionId_fkey" 
            FOREIGN KEY ("cashDrawerSessionId") 
            REFERENCES cash_drawer_sessions(id) 
            ON DELETE SET NULL;
          END IF;
        END $$;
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

      // Gift Cards, Coupons, Loyalty, Kitchen, Payment Gateway, Inventory Batches, Serial Numbers, Sync Queue, Audit Logs
      // (Adding remaining tables from sync script)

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

      console.log('✅ POS enhancement tables created successfully')

      // ====================================
      // SEED ROLE-BASED ACCESS CONTROL DATA
      // ====================================
      
      console.log('🔄 Seeding roles and modules...')

      // Insert default modules with proper categorization
      await pool.query(`
        INSERT INTO modules (id, name, "displayName", description, category, "sortOrder", "isActive") VALUES
        -- Core Modules
        (gen_random_uuid()::text, 'dashboard', 'Dashboard', 'Main dashboard and overview', 'core', 1, true),
        (gen_random_uuid()::text, 'pos', 'Point of Sale', 'POS terminal and checkout', 'core', 2, true),
        
        -- Inventory & Products
        (gen_random_uuid()::text, 'products', 'Products', 'Product catalog management', 'inventory', 10, true),
        (gen_random_uuid()::text, 'categories', 'Categories', 'Product category management', 'inventory', 11, true),
        (gen_random_uuid()::text, 'inventory', 'Inventory', 'Stock and inventory tracking', 'inventory', 12, true),
        
        -- Procurement
        (gen_random_uuid()::text, 'suppliers', 'Suppliers', 'Supplier management', 'procurement', 15, true),
        (gen_random_uuid()::text, 'purchase-orders', 'Purchase Orders', 'Purchase order management', 'procurement', 16, true),
        (gen_random_uuid()::text, 'bills', 'Bills', 'Supplier bill and payment management', 'procurement', 17, true),
        
        -- Sales & Orders
        (gen_random_uuid()::text, 'orders', 'Orders', 'Order management and processing', 'sales', 20, true),
        (gen_random_uuid()::text, 'customers', 'Customers', 'Customer relationship management', 'sales', 21, true),
        (gen_random_uuid()::text, 'invoices', 'Invoices', 'Invoice and billing management', 'sales', 22, true),
        (gen_random_uuid()::text, 'promotions', 'Promotions', 'Discount and promotion management', 'sales', 23, true),
        (gen_random_uuid()::text, 'appointments', 'Appointments', 'Appointment scheduling and management', 'sales', 24, true),
        
        -- Financial & Accounting
        (gen_random_uuid()::text, 'accounting', 'Accounting', 'Journal entries and chart of accounts', 'financial', 30, true),
        (gen_random_uuid()::text, 'financial', 'Financial Reports', 'Financial management and reporting', 'financial', 31, true),
        (gen_random_uuid()::text, 'payments', 'Payment Methods', 'Payment method configuration', 'financial', 32, true),
        
        -- Reports & Analytics
        (gen_random_uuid()::text, 'reports', 'Reports', 'Sales and business analytics', 'reports', 40, true),
        
        -- Management
        (gen_random_uuid()::text, 'employees', 'Employees', 'Employee management and records', 'management', 50, true),
        (gen_random_uuid()::text, 'stores', 'Stores', 'Store location management', 'management', 51, true),
        (gen_random_uuid()::text, 'pos_devices', 'POS Devices', 'POS device management', 'management', 52, true),
        (gen_random_uuid()::text, 'settings', 'Settings', 'System settings and configuration', 'management', 53, true),
        (gen_random_uuid()::text, 'roles', 'Roles & Permissions', 'User role and permission management', 'management', 54, true),
        
        -- System
        (gen_random_uuid()::text, 'sync', 'Data Sync', 'Data synchronization', 'system', 60, true),
        (gen_random_uuid()::text, 'audit', 'Audit Logs', 'System audit and activity logs', 'system', 61, true)
        ON CONFLICT (name) DO NOTHING
      `)

      // Insert default roles with proper hierarchy
      await pool.query(`
        INSERT INTO roles (id, name, description, "isDefault", "isActive") VALUES
        (gen_random_uuid()::text, 'Administrator', 'Full system access with all permissions', false, true),
        (gen_random_uuid()::text, 'Store Manager', 'Manages store operations, staff, and inventory', false, true),
        (gen_random_uuid()::text, 'Assistant Manager', 'Assists with store management and supervises staff', false, true),
        (gen_random_uuid()::text, 'Accountant', 'Manages financial records and accounting', false, true),
        (gen_random_uuid()::text, 'Inventory Manager', 'Manages inventory, products, and suppliers', false, true),
        (gen_random_uuid()::text, 'Cashier', 'Processes sales and handles customer transactions', true, true),
        (gen_random_uuid()::text, 'Sales Associate', 'Assists customers and processes sales', false, true),
        (gen_random_uuid()::text, 'Stock Clerk', 'Manages stock and inventory updates', false, true)
        ON CONFLICT (name) DO NOTHING
      `)

      console.log('✅ Modules and roles created')

      // Set up permissions for Administrator role (full access to everything)
      await pool.query(`
        WITH admin_role AS (
          SELECT id FROM roles WHERE name = 'Administrator' LIMIT 1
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

      // Set up permissions for Store Manager role (full operational access except system settings)
      await pool.query(`
        WITH manager_role AS (
          SELECT id FROM roles WHERE name = 'Store Manager' LIMIT 1
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          manager_role.id,
          modules.id,
          true,
          CASE 
            WHEN modules.name IN ('audit', 'sync') THEN false 
            ELSE true 
          END,
          CASE 
            WHEN modules.name IN ('audit', 'sync', 'roles') THEN false 
            ELSE true 
          END,
          false
        FROM manager_role, modules
        WHERE modules.name NOT IN ('sync')
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      // Set up permissions for Assistant Manager role
      await pool.query(`
        WITH assistant_role AS (
          SELECT id FROM roles WHERE name = 'Assistant Manager' LIMIT 1
        ),
        assistant_modules AS (
          SELECT id FROM modules 
          WHERE name IN ('dashboard', 'pos', 'products', 'categories', 'inventory', 'orders', 'customers', 
                         'invoices', 'promotions', 'employees', 'reports')
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          assistant_role.id,
          assistant_modules.id,
          true,
          CASE 
            WHEN modules.name IN ('employees', 'financial') THEN false 
            ELSE true 
          END,
          CASE 
            WHEN modules.name IN ('employees', 'financial', 'invoices') THEN false 
            ELSE true 
          END,
          false
        FROM assistant_role, assistant_modules
        JOIN modules ON assistant_modules.id = modules.id
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      // Set up permissions for Accountant role (financial focus)
      await pool.query(`
        WITH accountant_role AS (
          SELECT id FROM roles WHERE name = 'Accountant' LIMIT 1
        ),
        accountant_modules AS (
          SELECT id FROM modules 
          WHERE name IN ('dashboard', 'accounting', 'financial', 'invoices', 'bills', 'payments', 'reports', 'orders', 'customers')
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          accountant_role.id,
          accountant_modules.id,
          true,
          CASE 
            WHEN modules.name IN ('accounting', 'financial', 'invoices', 'bills', 'payments') THEN true 
            ELSE false 
          END,
          CASE 
            WHEN modules.name IN ('accounting', 'bills') THEN true 
            ELSE false 
          END,
          false
        FROM accountant_role, accountant_modules
        JOIN modules ON accountant_modules.id = modules.id
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      // Set up permissions for Inventory Manager role
      await pool.query(`
        WITH inventory_role AS (
          SELECT id FROM roles WHERE name = 'Inventory Manager' LIMIT 1
        ),
        inventory_modules AS (
          SELECT id FROM modules 
          WHERE name IN ('dashboard', 'products', 'categories', 'inventory', 'suppliers', 'purchase-orders', 'bills',
                         'orders', 'reports', 'pos')
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          inventory_role.id,
          inventory_modules.id,
          true,
          CASE 
            WHEN modules.name IN ('products', 'categories', 'inventory', 'suppliers', 'purchase-orders', 'bills') THEN true 
            ELSE false 
          END,
          CASE 
            WHEN modules.name IN ('products', 'categories', 'inventory', 'purchase-orders') THEN true 
            ELSE false 
          END,
          false
        FROM inventory_role, inventory_modules
        JOIN modules ON inventory_modules.id = modules.id
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      // Set up permissions for Cashier role (POS focused)
      await pool.query(`
        WITH cashier_role AS (
          SELECT id FROM roles WHERE name = 'Cashier' LIMIT 1
        ),
        cashier_modules AS (
          SELECT id FROM modules 
          WHERE name IN ('dashboard', 'pos', 'products', 'orders', 'customers', 'invoices', 'promotions')
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          cashier_role.id,
          cashier_modules.id,
          true,
          CASE 
            WHEN modules.name IN ('pos', 'orders', 'customers', 'invoices') THEN true 
            ELSE false 
          END,
          false,
          false
        FROM cashier_role, cashier_modules
        JOIN modules ON cashier_modules.id = modules.id
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      // Set up permissions for Sales Associate role
      await pool.query(`
        WITH sales_role AS (
          SELECT id FROM roles WHERE name = 'Sales Associate' LIMIT 1
        ),
        sales_modules AS (
          SELECT id FROM modules 
          WHERE name IN ('dashboard', 'pos', 'products', 'orders', 'customers', 'invoices', 'promotions', 'reports')
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          sales_role.id,
          sales_modules.id,
          true,
          CASE 
            WHEN modules.name IN ('pos', 'orders', 'customers', 'invoices') THEN true 
            ELSE false 
          END,
          false,
          false
        FROM sales_role, sales_modules
        JOIN modules ON sales_modules.id = modules.id
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      // Set up permissions for Stock Clerk role
      await pool.query(`
        WITH stock_role AS (
          SELECT id FROM roles WHERE name = 'Stock Clerk' LIMIT 1
        ),
        stock_modules AS (
          SELECT id FROM modules 
          WHERE name IN ('dashboard', 'products', 'inventory', 'suppliers', 'categories')
        )
        INSERT INTO role_modules (id, "roleId", "moduleId", "canRead", "canWrite", "canDelete", "canAdmin")
        SELECT 
          gen_random_uuid()::text,
          stock_role.id,
          stock_modules.id,
          true,
          CASE 
            WHEN modules.name IN ('inventory') THEN true 
            ELSE false 
          END,
          false,
          false
        FROM stock_role, stock_modules
        JOIN modules ON stock_modules.id = modules.id
        ON CONFLICT ("roleId", "moduleId") DO NOTHING
      `)

      console.log('✅ Role permissions configured successfully')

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
   * Seed default accounts for a new tenant
   * This creates a standard chart of accounts
   */
  static async seedDefaultAccounts(databaseUrl: string): Promise<void> {
    const pool = new Pool({ connectionString: databaseUrl })

    try {
      console.log('🌱 Seeding default accounts...')

      // Check if accounts already exist
      const checkResult = await pool.query('SELECT COUNT(*) as count FROM accounts')
      const accountCount = parseInt(checkResult.rows[0].count)

      if (accountCount > 0) {
        console.log('⏭️  Accounts already exist, skipping seed')
        return
      }

      // Insert default chart of accounts
      await pool.query(`
        INSERT INTO accounts (id, code, name, type, category, description, "isActive", balance)
        VALUES 
          -- ASSETS
          ('acc_1000', '1000', 'Cash', 'ASSET', 'CURRENT_ASSET', 'Cash on hand and in bank', true, 0),
          ('acc_1010', '1010', 'Petty Cash', 'ASSET', 'CURRENT_ASSET', 'Small cash fund for minor expenses', true, 0),
          ('acc_1100', '1100', 'Accounts Receivable', 'ASSET', 'CURRENT_ASSET', 'Money owed by customers', true, 0),
          ('acc_1200', '1200', 'Inventory', 'ASSET', 'CURRENT_ASSET', 'Products available for sale', true, 0),
          ('acc_1300', '1300', 'Prepaid Expenses', 'ASSET', 'CURRENT_ASSET', 'Expenses paid in advance', true, 0),
          ('acc_1500', '1500', 'Equipment', 'ASSET', 'NON_CURRENT_ASSET', 'Business equipment and machinery', true, 0),
          ('acc_1510', '1510', 'Furniture & Fixtures', 'ASSET', 'NON_CURRENT_ASSET', 'Office furniture and fixtures', true, 0),
          ('acc_1600', '1600', 'Accumulated Depreciation', 'ASSET', 'NON_CURRENT_ASSET', 'Accumulated depreciation on fixed assets', true, 0),
          
          -- LIABILITIES
          ('acc_2000', '2000', 'Accounts Payable', 'LIABILITY', 'CURRENT_LIABILITY', 'Money owed to suppliers', true, 0),
          ('acc_2100', '2100', 'Sales Tax Payable', 'LIABILITY', 'CURRENT_LIABILITY', 'Sales tax collected from customers', true, 0),
          ('acc_2200', '2200', 'Wages Payable', 'LIABILITY', 'CURRENT_LIABILITY', 'Salaries and wages owed to employees', true, 0),
          ('acc_2300', '2300', 'Short-term Loans', 'LIABILITY', 'CURRENT_LIABILITY', 'Loans due within one year', true, 0),
          ('acc_2500', '2500', 'Long-term Loans', 'LIABILITY', 'NON_CURRENT_LIABILITY', 'Loans due after one year', true, 0),
          
          -- EQUITY
          ('acc_3000', '3000', 'Owner''s Equity', 'EQUITY', 'EQUITY', 'Owner''s investment in the business', true, 0),
          ('acc_3100', '3100', 'Retained Earnings', 'EQUITY', 'EQUITY', 'Accumulated profits retained in business', true, 0),
          ('acc_3200', '3200', 'Drawings', 'EQUITY', 'EQUITY', 'Owner withdrawals from the business', true, 0),
          
          -- REVENUE
          ('acc_4000', '4000', 'Sales Revenue', 'REVENUE', 'OPERATING_REVENUE', 'Revenue from product sales', true, 0),
          ('acc_4100', '4100', 'Service Revenue', 'REVENUE', 'OPERATING_REVENUE', 'Revenue from services provided', true, 0),
          ('acc_4900', '4900', 'Other Income', 'REVENUE', 'NON_OPERATING_REVENUE', 'Miscellaneous income', true, 0),
          
          -- EXPENSES - Cost of Goods Sold
          ('acc_5000', '5000', 'Cost of Goods Sold', 'EXPENSE', 'COST_OF_GOODS_SOLD', 'Direct costs of products sold', true, 0),
          ('acc_5100', '5100', 'Purchase Returns', 'EXPENSE', 'COST_OF_GOODS_SOLD', 'Returns of purchased inventory', true, 0),
          
          -- EXPENSES - Operating
          ('acc_6000', '6000', 'Salaries & Wages', 'EXPENSE', 'OPERATING_EXPENSE', 'Employee salaries and wages', true, 0),
          ('acc_6100', '6100', 'Rent Expense', 'EXPENSE', 'OPERATING_EXPENSE', 'Rent for business premises', true, 0),
          ('acc_6200', '6200', 'Utilities', 'EXPENSE', 'OPERATING_EXPENSE', 'Electricity, water, internet', true, 0),
          ('acc_6300', '6300', 'Office Supplies', 'EXPENSE', 'OPERATING_EXPENSE', 'Office supplies and materials', true, 0),
          ('acc_6400', '6400', 'Marketing & Advertising', 'EXPENSE', 'OPERATING_EXPENSE', 'Marketing and promotional expenses', true, 0),
          ('acc_6500', '6500', 'Insurance', 'EXPENSE', 'OPERATING_EXPENSE', 'Business insurance premiums', true, 0),
          ('acc_6600', '6600', 'Repairs & Maintenance', 'EXPENSE', 'OPERATING_EXPENSE', 'Equipment and property maintenance', true, 0),
          ('acc_6700', '6700', 'Depreciation Expense', 'EXPENSE', 'OPERATING_EXPENSE', 'Depreciation of fixed assets', true, 0),
          ('acc_6800', '6800', 'Bank Charges', 'EXPENSE', 'OPERATING_EXPENSE', 'Bank fees and charges', true, 0),
          ('acc_6900', '6900', 'Miscellaneous Expense', 'EXPENSE', 'OPERATING_EXPENSE', 'Other operating expenses', true, 0),
          
          -- EXPENSES - Non-Operating
          ('acc_7000', '7000', 'Interest Expense', 'EXPENSE', 'NON_OPERATING_EXPENSE', 'Interest on loans and debts', true, 0),
          ('acc_7100', '7100', 'Loss on Asset Disposal', 'EXPENSE', 'NON_OPERATING_EXPENSE', 'Loss from selling assets', true, 0)
        ON CONFLICT (id) DO NOTHING
      `)

      console.log('✅ Default accounts seeded successfully')
    } catch (error) {
      console.error('❌ Error seeding default accounts:', error)
      throw new Error(`Failed to seed default accounts: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      await pool.end()
    }
  }

  /**
   * Seed default account mappings for a new tenant
   * Maps common transaction types to default accounts
   */
  static async seedDefaultAccountMapping(databaseUrl: string, tenantId: string): Promise<void> {
    const pool = new Pool({ connectionString: databaseUrl })

    try {
      console.log('🗺️  Seeding default account mappings...')

      // Check if account mapping already exists
      const checkResult = await pool.query('SELECT COUNT(*) as count FROM account_mappings WHERE "tenantId" = $1', [tenantId])
      const mappingCount = parseInt(checkResult.rows[0].count)

      if (mappingCount > 0) {
        console.log('⏭️  Account mappings already exist, skipping seed')
        return
      }

      // Get default account IDs
      const accounts = await pool.query(`
        SELECT id, code FROM accounts 
        WHERE code IN ('1000', '1100', '1200', '2000', '2100', '4000', '5000', '6300')
      `)

      if (accounts.rows.length === 0) {
        throw new Error('No default accounts found. Please seed default accounts first.')
      }

      console.log(`   📋 Found ${accounts.rows.length} default accounts`)

      const accountMap: Record<string, string> = {}
      accounts.rows.forEach((row: { id: string; code: string }) => {
        accountMap[row.code] = row.id
      })

      // Validate all required accounts exist
      const requiredCodes = ['1000', '1100', '1200', '2000', '2100', '4000', '5000', '6300']
      const missingCodes = requiredCodes.filter(code => !accountMap[code])
      if (missingCodes.length > 0) {
        throw new Error(`Missing required accounts: ${missingCodes.join(', ')}`)
      }

      // Prepare default mappings
      const purchaseOrderMappings = {
        inventoryAssetAccountId: accountMap['1200'], // Inventory
        accountsPayableAccountId: accountMap['2000'], // Accounts Payable
        inputTaxAccountId: accountMap['2100'] // Sales Tax Payable (used for input tax)
      }

      const billMappings = {
        expenseAccountId: accountMap['6300'], // Office Supplies (default expense)
        accountsPayableAccountId: accountMap['2000'], // Accounts Payable
        inputTaxAccountId: accountMap['2100'] // Sales Tax Payable (used for input tax)
      }

      const paymentMappings = {
        methodMappings: [
          {
            methodId: 'default_cash',
            methodName: 'Cash',
            accountId: accountMap['1000'] // Cash
          }
        ]
      }

      const salesMappings = {
        revenueAccountId: accountMap['4000'], // Sales Revenue
        accountsReceivableAccountId: accountMap['1100'], // Accounts Receivable
        outputTaxAccountId: accountMap['2100'] // Sales Tax Payable (used for output tax)
      }

      const inventoryMappings = {
        inventoryAssetAccountId: accountMap['1200'], // Inventory
        cogsAccountId: accountMap['5000'], // Cost of Goods Sold
        adjustmentAccountId: accountMap['5000'] // COGS (for adjustments)
      }

      // Insert default account mapping
      const mappingId = `accmap_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
      await pool.query(`
        INSERT INTO account_mappings (
          id, 
          "tenantId", 
          "purchaseOrderMappings", 
          "billMappings", 
          "paymentMappings", 
          "salesMappings", 
          "inventoryMappings",
          "createdAt",
          "updatedAt"
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      `, [
        mappingId,
        tenantId,
        JSON.stringify(purchaseOrderMappings),
        JSON.stringify(billMappings),
        JSON.stringify(paymentMappings),
        JSON.stringify(salesMappings),
        JSON.stringify(inventoryMappings)
      ])

      console.log('✅ Default account mappings seeded successfully')
      console.log('   📊 Mapped accounts:')
      console.log(`      - Inventory Asset: ${accountMap['1200']} (1200)`)
      console.log(`      - Accounts Payable: ${accountMap['2000']} (2000)`)
      console.log(`      - Accounts Receivable: ${accountMap['1100']} (1100)`)
      console.log(`      - Sales Revenue: ${accountMap['4000']} (4000)`)
      console.log(`      - COGS: ${accountMap['5000']} (5000)`)
      console.log(`      - Tax: ${accountMap['2100']} (2100)`)
      console.log(`      - Cash: ${accountMap['1000']} (1000)`)
    } catch (error) {
      console.error('❌ Error seeding default account mappings:', error)
      throw new Error(`Failed to seed default account mappings: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      await pool.end()
    }
  }

  /**
   * Seed default store for a new tenant
   * Creates a default store named "Main Store" on signup
   */
  static async seedDefaultStore(databaseUrl: string, tenantName: string): Promise<void> {
    const pool = new Pool({ connectionString: databaseUrl })

    try {
      console.log('🏪 Seeding default store...')

      // Check if stores already exist
      const checkResult = await pool.query('SELECT COUNT(*) as count FROM stores')
      const storeCount = parseInt(checkResult.rows[0].count)

      if (storeCount > 0) {
        console.log('⏭️  Store already exists, skipping seed')
        return
      }

      // Generate a unique ID for the store
      const storeId = `store_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`

      // Insert default store
      await pool.query(`
        INSERT INTO stores (id, name, address, city, state, "zipCode", country, phone, email, "taxRate", "isActive", "createdAt", "updatedAt")
        VALUES ($1, $2, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, true, NOW(), NOW())
      `, [storeId, `${tenantName} - Main Store`])

      console.log('✅ Default store seeded successfully:', storeId)
    } catch (error) {
      console.error('❌ Error seeding default store:', error)
      throw new Error(`Failed to seed default store: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      await pool.end()
    }
  }

  /**
   * Seed default appointment system data (settings, sample service)
   */
  static async seedAppointmentSystem(databaseUrl: string): Promise<void> {
    const pool = new Pool({ connectionString: databaseUrl })

    try {
      console.log('📅 Seeding appointment system...')

      // Get the first store
      const storeResult = await pool.query('SELECT id FROM stores LIMIT 1')
      if (storeResult.rows.length === 0) {
        console.log('⏭️  No store found, skipping appointment seed')
        return
      }
      const storeId = storeResult.rows[0].id

      // Check if appointment settings already exist
      const settingsResult = await pool.query('SELECT COUNT(*) as count FROM appointment_settings WHERE "storeId" = $1', [storeId])
      const settingsCount = parseInt(settingsResult.rows[0].count)

      if (settingsCount > 0) {
        console.log('⏭️  Appointment settings already exist, skipping seed')
        return
      }

      // Insert default appointment settings
      const settingsId = `appsetting_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
      await pool.query(`
        INSERT INTO appointment_settings (
          id, "storeId", "allowOnlineBooking", "advanceBookingDays", "minAdvanceBookingHours",
          "slotInterval", "startTime", "endTime", "workingDays", "allowDoubleBooking",
          "autoConfirm", "sendReminderEmail", "sendReminderSMS", "reminderHoursBefore",
          "allowCancellation", "cancellationHoursBefore", "chargeNoShowFee", "noShowFeePercentage",
          "createdAt", "updatedAt"
        )
        VALUES (
          $1, $2, true, 30, 2,
          30, '09:00', '17:00', '1,2,3,4,5', false,
          false, true, false, 24,
          true, 24, false, 0,
          NOW(), NOW()
        )
      `, [settingsId, storeId])

      // Insert a sample service
      const serviceId = `service_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
      await pool.query(`
        INSERT INTO appointment_services (
          id, "storeId", name, description, category,
          duration, "bufferTime", "allowBooking", "advanceBookingDays",
          price, currency, "maxCapacity", "displayOrder", "isActive",
          "createdAt", "updatedAt"
        )
        VALUES (
          $1, $2, 'General Consultation', 'Standard consultation service', 'Consultation',
          30, 5, true, NULL,
          100000, 'IDR', 1, 1, true,
          NOW(), NOW()
        )
      `, [serviceId, storeId])

      console.log('✅ Appointment system seeded successfully')
    } catch (error) {
      console.error('❌ Error seeding appointment system:', error)
      throw new Error(`Failed to seed appointment system: ${error instanceof Error ? error.message : 'Unknown error'}`)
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
