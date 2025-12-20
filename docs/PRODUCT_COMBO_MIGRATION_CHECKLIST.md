# Product Combo System - Migration Checklist

## 📋 Pre-Migration Steps

### 1. Backup All Databases
- [ ] Backup main database
- [ ] Backup all 34 tenant databases
- [ ] Verify backup integrity
- [ ] Document backup locations

**Command Examples:**
```bash
# PostgreSQL backup
pg_dump -h host -U user -d database > backup_$(date +%Y%m%d_%H%M%S).sql

# Or use your backup tool
```

### 2. Test on Staging
- [ ] Create staging tenant if not exists
- [ ] Run migration on staging tenant
- [ ] Verify all tables created
- [ ] Verify all indexes created
- [ ] Check for any errors
- [ ] Test Prisma client queries

**Test Commands:**
```bash
# Run migration on staging
npx tsx scripts/migrate-product-combo-system.ts

# Verify tables exist
psql -d tenant_database -c "\dt combo*"
psql -d tenant_database -c "\dt product_combo*"
```

### 3. Code Review
- [x] Schema changes reviewed
- [x] Migration script reviewed
- [x] No TypeScript errors
- [x] Prisma client generates successfully
- [x] Documentation complete

### 4. Communication
- [ ] Notify team about upcoming migration
- [ ] Schedule maintenance window (if needed)
- [ ] Prepare rollback plan
- [ ] Assign on-call person

## 🚀 Migration Execution

### Step 1: Stop Application (Optional)
If you want zero-risk migration:
```bash
# Stop all services
pm2 stop all
# Or your deployment method
```

### Step 2: Run Migration
```bash
cd d:\NextjsProjects\w-saas
npx tsx scripts/migrate-product-combo-system.ts
```

### Step 3: Monitor Output
Watch for:
- ✅ "Found X active tenant(s)"
- ✅ "Migrating tenant: [name]"
- ✅ "Successfully migrated: [name]"
- ❌ Any error messages

### Step 4: Verify Results
Expected output:
```
📊 Migration Summary
==================================================
Total tenants: 34
✅ Successful: 34
❌ Failed: 0
==================================================
```

## ✅ Post-Migration Verification

### 1. Database Verification
For each tenant database:

```sql
-- Check ProductType enum exists
SELECT typname FROM pg_type WHERE typname = 'ProductType';

-- Check new columns exist
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'products' 
AND column_name IN ('productType', 'allowComboCustomization', 'comboTrackInventory');

-- Check new tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_name IN ('product_combo_items', 'combo_selections', 'combo_selection_items');

-- Check indexes exist
SELECT indexname 
FROM pg_indexes 
WHERE tablename IN ('product_combo_items', 'combo_selections', 'combo_selection_items', 'products')
AND indexname LIKE '%combo%';

-- Verify foreign keys
SELECT constraint_name, table_name 
FROM information_schema.table_constraints 
WHERE constraint_type = 'FOREIGN KEY'
AND table_name IN ('product_combo_items', 'combo_selections', 'combo_selection_items');
```

### 2. Application Verification
- [ ] Restart application services
- [ ] Check application logs for errors
- [ ] Verify Prisma client works
- [ ] Test product listing (should work as before)
- [ ] Test creating simple product
- [ ] Test all existing features still work

### 3. Quick Smoke Tests

**Test 1: Create Simple Product**
```typescript
const product = await prisma.product.create({
  data: {
    sku: 'TEST-001',
    name: 'Test Product',
    price: 9.99,
    productType: 'SIMPLE' // Should work!
  }
});
```

**Test 2: Query Products**
```typescript
const products = await prisma.product.findMany({
  where: { isActive: true }
});
// Should return all products
```

**Test 3: Create Combo (Optional at this stage)**
```typescript
const combo = await prisma.product.create({
  data: {
    sku: 'COMBO-001',
    name: 'Test Combo',
    price: 19.99,
    productType: 'COMBO',
    allowComboCustomization: true,
    comboTrackInventory: true
  }
});
```

## 🔄 Rollback Plan (If Needed)

