# Product Variants API Documentation

## Overview
Complete API reference for managing product variants in the POS SaaS system.

## Base URL
All endpoints are relative to `/api/tenant/products`

## Authentication
All endpoints require:
- Valid session authentication
- `tenantId` parameter (query or body)

---

## Endpoints

### 1. Get Products with Variants

Fetch products with their variants and items included.

**Endpoint**: `GET /api/tenant/products/variants`

**Query Parameters**:
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `tenantId` | string | Yes | Tenant identifier |
| `search` | string | No | Search by product name or SKU |
| `page` | number | No | Page number (default: 1) |
| `limit` | number | No | Items per page (default: 20) |

**Response** (200 OK):
```json
{
  "products": [
    {
      "id": "prod_123",
      "name": "Basic T-Shirt",
      "sku": "TSHIRT-001",
      "price": 19.99,
      "variants": [
        {
          "id": "var_123",
          "name": "Size",
          "displayOrder": 0,
          "isRequired": true,
          "isActive": true,
          "items": [
            {
              "id": "item_123",
              "value": "Small",
              "priceAdjustment": 0,
              "sku": "TSHIRT-S",
              "stock": 100,
              "displayOrder": 0,
              "isActive": true
            },
            {
              "id": "item_124",
              "value": "Large",
              "priceAdjustment": 2.00,
              "sku": "TSHIRT-L",
              "stock": 50,
              "displayOrder": 2,
              "isActive": true
            }
          ]
        }
      ]
    }
  ],
  "page": 1,
  "limit": 20
}
```

---

### 2. Get Variants for a Product

Fetch all variants for a specific product.

**Endpoint**: `GET /api/tenant/products/:productId/variants`

**URL Parameters**:
| Parameter | Type | Description |
|-----------|------|-------------|
| `productId` | string | Product ID |

**Query Parameters**:
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `tenantId` | string | Yes | Tenant identifier |

**Response** (200 OK):
```json
{
  "variants": [
    {
      "id": "var_123",
      "name": "Size",
      "displayOrder": 0,
      "isRequired": true,
      "isActive": true,
      "items": [
        {
          "id": "item_123",
          "value": "Small",
          "priceAdjustment": 0,
          "sku": "TSHIRT-S",
          "stock": 100,
          "displayOrder": 0,
          "isActive": true
        }
      ]
    }
  ]
}
```

**Error Responses**:
- `401 Unauthorized`: Invalid or missing authentication
- `400 Bad Request`: Missing tenantId

---

### 3. Create Variant

Create a new variant with items for a product.

**Endpoint**: `POST /api/tenant/products/:productId/variants`

**URL Parameters**:
| Parameter | Type | Description |
|-----------|------|-------------|
| `productId` | string | Product ID |

**Request Body**:
```json
{
  "tenantId": "tenant_123",
  "name": "Size",
  "displayOrder": 0,
  "isRequired": true,
  "isActive": true,
  "items": [
    {
      "value": "Small",
      "priceAdjustment": 0,
      "sku": "TSHIRT-S",
      "stock": 100,
      "displayOrder": 0,
      "isActive": true
    },
    {
      "value": "Medium",
      "priceAdjustment": 0,
      "sku": "TSHIRT-M",
      "stock": 75,
      "displayOrder": 1,
      "isActive": true
    }
  ]
}
```

**Field Descriptions**:
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `tenantId` | string | Yes | Tenant identifier |
| `name` | string | Yes | Variant name (e.g., "Size", "Color") |
| `displayOrder` | number | No | Display order (default: 0) |
| `isRequired` | boolean | No | Must customer select? (default: false) |
| `isActive` | boolean | No | Is variant active? (default: true) |
| `items` | array | Yes | Array of variant items (min: 1) |
| `items[].value` | string | Yes | Option value (e.g., "Small") |
| `items[].priceAdjustment` | number | No | Price adjustment (default: 0) |
| `items[].sku` | string | No | Optional SKU for this variant |
| `items[].stock` | number | No | Optional stock tracking |
| `items[].displayOrder` | number | No | Display order (default: 0) |
| `items[].isActive` | boolean | No | Is item active? (default: true) |

**Validation Rules**:
- `name` cannot be empty after trimming
- At least one item is required
- Each item must have a `value`

