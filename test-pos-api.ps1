# Test POS API Master Sync Endpoint
# PowerShell script to test POS API key authentication

$apiKey = "pos_d8e8c0e7124b669f5a81e0c6d18480d5d09c291f83dbe6421d25894eb0d1af8e"
$tenantId = "cmj9t03s7000d80uusxhhr92u"
$url = "http://localhost:3000/api/pos/v1/sync/master?tenantId=$tenantId"

Write-Host "Testing POS API Master Sync..." -ForegroundColor Cyan
Write-Host "URL: $url" -ForegroundColor Yellow
Write-Host "API Key: $apiKey" -ForegroundColor Yellow
Write-Host ""

try {
    $headers = @{
        "X-API-Key" = $apiKey
    }
    
    $response = Invoke-WebRequest -Uri $url -Headers $headers -Method Get
    
    Write-Host "✅ Success! Status Code: $($response.StatusCode)" -ForegroundColor Green
    Write-Host ""
    Write-Host "Response:" -ForegroundColor Cyan
    $response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
    
} catch {
    Write-Host "❌ Error!" -ForegroundColor Red
    Write-Host "Status Code: $($_.Exception.Response.StatusCode.value__)" -ForegroundColor Red
    Write-Host ""
    Write-Host "Response:" -ForegroundColor Yellow
    $_.Exception.Response | Out-String
    
    if ($_.ErrorDetails.Message) {
        $_.ErrorDetails.Message
    }
}
