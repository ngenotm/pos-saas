@echo off
REM RBAC Update Script: Add Sales Order Permissions to Existing Tenants
REM This script adds the sales-orders module and assigns permissions to all roles

echo ========================================
echo Sales Order RBAC Update
echo ========================================
echo.
echo This will add sales order permissions to all tenant databases:
echo.
echo Module: sales-orders
echo.
echo Permissions by Role:
echo - Store Manager:      Full Access (CRUD + Admin)
echo - Manager:            Full Operational Access (CRUD)
echo - Sales Manager:      Full Operational Access (CRUD)
echo - Inventory Manager:  Read + Write (delivery tracking)
echo - Accountant:         Read + Write (invoice generation)
echo - Cashier:            Read-Only
echo.
echo ========================================
echo.

pause

echo.
echo Starting RBAC update...
echo.

npx tsx scripts/seed-sales-order-rbac.ts

echo.
echo ========================================
echo RBAC update completed!
echo ========================================
echo.

pause
