# Test Order Sync Endpoint
# This script tests the /api/pos/v1/sync/orders endpoint with correct field names

# ==============================
# CONFIGURATION - UPDATE THESE!
# ==============================
$tenantId = "cmj9t03s7000d80uusxhhr92u"  # Your tenant ID
$apiKey = "pos_YOUR_API_KEY_HERE"         # Your POS device API key
$deviceId = "YOUR_DEVICE_ID"              # Your device ID (for reference)
$employeeId = "YOUR_EMPLOYEE_ID"          # Your cashier employee ID
$productId = "YOUR_PRODUCT_ID"            # A valid product ID from your database
$baseUrl = "http://localhost:3000"        # Your server URL

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "    POS Order Sync Test Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Generate unique order number
$orderNumber = "TEST-$(Get-Date -Format 'yyyyMMddHHmmss')"
Write-Host "📋 Order Number: $orderNumber" -ForegroundColor Yellow
Write-Host ""

# Create test order with CORRECT field names
$body = @{
    orders = @(
        @{
            # Order Header
            orderNumber = $orderNumber
            orderType = "WALK_IN"
            orderStatus = "COMPLETED"  # Will map to 'status' field
            employeeId = $employeeId
            customerId = $null
            tableNumber = $null
            
            # Amounts
            totalAmount = 25.50        # Maps to 'total' field
            subtotal = 23.50
            taxAmount = 1.88           # Maps to 'tax' field
            discountAmount = 0.12      # Maps to 'discount' field
            tipAmount = 0.00           # Maps to 'tip' field
            
            # Payment
            paymentStatus = "COMPLETED"  # Valid values: PENDING, COMPLETED, FAILED, REFUNDED
            paymentMethod = "CASH"
            
            # Notes
            notes = "Test order from PowerShell script - $(Get-Date)"
            
            # Order Items - FIXED FIELD NAMES
            items = @(
                @{
                    productId = $productId
                    variantCombinationId = $null  # CORRECT: variantCombinationId (not variantId)
                    quantity = 2
                    unitPrice = 10.00              # CORRECT: Maps to 'price' field
                    totalPrice = 20.00             # CORRECT: Maps to 'subtotal' field
                    tax = 1.60
                    discount = 0.10
                    unitType = "piece"
                    modifiers = @(
                        @{
                            name = "Extra Sauce"
                            price = 0.50
                        }
                    )
                    specialInstructions = "No onions"
                    notes = "Test item"
                },
                @{
                    productId = $productId
                    variantCombinationId = $null
                    quantity = 1
                    unitPrice = 3.50
                    totalPrice = 3.50
                    tax = 0.28
                    discount = 0.02
                    unitType = "piece"
                    modifiers = $null
                    specialInstructions = $null
                    notes = "Another test item"
                }
            )
        }
    )
}

# Convert to JSON
$jsonBody = $body | ConvertTo-Json -Depth 10
Write-Host "📤 Request Body:" -ForegroundColor Cyan
Write-Host $jsonBody -ForegroundColor Gray
Write-Host ""

