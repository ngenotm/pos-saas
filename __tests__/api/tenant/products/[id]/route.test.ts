import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextResponse } from 'next/server'
import { GET, PUT, DELETE } from '@/app/api/tenant/products/[id]/route'
import { getServerSession } from 'next-auth'
import { getTenantClient } from '@/lib/tenant-context'

// Mock modules
vi.mock('next-auth')
vi.mock('@/lib/tenant-context')

describe('GET /api/tenant/products/[id]', () => {
  const mockSession = {
    user: {
      id: 'user-123',
      tenantId: 'tenant-123',
    },
  }

  const mockProduct = {
    id: 'prod-1',
    sku: 'SKU-001',
    barcode: 'BAR-001',
    name: 'Product 1',
    description: 'Description 1',
    price: 100,
    cost: 50,
    compareAtPrice: 120,
    stock: 100,
    trackInventory: true,
    lowStockThreshold: 10,
    image: 'image1.jpg',
    images: ['image1.jpg'],
    brand: 'Brand A',
    weight: 1.5,
    weightUnit: 'kg',
    taxable: true,
    isActive: true,
    categoryId: 'cat-1',
    createdAt: new Date(),
    updatedAt: new Date(),
    category: {
      id: 'cat-1',
      name: 'Category 1',
      description: 'Category description',
    },
    productTaxes: [
      {
        id: 'pt-1',
        productId: 'prod-1',
        taxId: 'tax-1',
        tax: {
          id: 'tax-1',
          name: 'VAT',
          rate: 10,
        },
      },
    ],
    variantDimensions: [
      {
        id: 'vd-1',
        productId: 'prod-1',
        templateId: 'template-1',
        displayOrder: 0,
        template: {
          id: 'template-1',
          name: 'Size',
          description: 'Product size',
        },
      },
    ],
    variantCombinations: [
      {
        id: 'vc-1',
        productId: 'prod-1',
        sku: 'SKU-001-S',
        stock: 50,
        price: 100,
        isActive: true,
        createdAt: new Date(),
        options: [
          {
            id: 'vo-1',
            variantCombinationId: 'vc-1',
            optionId: 'opt-1',
            option: {
              id: 'opt-1',
              value: 'Small',
              displayOrder: 0,
            },
          },
        ],
      },
    ],
  }

  const mockTenantDb = {
    product: {
      findUnique: vi.fn(),
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return 401 if user is not authenticated', async () => {
    vi.mocked(getServerSession).mockResolvedValue(null)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1')
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await GET(request, { params })
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data.error).toBe('Unauthorized')
  })

  it('should return 400 if tenantId is missing', async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: 'user-123', tenantId: undefined },
    } as any)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1')
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await GET(request, { params })
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('No tenant selected')
  })

  it('should return 404 if product is not found', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockResolvedValue(null)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1')
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await GET(request, { params })
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data.error).toBe('Product not found')
  })

  it('should fetch product with all relations', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockResolvedValue(mockProduct)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1')
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await GET(request, { params })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.id).toBe('prod-1')
    expect(data.category).toBeDefined()
    expect(data.productTaxes).toHaveLength(1)
    expect(data.variantDimensions).toHaveLength(1)
    expect(data.variantCombinations).toHaveLength(1)
    expect(mockTenantDb.product.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'prod-1' },
        include: expect.objectContaining({
          category: true,
          productTaxes: expect.any(Object),
          variantDimensions: expect.any(Object),
          variantCombinations: expect.any(Object),
        }),
      })
    )
  })

  it('should handle errors gracefully', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockRejectedValue(new Error('Database error'))

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1')
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await GET(request, { params })
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Database error')
  })
})

