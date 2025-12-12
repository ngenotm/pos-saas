import { config } from "dotenv"
import { resolve } from "path"
import { Pool } from "pg"
import { PrismaClient } from "@prisma/client"

// Load environment variables
config({ path: resolve(process.cwd(), ".env.local") })
config({ path: resolve(process.cwd(), ".env") })

async function checkInvoiceSchema() {
  console.log("🔍 Checking invoice schema in tenant databases...\n")

  const mainPrisma = new PrismaClient()

  try {
    // Get first tenant with database
    const tenants = await mainPrisma.tenant.findMany({
      where: {
        databaseName: { not: null },
      },
      select: {
        id: true,
        name: true,
        databaseName: true,
      },
      take: 1,
    })

    if (tenants.length === 0) {
      console.log("No tenants found with databases")
      return
    }

    const tenant = tenants[0]
    const baseUrl = process.env.MAIN_DATABASE_URL
    const tenantDbUrl = baseUrl?.replace(/\/[^\/]*$/, `/${tenant.databaseName}`)

    if (!tenantDbUrl) {
      console.log("Could not build database URL")
      return
    }

    console.log(`🔍 Checking database: ${tenant.databaseName}\n`)

    const tenantPool = new Pool({ connectionString: tenantDbUrl })

    try {
      console.log(`🔍 Checking database: ${tenant.databaseName}\n`)

      // Check invoices table columns
      console.log("📋 INVOICES TABLE COLUMNS:")
      const invoiceColumns = await tenantPool.query(`
        SELECT 
          column_name, 
          data_type, 
          is_nullable,
          column_default,
          CASE 
            WHEN data_type = 'numeric' THEN 
              '(' || numeric_precision::text || ',' || numeric_scale::text || ')'
            ELSE ''
          END as precision_scale
        FROM information_schema.columns
        WHERE table_name = 'invoices'
        ORDER BY ordinal_position
      `)

      invoiceColumns.rows.forEach((col) => {
        console.log(
          `  - ${col.column_name.padEnd(25)} ${col.data_type.padEnd(20)} ${
            col.precision_scale || ""
          } ${col.is_nullable === "NO" ? "NOT NULL" : "NULL"} ${
            col.column_default ? `DEFAULT ${col.column_default}` : ""
          }`
        )
      })

      console.log("\n📋 INVOICE_ITEMS TABLE COLUMNS:")
      const itemColumns = await tenantPool.query(`
        SELECT 
          column_name, 
          data_type, 
          is_nullable,
          column_default,
          CASE 
            WHEN data_type = 'numeric' THEN 
              '(' || numeric_precision::text || ',' || numeric_scale::text || ')'
            ELSE ''
          END as precision_scale
        FROM information_schema.columns
        WHERE table_name = 'invoice_items'
        ORDER BY ordinal_position
      `)

      itemColumns.rows.forEach((col) => {
        console.log(
          `  - ${col.column_name.padEnd(25)} ${col.data_type.padEnd(20)} ${
            col.precision_scale || ""
          } ${col.is_nullable === "NO" ? "NOT NULL" : "NULL"} ${
            col.column_default ? `DEFAULT ${col.column_default}` : ""
          }`
        )
      })

      console.log("\n📋 INVOICE_PAYMENTS TABLE COLUMNS:")
      const paymentColumns = await tenantPool.query(`
        SELECT 
          column_name, 
          data_type, 
          is_nullable,
          column_default
        FROM information_schema.columns
        WHERE table_name = 'invoice_payments'
        ORDER BY ordinal_position
      `)

      paymentColumns.rows.forEach((col) => {
        console.log(
          `  - ${col.column_name.padEnd(25)} ${col.data_type.padEnd(20)} ${
            col.is_nullable === "NO" ? "NOT NULL" : "NULL"
          } ${col.column_default ? `DEFAULT ${col.column_default}` : ""}`
        )
      })
    } finally {
      await tenantPool.end()
    }
  } finally {
    await mainPrisma.$disconnect()
  }
}

checkInvoiceSchema()
  .then(() => {
    console.log("\n✅ Schema check completed")
    process.exit(0)
  })
  .catch((error) => {
    console.error("\n❌ Error checking schema:", error)
    process.exit(1)
  })