**Response** (201 Created):
```json
{
  "id": "var_123",
  "productId": "prod_123",
  "name": "Size",
  "displayOrder": 0,
  "isRequired": true,
  "isActive": true,
  "items": [
    {
      "id": "item_123",
      "variantId": "var_123",
      "value": "Small",
      "priceAdjustment": 0,
      "sku": "TSHIRT-S",
      "stock": 100,
      "displayOrder": 0,
      "isActive": true
    }
  ],
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

**Error Responses**:
- `401 Unauthorized`: Invalid or missing authentication
- `400 Bad Request`: 
  - Missing tenantId
  - Missing or empty name
  - No items provided
- `404 Not Found`: Product not found
- `500 Internal Server Error`: Database error

---

### 4. Get Single Variant

Get details of a specific variant.

**Endpoint**: `GET /api/tenant/products/:productId/variants/:variantId`

**URL Parameters**:
| Parameter | Type | Description |
|-----------|------|-------------|
| `productId` | string | Product ID |
| `variantId` | string | Variant ID |

**Query Parameters**:
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `tenantId` | string | Yes | Tenant identifier |

**Response** (200 OK):
```json
{
  "id": "var_123",
  "productId": "prod_123",
  "name": "Size",
  "displayOrder": 0,
  "isRequired": true,
  "isActive": true,
  "items": [
    {
      "id": "item_123",
      "value": "Small",
      "priceAdjustment": 0,
      "sku": "TSHIRT-S",
      "stock": 100,
      "displayOrder": 0,
      "isActive": true
    }
  ]
}
```

**Error Responses**:
- `401 Unauthorized`: Invalid or missing authentication
- `400 Bad Request`: Missing tenantId
- `404 Not Found`: Variant not found

---

### 5. Update Variant

Update an existing variant and its items.

**Endpoint**: `PUT /api/tenant/products/:productId/variants/:variantId`

**URL Parameters**:
| Parameter | Type | Description |
|-----------|------|-------------|
| `productId` | string | Product ID |
| `variantId` | string | Variant ID |

**Request Body**: Same as Create Variant

**Behavior**:
1. Validates the variant exists for the product
2. **Deletes all existing items** for the variant
3. Creates new items from the request
4. Updates variant properties

> **Note**: This approach simplifies item management - you don't need to track individual item IDs when updating. Just send the complete desired state.

**Response** (200 OK): Same as Create Variant

**Error Responses**:
- `401 Unauthorized`: Invalid or missing authentication
- `400 Bad Request`: Validation errors (same as Create)
- `404 Not Found`: Variant not found
- `500 Internal Server Error`: Database error

---

### 6. Delete Variant

Delete a variant and all its items.

**Endpoint**: `DELETE /api/tenant/products/:productId/variants/:variantId`

**URL Parameters**:
| Parameter | Type | Description |
|-----------|------|-------------|
| `productId` | string | Product ID |
| `variantId` | string | Variant ID |

**Query Parameters**:
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `tenantId` | string | Yes | Tenant identifier |

**Behavior**:
- Deletes the variant
- Automatically cascades to delete all variant items (via foreign key)

**Response** (200 OK):
```json
{
  "message": "Variant deleted successfully"
}
```

**Error Responses**:
- `401 Unauthorized`: Invalid or missing authentication
- `400 Bad Request`: Missing tenantId
- `404 Not Found`: Variant not found
- `500 Internal Server Error`: Database error

---

## Usage Examples

### Example 1: Create Size Variant for T-Shirt

**Request**:
```bash
POST /api/tenant/products/prod_tshirt_001/variants
Content-Type: application/json

{
  "tenantId": "tenant_123",
  "name": "Size",
  "displayOrder": 0,
  "isRequired": true,
  "isActive": true,
  "items": [
    {
      "value": "Small",
      "priceAdjustment": 0,
      "displayOrder": 0,
      "isActive": true
    },
    {
      "value": "Medium",
      "priceAdjustment": 0,
      "displayOrder": 1,
      "isActive": true
    },
    {
      "value": "Large",
      "priceAdjustment": 2.00,
      "displayOrder": 2,
      "isActive": true
    },
    {
      "value": "X-Large",
      "priceAdjustment": 3.00,
      "displayOrder": 3,
      "isActive": true
    }
  ]
}
```

### Example 2: Create Optional Add-ons for Coffee

**Request**:
```bash
POST /api/tenant/products/prod_latte_001/variants
Content-Type: application/json

