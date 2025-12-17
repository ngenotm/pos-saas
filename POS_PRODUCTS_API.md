# POS Products API Documentation

## Overview
The Products API provides offline-first product catalog access for POS devices. It supports incremental sync, store-specific pricing, stock availability, search, filtering, and barcode lookup.

## Implementation Status
✅ **Completed** - Products API with 2 endpoints

## Endpoints

### 1. GET /api/pos/v1/products
Get products with offline sync support.

**Authentication:** Device authentication required (X-API-Key + X-Device-ID)

**Query Parameters:**
- `lastSync` (optional): ISO 8601 timestamp for incremental sync. Only products updated after this time will be returned.
- `search` or `q` (optional): Search by name, SKU, or barcode (case-insensitive)
- `categoryId` (optional): Filter by category
- `barcode` (optional): Filter by exact barcode match
- `limit` (optional): Number of results per page (default: 100, max: 500)
- `offset` (optional): Pagination offset (default: 0)
- `includeInactive` (optional): Include inactive products (default: false)

**Request Example:**
```http
GET /api/pos/v1/products?lastSync=2024-01-15T10:00:00Z&limit=50
X-API-Key: pos_live_abc123...
X-Device-ID: device-789
```

**Response:**
```json
{
  "success": true,
  "products": [
    {
      "id": "prod_123",
      "name": "T-Shirt",
      "description": "Cotton T-Shirt",
      "sku": "TSH-001",
      "barcode": "1234567890123",
      "price": 19.99,
      "cost": 8.50,
      "taxable": true,
      "isActive": true,
      "category": {
        "id": "cat_456",
        "name": "Clothing"
      },
      "variants": [
        {
          "id": "var_789",
          "name": "Large / Red",
          "sku": "TSH-001-L-R",
          "barcode": "1234567890130",
          "price": 19.99,
          "cost": 8.50,
          "isActive": true,
          "stock": {
            "quantity": 25,
            "available": 25,
            "lowStockThreshold": 5,
            "isLowStock": false,
            "isOutOfStock": false
          },
          "image": "https://cdn.example.com/tshirt-red-l.jpg",
          "options": [
            {
              "dimensionName": "Size",
              "value": "Large"
            },
            {
              "dimensionName": "Color",
              "value": "Red"
            }
          ],
          "updatedAt": "2024-01-15T11:30:00Z"
        }
      ],
      "modifiers": [],
      "stock": {
        "quantity": 100,
        "available": 100,
        "lowStockThreshold": 10,
        "isLowStock": false,
        "isOutOfStock": false,
        "trackInventory": true
      },
      "image": "https://cdn.example.com/tshirt.jpg",
      "images": [
        "https://cdn.example.com/tshirt-front.jpg",
        "https://cdn.example.com/tshirt-back.jpg"
      ],
      "brand": "ExampleBrand",
      "weight": 0.25,
      "weightUnit": "kg",
      "createdAt": "2024-01-01T08:00:00Z",
      "updatedAt": "2024-01-15T11:30:00Z"
    }
  ],
  "categories": [
    {
      "id": "cat_456",
      "name": "Clothing",
      "description": "Apparel and accessories"
    }
  ],
  "pagination": {
    "limit": 50,
    "offset": 0,
    "total": 150,
    "hasMore": true
  },
  "sync": {
    "syncToken": "sync_store-456_1736944800000",
    "lastSync": "2024-01-15T10:00:00Z",
    "serverTime": "2024-01-15T12:00:00Z",
    "isIncremental": true
  }
}
```

**Error Responses:**
- `400 INVALID_LAST_SYNC` - Invalid lastSync timestamp format
- `401 INVALID_API_KEY` - Invalid or missing API key
- `401 DEVICE_INACTIVE` - Device is not active
- `500 PRODUCTS_FETCH_FAILED` - Server error

**Features:**
- ✅ Incremental sync (only updated products)
- ✅ Store-specific pricing (ProductStorePrice)
- ✅ Variant combinations with options (Size, Color, etc.)
- ✅ Stock availability per store
- ✅ Search by name, SKU, or barcode
- ✅ Category filtering
- ✅ Pagination with hasMore flag
- ✅ Sync token tracking
- ✅ Low stock indicators
- ✅ Multiple images support
- ✅ Product metadata (brand, weight, etc.)

**Notes:**
- Categories are only returned on initial load (when `lastSync` is not provided)
- Total count is skipped for incremental sync to improve performance
- Variants include store-specific pricing when available
- Stock levels consider store inventory or product stock as fallback

---

### 2. GET /api/pos/v1/products/barcode/[code]
Quick product lookup by barcode (for scanning at POS).

**Authentication:** Device authentication required (X-API-Key + X-Device-ID)

**URL Parameters:**
- `code`: Barcode to lookup (extracted from URL path)

**Request Example:**
```http
GET /api/pos/v1/products/barcode/1234567890123
X-API-Key: pos_live_abc123...
X-Device-ID: device-789
```

