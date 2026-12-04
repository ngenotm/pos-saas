// import { PrismaClient } from '@prisma/client-main';
import { PrismaClient } from "@/__mocks__/@prisma/client-main";
import bcrypt from "bcryptjs"; // use bcryptjs instead of bcrypt

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding main database...");

  // ======= Users =======
  const superAdminPassword = await bcrypt.hash("superadmin123", 10);
  const userPassword = await bcrypt.hash("user123", 10);

  const superAdmin = await prisma.user.upsert({
    where: { email: "superadmin@example.com" },
    update: {},
    create: {
      email: "superadmin@example.com",
      name: "Super Admin",
      password: superAdminPassword,
      role: "SUPER_ADMIN",
    },
  });

  const normalUser = await prisma.user.upsert({
    where: { email: "user@example.com" },
    update: {},
    create: {
      email: "user@example.com",
      name: "Normal User",
      password: userPassword,
      role: "USER",
    },
  });

  console.log("Created users:", superAdmin.email, normalUser.email);

  // ======= Database Server =======
  const dbServer = await prisma.databaseServer.upsert({
    where: { identifier: "local-main-server" },
    update: {},
    create: {
      name: "Local Main Server",
      identifier: "local-main-server",
      host: "localhost",
      port: 5432,
      username: "postgres",
      password: "0720",
      maxDatabases: 100,
      currentDatabases: 2,
      allowedPlans: ["STARTER", "PROFESSIONAL", "ENTERPRISE"],
      isActive: true,
      isDefault: true,
      region: "local",
      description: "Local test server for main and tenant DBs",
    },
  });

  console.log("Created database server:", dbServer.name);

  // ======= Tenant =======
  const tenant = await prisma.tenant.upsert({
    where: { slug: "acme-corp" },
    update: {},
    create: {
      name: "Acme Corp",
      slug: "acme-corp",
      domain: "acme.local",
      databaseServerId: dbServer.id,
      databaseName: "tenant_database",
      databaseUrl: "postgresql://postgres:0720@localhost:5432/tenant_database",
      plan: "STARTER",
      status: "ACTIVE",
      ownerId: superAdmin.id,
      maxUsers: 5,
      maxStores: 2,
      maxProducts: 50,
    },
  });

  console.log("Created tenant:", tenant.name);

  // ======= Tenant Members =======
  await prisma.tenantMember.createMany({
    data: [
      {
        tenantId: tenant.id,
        userId: superAdmin.id,
        role: "OWNER",
        status: "ACTIVE",
        joinedAt: new Date(),
      },
      {
        tenantId: tenant.id,
        userId: normalUser.id,
        role: "MEMBER",
        status: "ACTIVE",
        joinedAt: new Date(),
      },
    ],
  });

  console.log("Created tenant members");

  // ======= Subscription =======
  const subscription = await prisma.subscription.create({
    data: {
      tenantId: tenant.id,
      plan: "STARTER",
      status: "ACTIVE",
      amount: 49.99,
      currency: "USD",
      billingCycle: "MONTHLY",
      startDate: new Date(),
      endDate: new Date(new Date().setMonth(new Date().getMonth() + 1)),
    },
  });

  console.log("Created subscription for tenant:", subscription.id);

  // ======= Payment =======
  const payment = await prisma.payment.create({
    data: {
      orderId: "TEST_ORDER_001",
      tenantId: tenant.id,
      amount: 49.99,
      currency: "USD",
      status: "SUCCESS",
      paymentMethod: "CREDIT_CARD",
      paidAt: new Date(),
    },
  });

  console.log("Created payment:", payment.orderId);

  console.log("Seeding finished ✅");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