describe('PUT /api/tenant/products/[id]', () => {
  const mockSession = {
    user: {
      id: 'user-123',
      tenantId: 'tenant-123',
    },
  }

  const mockTenantDb = {
    product: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    productTax: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
  }

  const mockExistingProduct = {
    id: 'prod-1',
    sku: 'SKU-001',
    name: 'Product 1',
    price: 100,
  }

  const mockUpdatedProduct = {
    id: 'prod-1',
    sku: 'SKU-001',
    name: 'Updated Product',
    price: 150,
    category: {
      id: 'cat-1',
      name: 'Category 1',
    },
    productTaxes: [
      {
        id: 'pt-1',
        productId: 'prod-1',
        taxId: 'tax-1',
        tax: {
          id: 'tax-1',
          name: 'VAT',
          rate: 10,
        },
      },
    ],
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return 401 if user is not authenticated', async () => {
    vi.mocked(getServerSession).mockResolvedValue(null)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        name: 'Updated Product',
      }),
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data.error).toBe('Unauthorized')
  })

  it('should return 400 if tenantId is missing', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        name: 'Updated Product',
      }),
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('Tenant ID is required')
  })

  it('should return 404 if product is not found', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockResolvedValue(null)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        name: 'Updated Product',
      }),
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data.error).toBe('Product not found')
  })

  it('should update product successfully without taxes', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockResolvedValue(mockExistingProduct)
    mockTenantDb.product.update.mockResolvedValue(mockUpdatedProduct as any)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        name: 'Updated Product',
        price: 150,
      }),
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.id).toBe('prod-1')
    expect(data.name).toBe('Updated Product')
    expect(mockTenantDb.product.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'prod-1' },
        data: expect.objectContaining({
          name: 'Updated Product',
          price: 150,
        }),
      })
    )
  })

  it('should update product with tax relationships', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockResolvedValue(mockExistingProduct)
    mockTenantDb.productTax.deleteMany.mockResolvedValue({ count: 1 })
    mockTenantDb.productTax.createMany.mockResolvedValue({ count: 1 })
    mockTenantDb.product.update.mockResolvedValue(mockUpdatedProduct as any)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        name: 'Updated Product',
        taxIds: ['tax-1'],
      }),
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(mockTenantDb.productTax.deleteMany).toHaveBeenCalledWith({
      where: { productId: 'prod-1' },
    })
    expect(mockTenantDb.productTax.createMany).toHaveBeenCalledWith({
      data: [
        {
          productId: 'prod-1',
          taxId: 'tax-1',
        },
      ],
    })
  })

  it('should remove all tax relationships when taxIds is empty array', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockResolvedValue(mockExistingProduct)
    mockTenantDb.productTax.deleteMany.mockResolvedValue({ count: 1 })
    mockTenantDb.product.update.mockResolvedValue({
      ...mockUpdatedProduct,
      productTaxes: [],
    } as any)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        name: 'Updated Product',
        taxIds: [],
      }),
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(mockTenantDb.productTax.deleteMany).toHaveBeenCalled()
    expect(mockTenantDb.productTax.createMany).not.toHaveBeenCalled()
  })

  it('should parse numeric fields correctly', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockResolvedValue(mockExistingProduct)
    mockTenantDb.product.update.mockResolvedValue(mockUpdatedProduct as any)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        price: '150.50',
        cost: '75.25',
        compareAtPrice: '180.00',
        stock: '100',
        lowStockThreshold: '15',
        weight: '2.5',
      }),
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await PUT(request, { params })

    expect(response.status).toBe(200)
    expect(mockTenantDb.product.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          price: 150.5,
          cost: 75.25,
          compareAtPrice: 180,
          stock: 100,
          lowStockThreshold: 15,
          weight: 2.5,
        }),
      })
    )
  })

  it('should handle errors gracefully', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockRejectedValue(
      new Error('Database connection error')
    )

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'PUT',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        name: 'Updated Product',
      }),
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Database connection error')
  })
})

describe('DELETE /api/tenant/products/[id]', () => {
  const mockSession = {
    user: {
      id: 'user-123',
      tenantId: 'tenant-123',
    },
  }

  const mockTenantDb = {
    product: {
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
  }

  const mockExistingProduct = {
    id: 'prod-1',
    sku: 'SKU-001',
    name: 'Product 1',
    price: 100,
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return 401 if user is not authenticated', async () => {
    vi.mocked(getServerSession).mockResolvedValue(null)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'DELETE',
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await DELETE(request, { params })
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data.error).toBe('Unauthorized')
  })

  it('should return 400 if tenantId is missing', async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: 'user-123', tenantId: undefined },
    } as any)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'DELETE',
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await DELETE(request, { params })
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('No tenant selected')
  })

  it('should return 404 if product is not found', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockResolvedValue(null)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'DELETE',
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await DELETE(request, { params })
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data.error).toBe('Product not found')
  })

  it('should delete product successfully', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockResolvedValue(mockExistingProduct)
    mockTenantDb.product.delete.mockResolvedValue(mockExistingProduct)

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'DELETE',
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await DELETE(request, { params })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.success).toBe(true)
    expect(mockTenantDb.product.delete).toHaveBeenCalledWith({
      where: { id: 'prod-1' },
    })
  })

  it('should handle foreign key constraint errors', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockResolvedValue(mockExistingProduct)
    mockTenantDb.product.delete.mockRejectedValue(
      new Error('Foreign key constraint failed')
    )

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'DELETE',
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await DELETE(request, { params })
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Foreign key constraint failed')
  })

  it('should handle errors gracefully', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.findUnique.mockRejectedValue(new Error('Database error'))

    const request = new Request('http://localhost:3000/api/tenant/products/prod-1', {
      method: 'DELETE',
    })
    const params = Promise.resolve({ id: 'prod-1' })
    const response = await DELETE(request, { params })
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Database error')
  })
})