**Response (Product Match):**
```json
{
  "success": true,
  "product": {
    "id": "prod_123",
    "name": "T-Shirt",
    "description": "Cotton T-Shirt",
    "sku": "TSH-001",
    "barcode": "1234567890123",
    "price": 19.99,
    "cost": 8.50,
    "taxable": true,
    "isActive": true,
    "category": {
      "id": "cat_456",
      "name": "Clothing"
    },
    "stock": {
      "quantity": 100,
      "available": 100,
      "lowStockThreshold": 10,
      "isLowStock": false,
      "isOutOfStock": false,
      "trackInventory": true
    },
    "image": "https://cdn.example.com/tshirt.jpg",
    "images": ["https://cdn.example.com/tshirt-front.jpg"],
    "brand": "ExampleBrand",
    "weight": 0.25,
    "weightUnit": "kg",
    "type": "product"
  },
  "serverTime": "2024-01-15T12:00:00Z"
}
```

**Response (Variant Match):**
```json
{
  "success": true,
  "product": {
    "id": "prod_123",
    "variantId": "var_789",
    "name": "T-Shirt - Large / Red",
    "description": "Cotton T-Shirt",
    "sku": "TSH-001-L-R",
    "barcode": "1234567890130",
    "price": 19.99,
    "cost": 8.50,
    "taxable": true,
    "isActive": true,
    "category": {
      "id": "cat_456",
      "name": "Clothing"
    },
    "stock": {
      "quantity": 25,
      "available": 25,
      "lowStockThreshold": 5,
      "isLowStock": false,
      "isOutOfStock": false
    },
    "image": "https://cdn.example.com/tshirt-red-l.jpg",
    "options": [
      {
        "dimensionName": "Size",
        "value": "Large"
      },
      {
        "dimensionName": "Color",
        "value": "Red"
      }
    ],
    "type": "variant"
  },
  "serverTime": "2024-01-15T12:00:00Z"
}
```

**Error Responses:**
- `400 INVALID_BARCODE` - Barcode is required or empty
- `404 PRODUCT_NOT_FOUND` - No product found with this barcode
- `401 INVALID_API_KEY` - Invalid or missing API key
- `401 DEVICE_INACTIVE` - Device is not active
- `500 BARCODE_LOOKUP_FAILED` - Server error

**Features:**
- ✅ Fast barcode lookup
- ✅ Searches both products and variants
- ✅ Store-specific pricing
- ✅ Stock availability
- ✅ Returns product or variant type
- ✅ Variant options details

**Notes:**
- First searches Product table by barcode
- If not found, searches ProductVariantCombination table
- Returns 404 if neither is found
- Only returns active products/variants
- Includes store-specific pricing when available

---

## Database Models

### Product
Main product entity with base information.

**Key Fields:**
- `id`, `categoryId`, `sku`, `barcode`, `name`, `description`
- `price`, `cost`, `compareAtPrice` (Decimal)
- `trackInventory`, `stock`, `lowStockThreshold`
- `image`, `images[]` (media)
- `brand`, `weight`, `weightUnit`
- `taxable`, `isActive`

**Relations:**
- `category` (Category)
- `inventory[]` (Inventory - per store)
- `storePrices[]` (ProductStorePrice - per store)
- `variantCombinations[]` (ProductVariantCombination)

### ProductStorePrice
Store-specific pricing for products.

**Key Fields:**
- `productId`, `storeId`
- `price`, `cost`, `compareAtPrice` (Decimal)
- `lowStockThreshold` (override per store)
- `isActive`

**Purpose:** Allows different pricing per store location.

### ProductVariantCombination
Actual SKU combinations (e.g., "Large / Red").

**Key Fields:**
- `id`, `productId`, `sku`, `barcode`
- `price`, `cost` (Decimal)
- `stock`, `lowStockThreshold`
- `image` (optional variant-specific image)
- `isActive`

**Relations:**
- `product` (Product)
- `options[]` (ProductVariantCombinationOption)
- `storePrices[]` (ProductVariantStorePrice)

### ProductVariantCombinationOption
Links variant combination to its options.

**Key Fields:**
- `combinationId`, `optionId`

**Relations:**
- `combination` (ProductVariantCombination)
- `option` (VariantOption)

### VariantOption
Actual option values (e.g., "Small", "Red").

**Key Fields:**
- `id`, `templateId`, `value`
- `displayOrder`, `isActive`

**Relations:**
- `template` (VariantTemplate)

### VariantTemplate
Variant dimension types (e.g., "Size", "Color").

**Key Fields:**
- `id`, `name`, `description`
- `displayOrder`, `isActive`

**Relations:**
- `options[]` (VariantOption)

### Inventory
Store-specific inventory tracking.

**Key Fields:**
- `id`, `storeId`, `productId`
- `quantity`
- `lastRestocked` (DateTime)

**Relations:**
- `store` (Store)
- `product` (Product)