# Send request
Write-Host "🚀 Sending order sync request..." -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod `
        -Uri "$baseUrl/api/pos/v1/sync/orders?tenantId=$tenantId" `
        -Method Post `
        -Headers @{
            "X-API-Key" = $apiKey
            "Content-Type" = "application/json"
        } `
        -Body $jsonBody
    
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "    RESPONSE" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    
    # Display response
    $response | ConvertTo-Json -Depth 10 | Write-Host -ForegroundColor White
    
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "    RESULTS" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    
    if ($response.success) {
        Write-Host "✅ Request Successful!" -ForegroundColor Green
        Write-Host ""
        Write-Host "📊 Summary:" -ForegroundColor Cyan
        Write-Host "  • Success: $($response.results.success)" -ForegroundColor Green
        Write-Host "  • Failed: $($response.results.failed)" -ForegroundColor $(if ($response.results.failed -gt 0) { "Red" } else { "Green" })
        Write-Host "  • Message: $($response.message)" -ForegroundColor White
        Write-Host "  • Timestamp: $($response.timestamp)" -ForegroundColor Gray
        
        if ($response.results.failed -gt 0) {
            Write-Host ""
            Write-Host "❌ Errors:" -ForegroundColor Red
            $response.results.errors | ForEach-Object {
                Write-Host "  • Order: $($_.orderNumber)" -ForegroundColor Yellow
                Write-Host "    Error: $($_.error)" -ForegroundColor Red
            }
        }
        
        if ($response.results.success -gt 0) {
            Write-Host ""
            Write-Host "========================================" -ForegroundColor Cyan
            Write-Host "    VERIFICATION STEPS" -ForegroundColor Cyan
            Write-Host "========================================" -ForegroundColor Cyan
            Write-Host ""
            Write-Host "Now verify the order was saved in the database:" -ForegroundColor Yellow
            Write-Host ""
            Write-Host "1. Check Orders Table:" -ForegroundColor Cyan
            Write-Host @"
   SELECT 
     id,
     "orderNumber",
     "orderType",
     status,
     "employeeId",
     total,
     subtotal,
     tax,
     discount,
     tip,
     "paymentStatus",
     "posDeviceId",
     "createdAt"
   FROM orders
   WHERE "orderNumber" = '$orderNumber';
"@ -ForegroundColor Gray
            
            Write-Host ""
            Write-Host "2. Check Order Items:" -ForegroundColor Cyan
            Write-Host @"
   SELECT 
     oi.id,
     oi."orderId",
     oi."productId",
     oi."variantCombinationId",
     oi.quantity,
     oi.price,
     oi.subtotal,
     oi.tax,
     oi.discount,
     oi."unitType",
     oi.modifiers,
     oi."specialInstructions",
     p.name as product_name
   FROM order_items oi
   JOIN orders o ON oi."orderId" = o.id
   JOIN products p ON oi."productId" = p.id
   WHERE o."orderNumber" = '$orderNumber';
"@ -ForegroundColor Gray
            
            Write-Host ""
            Write-Host "3. Check Recent Orders:" -ForegroundColor Cyan
            Write-Host @"
   SELECT 
     "orderNumber",
     status,
     total,
     "createdAt"
   FROM orders
   ORDER BY "createdAt" DESC
   LIMIT 10;
"@ -ForegroundColor Gray
        }
    } else {
        Write-Host "❌ Request Failed!" -ForegroundColor Red
        Write-Host "Response:" -ForegroundColor Yellow
        $response | ConvertTo-Json -Depth 10 | Write-Host -ForegroundColor Red
    }
    
} catch {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "    ERROR" -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
    Write-Host ""
    Write-Host "❌ Request Failed!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Error Message:" -ForegroundColor Yellow
    Write-Host $_.Exception.Message -ForegroundColor Red
    Write-Host ""
    
    if ($_.Exception.Response) {
        Write-Host "Status Code: $($_.Exception.Response.StatusCode.value__)" -ForegroundColor Yellow
        Write-Host "Status Description: $($_.Exception.Response.StatusDescription)" -ForegroundColor Yellow
        
        try {
            $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
            $reader.BaseStream.Position = 0
            $reader.DiscardBufferedData()
            $responseBody = $reader.ReadToEnd()
            Write-Host ""
            Write-Host "Response Body:" -ForegroundColor Yellow
            Write-Host $responseBody -ForegroundColor Red
        } catch {
            Write-Host "Could not read response body" -ForegroundColor Gray
        }
    }
    
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Yellow
    Write-Host "    TROUBLESHOOTING" -ForegroundColor Yellow
    Write-Host "========================================" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Common Issues:" -ForegroundColor Cyan
    Write-Host "1. Invalid API Key" -ForegroundColor Yellow
    Write-Host "   • Check X-API-Key header matches your device's API key" -ForegroundColor Gray
    Write-Host ""
    Write-Host "2. Invalid Tenant ID" -ForegroundColor Yellow
    Write-Host "   • Verify tenantId in the URL" -ForegroundColor Gray
    Write-Host ""
    Write-Host "3. Invalid Product ID" -ForegroundColor Yellow
    Write-Host "   • Make sure productId exists in your products table" -ForegroundColor Gray
    Write-Host ""
    Write-Host "4. Server Not Running" -ForegroundColor Yellow
    Write-Host "   • Check if server is running on $baseUrl" -ForegroundColor Gray
    Write-Host ""
    Write-Host "5. CORS Issues" -ForegroundColor Yellow
    Write-Host "   • CORS headers should be enabled on the endpoint" -ForegroundColor Gray
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "    Test Complete" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
