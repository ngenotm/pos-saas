import './load-env'
import mainPrisma from '../lib/prisma-main'
import { Pool } from 'pg'

interface MigrationResult {
  tenantId: string
  tenantName: string
  status: 'success' | 'error' | 'skipped'
  message: string
  enumsAdded: string[]
}

async function addEnumValues() {
  const results: MigrationResult[] = []
  
  try {
    console.log('🔍 Fetching all tenants...')
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    console.log(`📊 Found ${tenants.length} tenants\n`)

    for (const tenant of tenants) {
      console.log(`\n${'='.repeat(60)}`)
      console.log(`Processing: ${tenant.name} (${tenant.slug})`)
      console.log('='.repeat(60))

      try {
        // Connect to tenant database
        const pool = new Pool({ connectionString: tenant.databaseUrl })

        const enumsAdded: string[] = []

        try {
          // Check if AppointmentStatus enum exists
          const checkAppointmentStatus = await pool.query(`
            SELECT EXISTS (
              SELECT 1 FROM pg_type WHERE typname = 'AppointmentStatus'
            )
          `)

          if (checkAppointmentStatus.rows[0].exists) {
            console.log('✓ AppointmentStatus enum exists')

            // Get current enum values
            const currentValues = await pool.query(`
              SELECT e.enumlabel 
              FROM pg_enum e
              JOIN pg_type t ON e.enumtypid = t.oid
              WHERE t.typname = 'AppointmentStatus'
              ORDER BY e.enumsortorder
            `)

            const existingValues = currentValues.rows.map(r => r.enumlabel)
            console.log(`  Current values: ${existingValues.join(', ')}`)

            // Add new values if they don't exist
            const newValues = ['BOOKING', 'REMINDED', 'CHECKOUT']
            
            for (const value of newValues) {
              if (!existingValues.includes(value)) {
                await pool.query(`
                  ALTER TYPE "AppointmentStatus" ADD VALUE '${value}'
                `)
                console.log(`  ✓ Added value: ${value}`)
                enumsAdded.push(`AppointmentStatus.${value}`)
              } else {
                console.log(`  ⊘ Value already exists: ${value}`)
              }
            }
          } else {
            console.log('⚠ AppointmentStatus enum does not exist - skipping')
          }

          // Check if AppointmentPaymentStatus enum exists
          const checkPaymentStatus = await pool.query(`
            SELECT EXISTS (
              SELECT 1 FROM pg_type WHERE typname = 'AppointmentPaymentStatus'
            )
          `)

          if (checkPaymentStatus.rows[0].exists) {
            console.log('✓ AppointmentPaymentStatus enum exists')

            // Get current enum values
            const currentPaymentValues = await pool.query(`
              SELECT e.enumlabel 
              FROM pg_enum e
              JOIN pg_type t ON e.enumtypid = t.oid
              WHERE t.typname = 'AppointmentPaymentStatus'
              ORDER BY e.enumsortorder
            `)

            const existingPaymentValues = currentPaymentValues.rows.map(r => r.enumlabel)
            console.log(`  Current values: ${existingPaymentValues.join(', ')}`)

            // Add new value if it doesn't exist
            if (!existingPaymentValues.includes('PARTIALLY_REFUNDED')) {
              await pool.query(`
                ALTER TYPE "AppointmentPaymentStatus" ADD VALUE 'PARTIALLY_REFUNDED'
              `)
              console.log(`  ✓ Added value: PARTIALLY_REFUNDED`)
              enumsAdded.push('AppointmentPaymentStatus.PARTIALLY_REFUNDED')
            } else {
              console.log(`  ⊘ Value already exists: PARTIALLY_REFUNDED`)
            }
          } else {
            console.log('⚠ AppointmentPaymentStatus enum does not exist - skipping')
          }

          await pool.end()

          if (enumsAdded.length > 0) {
            results.push({
              tenantId: tenant.id,
              tenantName: tenant.name,
              status: 'success',
              message: `Added ${enumsAdded.length} enum value(s)`,
              enumsAdded,
            })
            console.log(`✅ Successfully added ${enumsAdded.length} enum value(s)`)
          } else {
            results.push({
              tenantId: tenant.id,
              tenantName: tenant.name,
              status: 'skipped',
              message: 'All enum values already exist',
              enumsAdded: [],
            })
            console.log('⊘ All enum values already exist - no changes needed')
          }
        } catch (dbError) {
          await pool.end()
          throw dbError
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        console.error(`❌ Error: ${errorMessage}`)
        results.push({
          tenantId: tenant.id,
          tenantName: tenant.name,
          status: 'error',
          message: errorMessage,
          enumsAdded: [],
        })
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(60))
    console.log('MIGRATION SUMMARY')
    console.log('='.repeat(60))

    const successCount = results.filter(r => r.status === 'success').length
    const skippedCount = results.filter(r => r.status === 'skipped').length
    const errorCount = results.filter(r => r.status === 'error').length

    console.log(`\n📊 Total tenants: ${tenants.length}`)
    console.log(`✅ Success: ${successCount}`)
    console.log(`⊘ Skipped (already up-to-date): ${skippedCount}`)
    console.log(`❌ Errors: ${errorCount}`)

    if (successCount > 0) {
      console.log('\n✅ Successfully updated tenants:')
      results
        .filter(r => r.status === 'success')
        .forEach(r => {
          console.log(`  - ${r.tenantName}: ${r.enumsAdded.join(', ')}`)
        })
    }

    if (skippedCount > 0) {
      console.log('\n⊘ Skipped tenants (already up-to-date):')
      results
        .filter(r => r.status === 'skipped')
        .forEach(r => {
          console.log(`  - ${r.tenantName}`)
        })
    }

    if (errorCount > 0) {
      console.log('\n❌ Failed tenants:')
      results
        .filter(r => r.status === 'error')
        .forEach(r => {
          console.log(`  - ${r.tenantName}: ${r.message}`)
        })
    }

    console.log('\n' + '='.repeat(60))
    console.log('✅ Migration completed!')
    console.log('='.repeat(60))

    if (errorCount > 0) {
      process.exit(1)
    }
  } catch (error) {
    console.error('\n❌ Fatal error during migration:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

// Run migration
addEnumValues()
