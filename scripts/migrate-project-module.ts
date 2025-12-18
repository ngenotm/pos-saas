/**
 * Migration Script: Add Project Management Tables to Existing Tenant Databases
 * 
 * This script adds the new project management tables to all existing tenant databases.
 * It's safe to run multiple times (uses CREATE TABLE IF NOT EXISTS and conditional ALTER statements).
 * 
 * Usage:
 *   npx tsx scripts/migrate-project-module.ts
 * 
 * What it does:
 * 1. Connects to main database
 * 2. Gets all tenants with their database URLs
 * 3. For each tenant:
 *    - Creates ProjectStatus, ProjectPriority, ProjectMemberRole enums
 *    - Creates TaskStatus, TaskPriority enums
 *    - Creates TimesheetStatus enum
 *    - Creates projects table
 *    - Creates project_members table
 *    - Creates tasks table
 *    - Creates timesheets table
 *    - Creates project_comments table
 *    - Creates task_comments table
 *    - Creates task_history table
 *    - Creates foreign key constraints and indexes
 * 4. Reports success/failure for each tenant
 * 
 * Related:
 * - Schema: prisma/schema-tenant.prisma (Project, Task, Timesheet models)
 * - Documentation: PROJECT_MODULE_README.md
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

async function migrateTenantDatabase(tenant: Tenant): Promise<void> {
  console.log(`\n📦 Migrating tenant: ${tenant.name} (${tenant.slug})`)
  
  const pool = new Pool({ connectionString: tenant.databaseUrl })
  
  try {
    // ====================================
    // CREATE ENUM TYPES
    // ====================================
    
    console.log('  🔄 Creating project enums...')
    
    // ProjectStatus enum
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

    // ProjectPriority enum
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

    // ProjectMemberRole enum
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

    // TaskStatus enum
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

    // TaskPriority enum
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

    // TimesheetStatus enum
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

    console.log('  ✅ Project enums created')

    // ====================================
    // CREATE PROJECTS TABLE
    // ====================================
    
    console.log('  🔄 Creating projects table...')
    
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

    // Create indexes for projects
    await pool.query(`CREATE INDEX IF NOT EXISTS "projects_clientId_idx" ON projects("clientId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "projects_managerId_idx" ON projects("managerId")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "projects_status_idx" ON projects(status)`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "projects_priority_idx" ON projects(priority)`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "projects_startDate_idx" ON projects("startDate")`)
    await pool.query(`CREATE INDEX IF NOT EXISTS "projects_endDate_idx" ON projects("endDate")`)

    console.log('  ✅ projects table created')

    // ====================================
    // CREATE PROJECT_MEMBERS TABLE
    // ====================================
    
    console.log('  🔄 Creating project_members table...')
    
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

    // Add unique constraint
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

    console.log('  ✅ project_members table created')

    // ====================================
    // CREATE TASKS TABLE
    // ====================================
    
    console.log('  🔄 Creating tasks table...')
    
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

    console.log('  ✅ tasks table created')

    // ====================================
    // CREATE TIMESHEETS TABLE
    // ====================================
    
    console.log('  🔄 Creating timesheets table...')
    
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

    console.log('  ✅ timesheets table created')

    // ====================================
    // CREATE PROJECT_COMMENTS TABLE
    // ====================================
    
    console.log('  🔄 Creating project_comments table...')
    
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

    console.log('  ✅ project_comments table created')

    // ====================================
    // CREATE TASK_COMMENTS TABLE
    // ====================================
    
    console.log('  🔄 Creating task_comments table...')
    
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

    console.log('  ✅ task_comments table created')

    // ====================================
    // CREATE TASK_HISTORY TABLE
    // ====================================
    
    console.log('  🔄 Creating task_history table...')
    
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

    console.log('  ✅ task_history table created')

    console.log(`\n✅ Successfully migrated tenant: ${tenant.name}`)
    
  } catch (error) {
    console.error(`\n❌ Error migrating tenant ${tenant.name}:`, error)
    throw error
  } finally {
    await pool.end()
  }
}

async function main() {
  console.log('========================================')
  console.log('Project Management Module Migration')
  console.log('========================================\n')

  try {
    // Fetch all tenants from main database
    console.log('📋 Fetching all tenants...\n')
    
    const tenants = await mainPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        databaseUrl: true,
      },
    })

    console.log(`Found ${tenants.length} tenant(s)\n`)

    if (tenants.length === 0) {
      console.log('⚠️  No tenants found. Nothing to migrate.')
      return
    }

    // Migrate each tenant
    let successCount = 0
    let errorCount = 0

    for (const tenant of tenants) {
      try {
        await migrateTenantDatabase(tenant)
        successCount++
      } catch (error) {
        errorCount++
        console.error(`Failed to migrate tenant ${tenant.name}`)
      }
    }

    // Summary
    console.log('\n========================================')
    console.log('Migration Summary')
    console.log('========================================')
    console.log(`✅ Successful: ${successCount}`)
    console.log(`❌ Failed: ${errorCount}`)
    console.log('========================================\n')

    if (errorCount > 0) {
      console.log('⚠️  Some tenants failed to migrate. Please check the errors above.')
      process.exit(1)
    } else {
      console.log('🎉 All tenants migrated successfully!')
    }

  } catch (error) {
    console.error('❌ Migration failed:', error)
    process.exit(1)
  } finally {
    await mainPrisma.$disconnect()
  }
}

main()
