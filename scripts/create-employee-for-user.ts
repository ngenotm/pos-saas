import './load-env';
import { mainPrisma } from '../lib/prisma-main';
import { PrismaClient as TenantPrismaClient } from '@prisma/client-tenant';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

async function createEmployeeForUser() {
  try {
    console.log('Starting employee creation for users...\n');

    // Get all tenants
    const tenants = await mainPrisma.tenant.findMany({
      select: { id: true, name: true, databaseUrl: true },
    });

    console.log(`Found ${tenants.length} tenants\n`);

    for (const tenant of tenants) {
      console.log(`Processing tenant: ${tenant.name} (${tenant.id})`);

      // Create tenant database connection
      const pool = new Pool({ connectionString: tenant.databaseUrl });
      const adapter = new PrismaPg(pool);
      const tenantPrisma = new TenantPrismaClient({ adapter });

      // Get all users for this tenant (through TenantMember)
      const tenantMembers = await mainPrisma.tenantMember.findMany({
        where: { tenantId: tenant.id },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      console.log(`  Found ${tenantMembers.length} users for this tenant`);

      for (const member of tenantMembers) {
        const user = member.user;
        // Check if employee already exists for this user
        const existingEmployee = await tenantPrisma.employee.findUnique({
          where: { userId: user.id },
        });

        if (existingEmployee) {
          console.log(`  ✓ Employee already exists for user: ${user.email}`);
          continue;
        }

        // Create employee record
        const nameParts = user.name?.split(' ') || ['User', ''];
        const firstName = nameParts[0] || 'User';
        const lastName = nameParts.slice(1).join(' ') || 'Account';

        const employee = await tenantPrisma.employee.create({
          data: {
            userId: user.id,
            firstName,
            lastName,
            email: user.email,
            role: 'Manager', // Default role
            isActive: true,
            hiredAt: new Date(),
          },
        });

        console.log(`  ✓ Created employee for user: ${user.email} (${firstName} ${lastName})`);
      }

      // Cleanup
      await tenantPrisma.$disconnect();
      await pool.end();

      console.log('');
    }

    console.log('✓ Employee creation completed successfully!');
  } catch (error) {
    console.error('Error creating employees:', error);
    throw error;
  } finally {
    await mainPrisma.$disconnect();
  }
}

createEmployeeForUser()
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
