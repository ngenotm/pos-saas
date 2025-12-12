# Appointment System Migration Scripts

This folder contains scripts to migrate the appointment system to your tenant databases.

## Scripts Available

### 1. `migrate-appointment-system.bat/.ps1`
**Purpose**: Migrate ALL active tenant databases with the appointment system.

**When to use**:
- Production deployment
- Updating all customer databases
- Initial rollout of appointment feature

**How to use**:
```bash
# Windows
.\migrate-appointment-system.bat

# PowerShell
.\migrate-appointment-system.ps1
```

**What it does**:
- Connects to main database
- Fetches all active tenants
- Migrates each tenant database
- Seeds default appointment data
- Reports success/failure for each tenant

---

### 2. `update-current-tenant-appointment.bat/.ps1`
**Purpose**: Update ONLY your current development tenant database.

**When to use**:
- Local development
- Testing appointment features
- Quick updates during development

**Requirements**:
1. Add `CURRENT_TENANT_DB` to your `.env` file:
   ```env
   CURRENT_TENANT_DB=postgresql://username:password@localhost:5432/your_tenant_db_name
   ```

**How to use**:
```bash
# Windows
.\update-current-tenant-appointment.bat

# PowerShell
.\update-current-tenant-appointment.ps1
```

**What it does**:
- Creates appointment enums (ResourceType, AppointmentStatus, AppointmentPaymentStatus)
- Creates 7 appointment tables with indexes
- Seeds default appointment settings
- Creates a sample "General Consultation" service

---

## What Gets Created

### Enums
1. **ResourceType**: STAFF, ROOM, EQUIPMENT, VEHICLE, OTHER
2. **AppointmentStatus**: SCHEDULED, CONFIRMED, CHECKED_IN, IN_PROGRESS, COMPLETED, NO_SHOW, CANCELLED, RESCHEDULED
3. **AppointmentPaymentStatus**: UNPAID, DEPOSIT_PAID, PAID, REFUNDED

### Tables
1. **appointment_services** - Services customers can book
2. **appointment_resources** - Schedulable resources (staff, rooms, equipment)
3. **appointment_service_resources** - Service-to-resource mapping (junction)
4. **appointment_resource_time_off** - Block unavailable times
5. **appointments** - Main booking records
6. **appointment_history** - Audit trail for changes
7. **appointment_settings** - Store-level configuration

### Default Data Seeded
1. **Appointment Settings**:
   - Online booking: Enabled
   - Advance booking: 30 days
   - Minimum notice: 2 hours
   - Slot interval: 30 minutes
   - Working hours: 9 AM - 5 PM
   - Working days: Monday - Friday
   - Email reminders: Enabled (24 hours before)
   - Cancellation: Allowed (24 hours before)

2. **Sample Service**:
   - Name: "General Consultation"
   - Duration: 30 minutes
   - Buffer time: 5 minutes
   - Price: IDR 100,000
   - Category: "Consultation"

---

## Troubleshooting

### Error: "CURRENT_TENANT_DB not found in .env"
**Solution**: Add the database URL to your `.env` file:
```env
CURRENT_TENANT_DB=postgresql://username:password@localhost:5432/tenant_database_name
```

### Error: "relation already exists"
**Meaning**: Tables already exist in the database.
**Solution**: This is safe to ignore - the script uses `CREATE TABLE IF NOT EXISTS`.

### Error: "type already exists"
**Meaning**: Enums already exist in the database.
**Solution**: This is safe to ignore - the script handles duplicate enums gracefully.

### Error: "Failed to connect to database"
**Solutions**:
1. Check database is running
2. Verify database URL is correct
3. Check firewall/network settings
4. Verify credentials

### Error: "foreign key violation"
**Meaning**: Referenced table (stores, employees, customers) doesn't exist.
**Solution**: 
1. Ensure base tables are created first
2. Run `npx prisma migrate deploy` for tenant schema
3. Check tenant database initialization

---

## Safe to Run Multiple Times

Both scripts are **idempotent** - safe to run multiple times:
- Uses `CREATE TYPE IF NOT EXISTS` for enums
- Uses `CREATE TABLE IF NOT EXISTS` for tables
- Uses `CREATE INDEX IF NOT EXISTS` for indexes
- Checks for existing settings before seeding
- Handles duplicate errors gracefully

---

## After Migration

### Verify Migration Success
1. Connect to your tenant database
2. Check tables exist:
   ```sql
   SELECT tablename FROM pg_tables 
   WHERE schemaname = 'public' 
   AND tablename LIKE 'appointment%';
   ```
3. Check default settings:
   ```sql
   SELECT * FROM appointment_settings;
   ```
4. Check sample service:
   ```sql
   SELECT * FROM appointment_services;
   ```

### Generate Prisma Client
After migration, regenerate the Prisma client:
```bash
npx prisma generate --schema prisma/schema-tenant.prisma
```

### Test Appointment System
1. Create a test appointment service
2. Add a test resource (staff member)
3. Link service to resource
4. Create a test appointment
5. Verify appointment appears in database

---

## Next Steps

After successful migration:

1. **Build API Routes** (see `docs/APPOINTMENT_QUICK_REFERENCE.md`):
   - `GET /api/appointments` - List appointments
   - `POST /api/appointments` - Create appointment
   - `PATCH /api/appointments/[id]` - Update appointment
   - `DELETE /api/appointments/[id]` - Cancel appointment

2. **Build Frontend Pages**:
   - Appointment calendar view
   - Booking form
   - Resource availability checker
   - Settings management

3. **Configure Settings**:
   - Customize working hours
   - Set booking rules
   - Configure reminders
   - Set cancellation policy

---

## Rollback (If Needed)

To remove appointment system from a database:

```sql
-- Drop tables (in order due to foreign keys)
DROP TABLE IF EXISTS appointment_history CASCADE;
DROP TABLE IF EXISTS appointments CASCADE;
DROP TABLE IF EXISTS appointment_resource_time_off CASCADE;
DROP TABLE IF EXISTS appointment_service_resources CASCADE;
DROP TABLE IF EXISTS appointment_resources CASCADE;
DROP TABLE IF EXISTS appointment_services CASCADE;
DROP TABLE IF EXISTS appointment_settings CASCADE;

-- Drop enums
DROP TYPE IF EXISTS "AppointmentPaymentStatus";
DROP TYPE IF EXISTS "AppointmentStatus";
DROP TYPE IF EXISTS "ResourceType";
```

⚠️ **Warning**: This will delete all appointment data. Use with caution!

---

## Support

For more information:
- **Implementation Guide**: `docs/APPOINTMENT_IMPLEMENTATION.md`
- **Quick Reference**: `docs/APPOINTMENT_QUICK_REFERENCE.md`
- **Schema**: `prisma/schema-tenant.prisma`
- **Database Manager**: `lib/tenant-database-manager.ts`
