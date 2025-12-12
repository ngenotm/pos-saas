# Appointment System - File Reference

Quick reference for all appointment system files and their purposes.

## 📋 Migration Scripts

### For Current Tenant (Development)
```bash
# Use this during development to update your current tenant database
.\update-current-tenant-appointment.bat
```
- **Files**: `update-current-tenant-appointment.bat`, `update-current-tenant-appointment.ps1`
- **Requirement**: Set `CURRENT_TENANT_DB` in `.env`
- **Purpose**: Update only your development database
- **When**: Local development, testing

### For All Tenants (Production)
```bash
# Use this to update all tenant databases in production
.\migrate-appointment-system.bat
```
- **Files**: `migrate-appointment-system.bat`, `migrate-appointment-system.ps1`
- **Requirement**: Access to `MAIN_DATABASE_URL`
- **Purpose**: Update all active tenant databases
- **When**: Production deployment, initial rollout

## 📚 Documentation

| File | Purpose | Audience |
|------|---------|----------|
| `docs/APPOINTMENT_IMPLEMENTATION.md` | Complete implementation guide | Developers |
| `docs/APPOINTMENT_QUICK_REFERENCE.md` | Quick reference with code examples | Developers |
| `docs/APPOINTMENT_MIGRATION_SCRIPTS.md` | Script usage guide | DevOps/Developers |

## 🗄️ Database Schema

| File | Purpose |
|------|---------|
| `prisma/schema-tenant.prisma` | Appointment models and relations |
| `lib/tenant-database-manager.ts` | Programmatic table creation |

## 🏗️ Architecture

```
Appointment System
├── 7 Models
│   ├── AppointmentService (service catalog)
│   ├── AppointmentResource (staff, rooms, equipment)
│   ├── AppointmentServiceResource (junction table)
│   ├── AppointmentResourceTimeOff (time blocking)
│   ├── Appointment (main booking)
│   ├── AppointmentHistory (audit trail)
│   └── AppointmentSettings (configuration)
│
├── 3 Enums
│   ├── ResourceType
│   ├── AppointmentStatus
│   └── AppointmentPaymentStatus
│
└── Relations
    ├── Store → appointments, services, resources, settings
    ├── Customer → appointments
    └── Employee → appointments (as manager), resources (as staff)
```

## 🚀 Quick Start

### 1. Update Your Current Database
```bash
# Add to .env
CURRENT_TENANT_DB=postgresql://user:pass@localhost:5432/your_tenant_db

# Run migration
.\update-current-tenant-appointment.bat
```

### 2. Generate Prisma Client
```bash
npx prisma generate --schema prisma/schema-tenant.prisma
```

### 3. Start Building
```typescript
// Example: Create a service
const service = await tenantPrisma.appointmentService.create({
  data: {
    storeId: "store123",
    name: "Haircut",
    duration: 30,
    price: 150000,
    currency: "IDR",
  },
});

// Example: Create appointment
const appointment = await tenantPrisma.appointment.create({
  data: {
    storeId: "store123",
    serviceId: service.id,
    resourceId: "resource123",
    customerId: "customer123",
    appointmentNumber: "APT-20241208-0001",
    startTime: new Date("2024-12-15T10:00:00"),
    endTime: new Date("2024-12-15T10:30:00"),
    customerName: "John Doe",
    customerPhone: "+62812345678",
    price: 150000,
  },
});
```

## 📖 Learn More

- **For implementation details**: Read `docs/APPOINTMENT_IMPLEMENTATION.md`
- **For code examples**: Read `docs/APPOINTMENT_QUICK_REFERENCE.md`
- **For script usage**: Read `docs/APPOINTMENT_MIGRATION_SCRIPTS.md`

## ✅ Features Included

- ✅ Service catalog with pricing
- ✅ Multi-type resource scheduling
- ✅ Customer booking management
- ✅ Status tracking (8 states)
- ✅ Payment tracking (4 states)
- ✅ Time blocking (vacations, maintenance)
- ✅ Store-level configuration
- ✅ Audit trail for all changes
- ✅ Cancellation policy with no-show fees
- ✅ Reminder system (email/SMS)

## 🎯 Next Steps

1. Run migration script for your environment
2. Build API routes for CRUD operations
3. Create frontend booking interface
4. Configure appointment settings per store
5. Implement reminder notifications

---

**Happy Coding! 🎉**
