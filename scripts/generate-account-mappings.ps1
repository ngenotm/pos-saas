# Generate Account Mappings Script
# Usage:
#   .\generate-account-mappings.ps1 <tenantId>
#   .\generate-account-mappings.ps1 all

param(
    [Parameter(Mandatory=$true, Position=0)]
    [string]$TenantId,
    
    [Parameter(Mandatory=$false)]
    [switch]$Force
)

Write-Host ""
Write-Host "========================================"
Write-Host "Account Mapping Generator"
Write-Host "========================================"
Write-Host ""

if ([string]::IsNullOrWhiteSpace($TenantId)) {
    Write-Host "Error: Tenant ID required" -ForegroundColor Red
    Write-Host ""
    Write-Host "Usage:"
    Write-Host "  .\generate-account-mappings.ps1 <tenantId>"
    Write-Host "  .\generate-account-mappings.ps1 all"
    Write-Host ""
    Write-Host "Options:"
    Write-Host "  -Force    Overwrite existing mappings"
    Write-Host ""
    Write-Host "Examples:"
    Write-Host "  .\generate-account-mappings.ps1 tenant_123"
    Write-Host "  .\generate-account-mappings.ps1 all"
    Write-Host "  .\generate-account-mappings.ps1 tenant_123 -Force"
    Write-Host ""
    exit 1
}

Write-Host "Running account mapping generator for: $TenantId"
Write-Host ""

$arguments = @("scripts/generate-account-mappings.ts", $TenantId)

if ($Force) {
    $arguments += "--force"
}

& npx tsx $arguments

Write-Host ""
Write-Host "========================================"
Write-Host "Script completed"
Write-Host "========================================"
