#!/usr/bin/env pwsh
Write-Host "Running Order Columns Migration..." -ForegroundColor Cyan
npx tsx scripts/migrate-order-columns.ts
Read-Host "Press Enter to continue..."
