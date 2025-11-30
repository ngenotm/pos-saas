import { Pool } from 'pg'
import './load-env'
import mainPrisma from '../lib/prisma-main'

const paymentMethodMappings = [
  { enum: 'CASH', id: 'cash_001', name: 'Cash' },
  { enum: 'CREDIT_CARD', id: 'cc_001', name: 'Credit Card' },
  { enum: 'DEBIT_CARD', id: 'dc_001', name: 'Debit Card' },
  { enum: 'MOBILE_PAYMENT', id: 'mp_001', name: 'Mobile Payment' },
  { enum: 'BANK_TRANSFER', id: 'bt_001', name: 'Bank Transfer' },
  { enum: 'CHECK', id: 'check_001', name: 'Check' },
  { enum: 'OTHER', id: 'other_001', name: 'Other' }
]

async function fixStore34() {
  // Get Store 34's database URL
  const tenant = await mainPrisma.tenant.findFirst({
    where: {
      name: 'Store 34'
    },
    select: {
      name: true,
      databaseUrl: true,
    },
  })

  if (!tenant) {
    console.log('❌ Store 34 not found')
    return
  }

  console.log(`🔧 Fixing Store 34 payment system...`)
  const pool = new Pool({ connectionString: tenant.databaseUrl })

  try {
    await pool.query('BEGIN')
    
    // Check current payments table structure
    const paymentsColumns = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'payments'
    `)
    
    const hasPaymentMethod = paymentsColumns.rows.some(row => row.column_name === 'paymentMethod')
    const hasPaymentMethodId = paymentsColumns.rows.some(row => row.column_name === 'paymentMethodId')
    
    console.log(`Current payments table has:`)
    console.log(`  - paymentMethod (enum): ${hasPaymentMethod}`)
    console.log(`  - paymentMethodId (FK): ${hasPaymentMethodId}`)
    
    if (hasPaymentMethod && !hasPaymentMethodId) {
      console.log('🔄 Converting enum-based payments to FK-based...')
      
      // Add the new paymentMethodId column
      await pool.query(`
        ALTER TABLE payments 
        ADD COLUMN "paymentMethodId" TEXT
      `)
      
      // Update existing payments to use the new FK system
      for (const mapping of paymentMethodMappings) {
        await pool.query(`
          UPDATE payments 
          SET "paymentMethodId" = $1 
          WHERE "paymentMethod" = $2
        `, [mapping.id, mapping.enum])
      }
      
      // Make paymentMethodId NOT NULL after data migration
      await pool.query(`
        ALTER TABLE payments 
        ALTER COLUMN "paymentMethodId" SET NOT NULL
      `)
      
      // Add foreign key constraint
      await pool.query(`
        ALTER TABLE payments 
        ADD CONSTRAINT "payments_paymentMethodId_fkey" 
        FOREIGN KEY ("paymentMethodId") REFERENCES payment_methods(id) ON DELETE RESTRICT
      `)
      
      // Drop the old paymentMethod column
      await pool.query(`
        ALTER TABLE payments 
        DROP COLUMN "paymentMethod"
      `)
      
      console.log('✅ Successfully converted payments table to FK-based system')
    } else if (hasPaymentMethodId) {
      console.log('✅ Payments table already uses FK-based system')
    } else {
      console.log('❌ Unexpected payments table structure')
    }
    
    await pool.query('COMMIT')
    console.log('✅ Store 34 payment system fixed!')
    
  } catch (error) {
    await pool.query('ROLLBACK')
    console.error('❌ Error fixing Store 34:', error)
    throw error
  } finally {
    await pool.end()
    await mainPrisma.$disconnect()
  }
}

fixStore34().catch(console.error)