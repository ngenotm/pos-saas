# Migration Script: Add Project Management Tables to Existing Tenants
# This script runs the TypeScript migration to add project management tables to all existing tenant databases

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Project Management Module Migration" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This will add the following to all tenant databases:" -ForegroundColor Yellow
Write-Host "  - ProjectStatus, ProjectPriority, ProjectMemberRole enums" -ForegroundColor White
Write-Host "  - TaskStatus, TaskPriority enums" -ForegroundColor White
Write-Host "  - TimesheetStatus enum" -ForegroundColor White
Write-Host "  - projects table" -ForegroundColor White
Write-Host "  - project_members table" -ForegroundColor White
Write-Host "  - tasks table" -ForegroundColor White
Write-Host "  - timesheets table" -ForegroundColor White
Write-Host "  - project_comments table" -ForegroundColor White
Write-Host "  - task_comments table" -ForegroundColor White
Write-Host "  - task_history table" -ForegroundColor White
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$confirmation = Read-Host "Do you want to proceed? (Y/N)"
if ($confirmation -ne 'Y' -and $confirmation -ne 'y') {
    Write-Host "Migration cancelled." -ForegroundColor Red
    exit
}

Write-Host ""
Write-Host "Starting migration..." -ForegroundColor Green
Write-Host ""

npx tsx scripts/migrate-project-module.ts

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Migration process completed!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Read-Host "Press Enter to exit"
