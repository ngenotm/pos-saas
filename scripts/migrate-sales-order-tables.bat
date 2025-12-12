@echo off
REM Migration Script: Add Sales Order Tables to Existing Tenants
REM This script runs the TypeScript migration to add sales order tables to all existing tenant databases

echo ========================================
echo Sales Order Tables Migration
echo ========================================
echo.
echo This will add the following to all tenant databases:
echo - SalesOrderStatus enum
echo - sales_orders table
echo - sales_order_items table  
echo - sales_order_item_taxes table
echo - salesOrderItemId column to inventory_transactions
echo.
echo ========================================
echo.

pause

echo.
echo Starting migration...
echo.

npx tsx scripts/migrate-sales-order-tables.ts

echo.
echo ========================================
echo Migration process completed!
echo ========================================
echo.

pause
