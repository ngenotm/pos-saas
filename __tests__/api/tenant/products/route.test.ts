import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextResponse } from 'next/server'
import { GET, POST } from '@/app/api/tenant/products/route'
import { getServerSession } from 'next-auth'
import { getTenantClient } from '@/lib/tenant-context'
import mainPrisma from '@/lib/prisma-main'
import * as planLimits from '@/lib/plan-limits'

// Mock modules
vi.mock('next-auth')
vi.mock('@/lib/tenant-context')
vi.mock('@/lib/prisma-main')
vi.mock('@/lib/plan-limits')

describe('GET /api/tenant/products', () => {
  const mockSession = {
    user: {
      id: 'user-123',
      tenantId: 'tenant-123',
    },
  }

  const mockProducts = [
    {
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
      inventory: [],
      variantCombinations: [],
      _count: {
        variantDimensions: 0,
        variantCombinations: 0,
      },
    },
    {
      id: 'prod-2',
      sku: 'SKU-002',
      barcode: 'BAR-002',
      name: 'Product 2',
      description: 'Description 2',
      price: 200,
      cost: 100,
      compareAtPrice: 220,
      stock: 0,
      trackInventory: true,
      lowStockThreshold: 5,
      image: 'image2.jpg',
      images: ['image2.jpg'],
      brand: 'Brand B',
      weight: 2.0,
      weightUnit: 'kg',
      taxable: true,
      isActive: true,
      categoryId: 'cat-2',
      createdAt: new Date(),
      updatedAt: new Date(),
      category: {
        id: 'cat-2',
        name: 'Category 2',
      },
      productTaxes: [],
      inventory: [],
      variantCombinations: [
        {
          id: 'var-1',
          productId: 'prod-2',
          sku: 'SKU-002-VAR',
          stock: 50,
          price: 200,
          isActive: true,
          options: [],
        },
      ],
      _count: {
        variantDimensions: 1,
        variantCombinations: 1,
      },
    },
  ]

  const mockTenantDb = {
    product: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return 401 if user is not authenticated', async () => {
    vi.mocked(getServerSession).mockResolvedValue(null)

    const request = new Request('http://localhost:3000/api/tenant/products')
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data.error).toBe('Unauthorized')
  })

  it('should return 400 if tenantId is missing', async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: 'user-123', tenantId: undefined },
    } as any)

    const request = new Request('http://localhost:3000/api/tenant/products')
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('No tenant selected')
  })

  it('should return paginated products with default pagination', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(2)
    mockTenantDb.product.findMany.mockResolvedValue(mockProducts)

    const request = new Request('http://localhost:3000/api/tenant/products')
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.products).toHaveLength(2)
    expect(data.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1,
    })
  })

  it('should filter products by search query', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(1)
    mockTenantDb.product.findMany.mockResolvedValue([mockProducts[0]])

    const request = new Request(
      'http://localhost:3000/api/tenant/products?search=Product 1'
    )
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(mockTenantDb.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { name: { contains: 'Product 1', mode: 'insensitive' } },
            { sku: { contains: 'Product 1', mode: 'insensitive' } },
            { barcode: { contains: 'Product 1', mode: 'insensitive' } },
          ]),
        }),
      })
    )
  })

  it('should filter products by categoryId', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(1)
    mockTenantDb.product.findMany.mockResolvedValue([mockProducts[0]])

    const request = new Request(
      'http://localhost:3000/api/tenant/products?categoryId=cat-1'
    )
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(mockTenantDb.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          categoryId: 'cat-1',
        }),
      })
    )
  })

  it('should filter products by isActive status', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(2)
    mockTenantDb.product.findMany.mockResolvedValue(mockProducts)

    const request = new Request(
      'http://localhost:3000/api/tenant/products?isActive=true'
    )
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(mockTenantDb.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isActive: true,
        }),
      })
    )
  })

  it('should filter products by storeId in inventory', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(2)
    mockTenantDb.product.findMany.mockResolvedValue(mockProducts)

    const request = new Request(
      'http://localhost:3000/api/tenant/products?storeId=store-1'
    )
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(mockTenantDb.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          inventory: {
            where: {
              storeId: 'store-1',
            },
            select: {
              quantity: true,
              storeId: true,
            },
          },
        }),
      })
    )
  })

  it('should calculate stock from variant combinations', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(1)
    mockTenantDb.product.findMany.mockResolvedValue([mockProducts[1]])

    const request = new Request('http://localhost:3000/api/tenant/products')
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.products[0].stock).toBe(50) // Stock from variant combination
  })

  it('should handle pagination with custom page and limit', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(25)
    mockTenantDb.product.findMany.mockResolvedValue(mockProducts)

    const request = new Request(
      'http://localhost:3000/api/tenant/products?page=2&limit=5'
    )
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.pagination).toEqual({
      page: 2,
      limit: 5,
      total: 25,
      totalPages: 5,
    })
    expect(mockTenantDb.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 5,
        take: 5,
      })
    )
  })

  it('should handle errors gracefully', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockRejectedValue(new Error('Database error'))

    const request = new Request('http://localhost:3000/api/tenant/products')
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Database error')
  })
})

