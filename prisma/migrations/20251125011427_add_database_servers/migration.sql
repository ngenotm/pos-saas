-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "databaseServerId" TEXT;

-- CreateTable
CREATE TABLE "database_servers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "host" TEXT NOT NULL,
    "port" INTEGER NOT NULL DEFAULT 5432,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "maxDatabases" INTEGER DEFAULT 100,
    "currentDatabases" INTEGER NOT NULL DEFAULT 0,
    "allowedPlans" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "region" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "database_servers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "database_servers_identifier_key" ON "database_servers"("identifier");

-- CreateIndex
CREATE INDEX "database_servers_identifier_idx" ON "database_servers"("identifier");

-- CreateIndex
CREATE INDEX "database_servers_isActive_idx" ON "database_servers"("isActive");

-- CreateIndex
CREATE INDEX "tenants_databaseServerId_idx" ON "tenants"("databaseServerId");

-- AddForeignKey
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_databaseServerId_fkey" FOREIGN KEY ("databaseServerId") REFERENCES "database_servers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