---

## Offline-First Architecture

### Incremental Sync
The Products API supports efficient offline sync using timestamps:

1. **Initial Load:**
   ```http
   GET /api/pos/v1/products?limit=100
   ```
   - Returns all active products
   - Includes categories array
   - Returns syncToken for tracking

2. **Incremental Update:**
   ```http
   GET /api/pos/v1/products?lastSync=2024-01-15T10:00:00Z
   ```
   - Only returns products updated after lastSync
   - No categories (save bandwidth)
   - Faster response time

### Sync Token
- Format: `sync_${storeId}_${timestamp}`
- Should be stored in POS local database
- Used to track last successful sync
- Passed as `lastSync` in next sync request

### Store-Specific Data
All data is automatically filtered by the device's store:
- Pricing: Uses `ProductStorePrice` or falls back to base price
- Stock: Uses `Inventory` for the specific store
- Variants: Uses `ProductVariantStorePrice` for store-specific variant pricing

---

## Testing Examples

### Using cURL (PowerShell)

**Get All Products:**
```powershell
curl -X GET "http://localhost:3000/api/pos/v1/products?limit=10" `
  -H "X-API-Key: pos_live_abc123..." `
  -H "X-Device-ID: device-789"
```

**Incremental Sync:**
```powershell
$lastSync = "2024-01-15T10:00:00Z"
curl -X GET "http://localhost:3000/api/pos/v1/products?lastSync=$lastSync" `
  -H "X-API-Key: pos_live_abc123..." `
  -H "X-Device-ID: device-789"
```

**Search Products:**
```powershell
curl -X GET "http://localhost:3000/api/pos/v1/products?search=tshirt&limit=20" `
  -H "X-API-Key: pos_live_abc123..." `
  -H "X-Device-ID: device-789"
```

**Filter by Category:**
```powershell
curl -X GET "http://localhost:3000/api/pos/v1/products?categoryId=cat_456" `
  -H "X-API-Key: pos_live_abc123..." `
  -H "X-Device-ID: device-789"
```

**Barcode Lookup:**
```powershell
curl -X GET "http://localhost:3000/api/pos/v1/products/barcode/1234567890123" `
  -H "X-API-Key: pos_live_abc123..." `
  -H "X-Device-ID: device-789"
```

---

## Implementation Notes

### Performance Optimization
1. **Pagination:** Default limit is 100, max is 500 to prevent large payloads
2. **Incremental Sync:** Skip total count for faster response
3. **Store Filtering:** All queries are filtered by device's storeId
4. **Selective Loading:** Categories only loaded on initial sync

### Stock Calculation
```typescript
// Product stock (from Inventory table or fallback to product.stock)
const inventory = product.inventory?.[0]
const quantity = inventory?.quantity || product.stock || 0

// Variant stock (from ProductVariantStorePrice or variant.stock)
const variantStorePrice = variant.storePrices?.[0]
const stock = variantStorePrice?.stock ?? variant.stock
```

### Price Calculation
```typescript
// Product price (store-specific or base price)
const storePrice = product.storePrices?.[0]
const price = storePrice?.price ?? product.price

// Variant price (store-specific or base variant price)
const variantStorePrice = variant.storePrices?.[0]
const price = variantStorePrice?.price ?? variant.price
```

### Variant Name Building
```typescript
// Build variant name from options: "Large / Red"
const optionValues = variant.options
  ?.map((opt: any) => opt.option.value)
  .join(' / ') || ''
const variantName = optionValues || variant.sku
```

---

## Next Steps

The following API endpoints still need to be implemented:

1. **Orders API** (Priority: HIGH)
   - POST /api/pos/v1/orders - Create order
   - GET /api/pos/v1/orders - List orders
   - GET /api/pos/v1/orders/[id] - Get order details
   - POST /api/pos/v1/orders/[id]/void - Void order

2. **Sync API** (Priority: HIGH)
   - POST /api/pos/v1/sync/upload - Batch upload operations
   - GET /api/pos/v1/sync/download - Batch download updates

3. **Cash Drawer API** (Priority: MEDIUM)
   - POST /api/pos/v1/cash-drawer/open - Open drawer
   - POST /api/pos/v1/cash-drawer/close - Close drawer
   - POST /api/pos/v1/cash-drawer/actions - Record cash in/out
   - GET /api/pos/v1/cash-drawer/status - Get drawer status

4. **Reports API** (Priority: LOW)
   - GET /api/pos/v1/reports/eod - End of day report
   - GET /api/pos/v1/reports/sales - Sales summary

---

## Changelog

### Version 1.0 (2024-01-15)
- ✅ Initial implementation
- ✅ GET /api/pos/v1/products with offline sync
- ✅ GET /api/pos/v1/products/barcode/[code]
- ✅ Store-specific pricing support
- ✅ Variant combinations with options
- ✅ Search and filtering
- ✅ Pagination
- ✅ Low stock indicators