### If Migration Fails:

#### Option 1: Restore from Backup
```bash
# For each failed tenant
psql -d tenant_database < backup_20241220_HHMMSS.sql
```

#### Option 2: Manual Rollback
```sql
-- Drop new tables
DROP TABLE IF EXISTS combo_selection_items CASCADE;
DROP TABLE IF EXISTS combo_selections CASCADE;
DROP TABLE IF EXISTS product_combo_items CASCADE;

-- Remove new columns
ALTER TABLE products DROP COLUMN IF EXISTS "productType";
ALTER TABLE products DROP COLUMN IF EXISTS "allowComboCustomization";
ALTER TABLE products DROP COLUMN IF EXISTS "comboTrackInventory";

-- Drop enum
DROP TYPE IF EXISTS "ProductType";
```

### After Rollback:
1. Review error logs
2. Fix migration script
3. Test on staging again
4. Schedule new migration

## 📊 Success Metrics

### Expected Results:
- ✅ All 34 tenants migrated successfully
- ✅ Zero failed migrations
- ✅ All tables created
- ✅ All indexes created
- ✅ All foreign keys created
- ✅ Application runs without errors
- ✅ Existing features work normally

### If Not All Green:
1. Check migration logs for specific errors
2. Verify database credentials
3. Check database permissions
4. Verify tenant database URLs are correct
5. Check for database connection limits
6. Review PostgreSQL logs

## 📝 Post-Migration Tasks

### Immediate (Within 1 hour):
- [ ] Verify all tenants migrated
- [ ] Check application logs
- [ ] Monitor error rates
- [ ] Test critical user flows
- [ ] Update migration status in docs

### Short-term (Within 24 hours):
- [ ] Monitor database performance
- [ ] Check query execution times
- [ ] Review index usage
- [ ] Collect user feedback
- [ ] Document any issues

### Long-term (Within 1 week):
- [ ] Begin Phase 2 implementation (Backend Logic)
- [ ] Create combo management APIs
- [ ] Build admin UI
- [ ] Test combo functionality
- [ ] User acceptance testing

## 🔍 Monitoring

### Metrics to Watch:
- Database query performance
- Application response times
- Error rates
- Database size
- Index usage statistics

### SQL Monitoring Queries:
```sql
-- Check table sizes
SELECT 
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE tablename IN ('product_combo_items', 'combo_selections', 'combo_selection_items')
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Check index usage (after some time)
SELECT 
  indexrelname,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes
WHERE indexrelname LIKE '%combo%'
ORDER BY idx_scan DESC;
```

## 📞 Support Contacts

### If Issues Occur:
1. Check this checklist first
2. Review migration logs
3. Check documentation
4. Contact development team

### Emergency Rollback Contact:
- **Name:** [Your Name]
- **Contact:** [Your Contact]
- **Backup Person:** [Backup Name]

## ✅ Final Checklist

Before marking migration complete:

- [ ] All tenants migrated successfully (34/34)
- [ ] Database verification passed
- [ ] Application running normally
- [ ] No critical errors in logs
- [ ] Existing features working
- [ ] Smoke tests passed
- [ ] Documentation updated
- [ ] Team notified of completion
- [ ] Monitoring in place
- [ ] Backup plan confirmed

## 📅 Timeline

### Recommended Schedule:

**Day 1:**
- Morning: Backup all databases
- Afternoon: Test on staging
- Evening: Review results

**Day 2:**
- Morning: Team notification
- Midday: Run migration
- Afternoon: Verification
- Evening: Monitor

**Day 3:**
- Monitor performance
- Document any issues
- Plan Phase 2

## 🎉 Success!

When all checkboxes are complete:

1. ✅ Update migration status in `PRODUCT_COMBO_IMPLEMENTATION_SUMMARY.md`
2. ✅ Mark schema as "Production Deployed"
3. ✅ Begin Phase 2 (Backend Logic) planning
4. ✅ Celebrate! 🎊

---

**Checklist Version:** 1.0.0  
**Created:** December 2024  
**Status:** ⏳ Ready for Execution
