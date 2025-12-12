# Seed Script: Add Project Management RBAC Permissions to Existing Tenants
# This script runs the TypeScript seeding to add project management RBAC to all existing tenant databases

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Project Management RBAC Seeding" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This will add the following to all tenant databases:" -ForegroundColor Yellow
Write-Host "  - project_management module" -ForegroundColor White
Write-Host "  - 18 permissions (projects, tasks, timesheets)" -ForegroundColor White
Write-Host ""
Write-Host "Permissions:" -ForegroundColor Cyan
Write-Host "  Projects: create, read, update, delete, archive, manage_members" -ForegroundColor White
Write-Host "  Tasks: create, read, update, delete, assign, update_status" -ForegroundColor White
Write-Host "  Timesheets: create, read, update, delete, submit, approve, reject, read_all" -ForegroundColor White
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$confirmation = Read-Host "Do you want to proceed? (Y/N)"
if ($confirmation -ne 'Y' -and $confirmation -ne 'y') {
    Write-Host "Seeding cancelled." -ForegroundColor Red
    exit
}

Write-Host ""
Write-Host "Starting RBAC seeding..." -ForegroundColor Green
Write-Host ""

npx tsx scripts/seed-project-rbac.ts

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "RBAC seeding process completed!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Read-Host "Press Enter to exit"