{
  "tenantId": "tenant_123",
  "name": "Extras",
  "displayOrder": 2,
  "isRequired": false,
  "isActive": true,
  "items": [
    {
      "value": "Extra Shot",
      "priceAdjustment": 1.50,
      "displayOrder": 0,
      "isActive": true
    },
    {
      "value": "Whipped Cream",
      "priceAdjustment": 0.50,
      "displayOrder": 1,
      "isActive": true
    },
    {
      "value": "Caramel Drizzle",
      "priceAdjustment": 0.50,
      "displayOrder": 2,
      "isActive": true
    }
  ]
}
```

### Example 3: Update Variant to Add New Option

**Request**:
```bash
PUT /api/tenant/products/prod_tshirt_001/variants/var_size_123
Content-Type: application/json

{
  "tenantId": "tenant_123",
  "name": "Size",
  "displayOrder": 0,
  "isRequired": true,
  "isActive": true,
  "items": [
    {
      "value": "Small",
      "priceAdjustment": 0,
      "displayOrder": 0,
      "isActive": true
    },
    {
      "value": "Medium",
      "priceAdjustment": 0,
      "displayOrder": 1,
      "isActive": true
    },
    {
      "value": "Large",
      "priceAdjustment": 2.00,
      "displayOrder": 2,
      "isActive": true
    },
    {
      "value": "X-Large",
      "priceAdjustment": 3.00,
      "displayOrder": 3,
      "isActive": true
    },
    {
      "value": "2X-Large",
      "priceAdjustment": 5.00,
      "displayOrder": 4,
      "isActive": true
    }
  ]
}
```

---

## Error Handling

All endpoints use consistent error response format:

```json
{
  "error": "Error message describing what went wrong"
}
```

Common HTTP status codes:
- `200 OK`: Success (GET, PUT, DELETE)
- `201 Created`: Success (POST)
- `400 Bad Request`: Invalid input or missing required fields
- `401 Unauthorized`: Authentication required or invalid
- `404 Not Found`: Resource not found
- `500 Internal Server Error`: Server-side error

---

## Best Practices

### 1. Display Ordering
Set logical display orders for better UX:
```
Size: Small (0) → Medium (1) → Large (2) → X-Large (3)
Price: Basic (0) → Standard (1) → Premium (2)
```

### 2. Required vs Optional
- **Required**: Size, mandatory selections
- **Optional**: Add-ons, extras, customizations

### 3. Price Adjustments
- Use relative adjustments: `+2.00` or `-1.00`
- Base price + adjustments = final price
- Keep adjustments simple and predictable

### 4. Stock Tracking
- Set `stock` only when needed per-variant tracking
- Use `null` to disable variant-level stock
- Product-level stock still applies

### 5. Active/Inactive Management
- Deactivate instead of deleting for historical data
- Inactive items won't show in order creation
- Reactivate seasonally available options

### 6. SKU Usage
- Set SKU when variants need unique identifiers
- Useful for inventory systems and reporting
- Optional - leave `null` if not needed

---

## Frontend Integration

### Fetching Products with Variants
```typescript
const fetchProducts = async (tenantId: string, search: string = "") => {
  const params = new URLSearchParams({
    tenantId,
    page: "1",
    limit: "50",
    search,
  })
  
  const response = await fetch(`/api/tenant/products/variants?${params}`)
  const data = await response.json()
  return data.products
}
```

### Creating a Variant
```typescript
const createVariant = async (
  productId: string,
  tenantId: string,
  variantData: VariantFormData
) => {
  const response = await fetch(
    `/api/tenant/products/${productId}/variants`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId, ...variantData }),
    }
  )
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error)
  }
  
  return await response.json()
}
```

### Updating a Variant
```typescript
const updateVariant = async (
  productId: string,
  variantId: string,
  tenantId: string,
  variantData: VariantFormData
) => {
  const response = await fetch(
    `/api/tenant/products/${productId}/variants/${variantId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId, ...variantData }),
    }
  )
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error)
  }
  
  return await response.json()
}
```

### Deleting a Variant
```typescript
const deleteVariant = async (
  productId: string,
  variantId: string,
  tenantId: string
) => {
  const response = await fetch(
    `/api/tenant/products/${productId}/variants/${variantId}?tenantId=${tenantId}`,
    { method: "DELETE" }
  )
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error)
  }
  
  return await response.json()
}
```

---

## Navigation

**Access Product Variants Management**:
- Sidebar Menu: Dashboard → Product Variants
- Direct URL: `/dashboard/product-variants`
- Icon: `IconTag`
- Position: Between "Products" and "Inventory"
