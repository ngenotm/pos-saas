# Test POS Setup API Endpoint
# PowerShell script to test the setup endpoint properly

# Test data
$body = @{
    email = "cashier@store.com"
    password = "yourpassword"
    deviceCode = "POS-001"
} | ConvertTo-Json

Write-Host "Testing POS Setup API..." -ForegroundColor Cyan
Write-Host "Endpoint: POST http://localhost:3000/api/pos/v1/auth/setup" -ForegroundColor Yellow
Write-Host "Request Body:" -ForegroundColor Yellow
Write-Host $body -ForegroundColor Gray
Write-Host ""

try {
    $response = Invoke-RestMethod `
        -Uri "http://localhost:3000/api/pos/v1/auth/setup" `
        -Method Post `
        -ContentType "application/json" `
        -Body $body

    Write-Host "✅ Success!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Response:" -ForegroundColor Yellow
    $response | ConvertTo-Json -Depth 10 | Write-Host
    
    Write-Host ""
    Write-Host "Configuration Summary:" -ForegroundColor Cyan
    Write-Host "  Tenant ID: $($response.config.tenantId)" -ForegroundColor White
    Write-Host "  API Key: $($response.config.apiKey.Substring(0, 20))..." -ForegroundColor White
    Write-Host "  Device: $($response.config.device.deviceName) ($($response.config.device.deviceCode))" -ForegroundColor White
    Write-Host "  Store: $($response.config.store.name)" -ForegroundColor White
    Write-Host "  Employee: $($response.config.employee.firstName) $($response.config.employee.lastName)" -ForegroundColor White
    
} catch {
    Write-Host "❌ Error!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Status Code: $($_.Exception.Response.StatusCode.value__)" -ForegroundColor Red
    Write-Host "Error Message:" -ForegroundColor Red
    
    if ($_.ErrorDetails.Message) {
        $errorObj = $_.ErrorDetails.Message | ConvertFrom-Json
        $errorObj | ConvertTo-Json -Depth 5 | Write-Host -ForegroundColor Red
    } else {
        Write-Host $_.Exception.Message -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "Note: Update the email, password, and deviceCode values in this script with your actual test data." -ForegroundColor Yellow