describe('POST /api/tenant/products', () => {
  const mockSession = {
    user: {
      id: 'user-123',
      tenantId: 'tenant-123',
    },
  }

  const mockTenantDb = {
    product: {
      count: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  }

  const mockTenant = {
    id: 'tenant-123',
    plan: 'PREMIUM',
  }

  const mockMainPrisma = {
    tenant: {
      findUnique: vi.fn(),
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    
    // Mock mainPrisma
    vi.mocked(mainPrisma).tenant = mockMainPrisma.tenant as any
    
    // Mock plan limits
    vi.mocked(planLimits.canAddProduct).mockReturnValue({
      allowed: true,
      message: 'Product can be added',
      limit: 1000,
      current: 10,
    })
  })

  it('should return 401 if user is not authenticated', async () => {
    vi.mocked(getServerSession).mockResolvedValue(null)

    const request = new Request('http://localhost:3000/api/tenant/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Product',
        sku: 'SKU-001',
        price: 100,
      }),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data.error).toBe('Unauthorized')
  })

  it('should return 400 if required fields are missing', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)

    const request = new Request('http://localhost:3000/api/tenant/products', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        description: 'Test description',
      }),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('Name, SKU, and price are required')
  })

  it('should return 400 if tenantId is missing', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)

    const request = new Request('http://localhost:3000/api/tenant/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Product',
        sku: 'SKU-001',
        price: 100,
      }),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('Tenant ID is required')
  })

  it('should return 404 if tenant is not found', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    mockMainPrisma.tenant.findUnique.mockResolvedValue(null)

    const request = new Request('http://localhost:3000/api/tenant/products', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        name: 'Test Product',
        sku: 'SKU-001',
        price: 100,
      }),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data.error).toBe('Tenant not found')
  })

  it('should return 403 if product limit is reached', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    mockMainPrisma.tenant.findUnique.mockResolvedValue(mockTenant as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(100)

    vi.mocked(planLimits.canAddProduct).mockReturnValue({
      allowed: false,
      message: 'Product limit reached',
      limit: 100,
      current: 100,
    })

    const request = new Request('http://localhost:3000/api/tenant/products', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        name: 'Test Product',
        sku: 'SKU-001',
        price: 100,
      }),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(403)
    expect(data.error).toBe('Product limit reached')
    expect(data.limit).toBe(100)
    expect(data.current).toBe(100)
  })

  it('should return 400 if SKU already exists', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    mockMainPrisma.tenant.findUnique.mockResolvedValue(mockTenant as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(10)
    mockTenantDb.product.findUnique.mockResolvedValue({
      id: 'existing-prod',
      sku: 'SKU-001',
    } as any)

    const request = new Request('http://localhost:3000/api/tenant/products', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        name: 'Test Product',
        sku: 'SKU-001',
        price: 100,
      }),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('Product with this SKU already exists')
  })

  it('should create a product successfully with minimal data', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    mockMainPrisma.tenant.findUnique.mockResolvedValue(mockTenant as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(10)
    mockTenantDb.product.findUnique.mockResolvedValue(null)

    const mockCreatedProduct = {
      id: 'prod-new',
      sku: 'SKU-001',
      name: 'Test Product',
      price: 100,
      category: null,
      productTaxes: [],
    }

    mockTenantDb.product.create.mockResolvedValue(mockCreatedProduct as any)

    const request = new Request('http://localhost:3000/api/tenant/products', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        name: 'Test Product',
        sku: 'SKU-001',
        price: 100,
      }),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(201)
    expect(data.id).toBe('prod-new')
    expect(data.sku).toBe('SKU-001')
    expect(data.name).toBe('Test Product')
  })

  it('should create a product with full data including taxes', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    mockMainPrisma.tenant.findUnique.mockResolvedValue(mockTenant as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)

    mockTenantDb.product.count.mockResolvedValue(10)
    mockTenantDb.product.findUnique.mockResolvedValue(null)

    const mockCreatedProduct = {
      id: 'prod-new',
      sku: 'SKU-001',
      barcode: 'BAR-001',
      name: 'Test Product',
      description: 'Test description',
      price: 100,
      cost: 50,
      compareAtPrice: 120,
      stock: 100,
      trackInventory: true,
      lowStockThreshold: 10,
      image: 'image.jpg',
      images: ['image1.jpg', 'image2.jpg'],
      brand: 'Test Brand',
      weight: 1.5,
      weightUnit: 'kg',
      taxable: true,
      isActive: true,
      categoryId: 'cat-1',
      category: {
        id: 'cat-1',
        name: 'Test Category',
      },
      productTaxes: [
        {
          id: 'pt-1',
          productId: 'prod-new',
          taxId: 'tax-1',
          tax: {
            id: 'tax-1',
            name: 'VAT',
            rate: 10,
          },
        },
      ],
    }

    mockTenantDb.product.create.mockResolvedValue(mockCreatedProduct as any)

    const request = new Request('http://localhost:3000/api/tenant/products', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        categoryId: 'cat-1',
        sku: 'SKU-001',
        barcode: 'BAR-001',
        name: 'Test Product',
        description: 'Test description',
        price: 100,
        cost: 50,
        compareAtPrice: 120,
        trackInventory: true,
        stock: 100,
        lowStockThreshold: 10,
        image: 'image.jpg',
        images: ['image1.jpg', 'image2.jpg'],
        brand: 'Test Brand',
        weight: 1.5,
        weightUnit: 'kg',
        taxable: true,
        taxIds: ['tax-1'],
        isActive: true,
      }),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(201)
    expect(data.id).toBe('prod-new')
    expect(data.productTaxes).toHaveLength(1)
    expect(mockTenantDb.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Test Product',
          sku: 'SKU-001',
          price: 100,
          productTaxes: {
            create: expect.arrayContaining([
              expect.objectContaining({ taxId: 'tax-1' }),
            ]),
          },
        }),
      })
    )
  })

  it('should handle errors gracefully', async () => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    mockMainPrisma.tenant.findUnique.mockRejectedValue(
      new Error('Database connection error')
    )

    const request = new Request('http://localhost:3000/api/tenant/products', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: 'tenant-123',
        name: 'Test Product',
        sku: 'SKU-001',
        price: 100,
      }),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Database connection error')
  })
})
