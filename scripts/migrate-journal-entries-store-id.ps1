Write-Host ""
Write-Host "========================================"
Write-Host "Journal Entries Store ID Migration"
Write-Host "========================================"
Write-Host ""
Write-Host "This will update all tenant databases:"
Write-Host "  - Add store_id column to journal_entries"
Write-Host "  - Add store_id column to journal_entry_lines"
Write-Host "  - Set default store for existing entries"
Write-Host "  - Add foreign key constraints and indexes"
Write-Host ""
Write-Host "========================================"
Write-Host ""

$confirmation = Read-Host "Do you want to proceed? (Y/N)"

if ($confirmation -eq 'Y' -or $confirmation -eq 'y') {
    Write-Host ""
    Write-Host "Starting migration..."
    Write-Host ""
    
    npx tsx scripts/migrate-journal-entries-store-id.ts
    
    Write-Host ""
    Write-Host "========================================"
    Write-Host "Migration process completed!"
    Write-Host "========================================"
    Write-Host ""
} else {
    Write-Host ""
    Write-Host "Migration cancelled."
    Write-Host ""
}

Write-Host "Press Enter to exit..."
Read-Host
