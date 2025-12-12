# Remove obsolete resourceId column from appointments table
Write-Host "Removing obsolete resourceId column from appointments table..." -ForegroundColor Cyan
Write-Host ""

npx tsx scripts/remove-appointment-resourceid.ts

Write-Host ""
Write-Host "Press any key to continue..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
