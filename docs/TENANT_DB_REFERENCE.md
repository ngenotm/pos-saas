# 🔧 Quick Reference - Tenant Database Management

## Check Tables in All Tenant Databases
```bash
npx tsx scripts/check-tenant-tables.ts
```

Output shows:
- ✅ Number of tables in each tenant database
- ✅ Row count for each table
- ✅ Which tenant owns which database

## Migrate Existing Tenant Databases (Add Tables)
```bash
npx tsx scripts/migrate-tenant-databases.ts
```

Use this if:
- Tenant database exists but has no tables
- You created tenants before the fix
- Tables are missing or incomplete

## Manual Database Check

### List all tenant databases:
```bash
psql -U saas -l | grep tenant_
```

### Connect to specific tenant database:
```bash
psql -U saas -d tenant_weha-store_1732434000000
```

### List tables in connected database:
```sql
\dt
```

### Check table structure:
```sql
\d+ products
```

### Count rows:
```sql
SELECT COUNT(*) FROM products;
```

## Expected Tables (7 total)

| Table | Purpose |
|-------|---------|
| **stores** | Store locations/branches |
| **categories** | Product categories hierarchy |
| **products** | Product catalog with SKU, pricing |
| **customers** | Customer information & history |
| **orders** | Sales transactions |
| **order_items** | Individual items in each order |
| **inventory** | Stock levels per store/product |

## Common Commands

### See all tenants:
```bash
npx prisma studio
# Navigate to "tenants" table
```

### Get tenant database URL:
```sql
SELECT name, slug, "databaseUrl" FROM tenants;
```

### Verify tenant database connection:
```bash
psql -U saas -d tenant_slug_timestamp -c "SELECT 1"
```

## Troubleshooting

### "Database does not exist"
The database wasn't created during signup. Check:
1. PostgreSQL is running
2. User has CREATEDB permission: `ALTER USER saas CREATEDB;`
3. MASTER_DATABASE_URL is correct in `.env`

### "No tables found"
Run the migration script:
```bash
npx tsx scripts/migrate-tenant-databases.ts
```

### "Permission denied"
PostgreSQL user needs proper permissions:
```sql
GRANT ALL PRIVILEGES ON DATABASE tenant_slug_timestamp TO saas;
```

## Files to Know

| File | Purpose |
|------|---------|
| `lib/tenant-database-manager.ts` | Creates & manages tenant DBs |
| `scripts/migrate-tenant-databases.ts` | Adds tables to existing DBs |
| `scripts/check-tenant-tables.ts` | Verifies table structure |
| `scripts/create-admin.ts` | Creates admin user |
| `prisma/schema.prisma` | Main DB schema |
| `prisma/schema-tenant.prisma` | Tenant DB schema (reference) |

## Quick Test After Fix

1. **Check existing tenants:**
   ```bash
   npx tsx scripts/check-tenant-tables.ts
   ```
   Should show 7 tables ✅

2. **Create new tenant:**
   - Go to `/signup`
   - Create account
   - Check tables:
   ```bash
   npx tsx scripts/check-tenant-tables.ts
   ```
   Should show 7 tables for new tenant ✅

3. **Verify in PostgreSQL:**
   ```bash
   psql -U saas -d tenant_new-slug_timestamp -c "\dt"
   ```
   Should list 7 tables ✅

## Everything Working? ✅

If you see 7 tables in tenant databases:
- ✅ Schema migration working
- ✅ Ready to add products
- ✅ Ready to process orders
- ✅ Ready to manage inventory
- ✅ Multi-tenant POS system operational

## Need Help?

Check these docs:
- `TENANT_TABLES_FIXED.md` - Detailed fix explanation
- `TENANT_SIGNUP_GUIDE.md` - Signup system docs
- `QUICK_START_SIGNUP.md` - Testing guide

---

**Status: ✅ All tenant databases now have complete table structure!**
