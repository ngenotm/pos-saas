import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/api/auth/[...nextauth]/route"
import { getTenantClient } from "@/lib/tenant-context"
import { Prisma } from "@prisma/client-tenant"
import mainPrisma from "@/lib/prisma-main"
import { canAddProduct } from "@/lib/plan-limits"

// GET - List products with pagination and search
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Get query parameters
    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const categoryId = searchParams.get("categoryId") || ""
    const isActive = searchParams.get("isActive")
    const storeId = searchParams.get("storeId") // Get store filter
    
    // Get tenant from session or query
    const tenantId = searchParams.get("tenantId") || session.user.tenantId
    
    if (!tenantId) {
      return NextResponse.json(
        { error: "No tenant selected" },
        { status: 400 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Build where clause
    const where: any = {}
    
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ]
    }
    
    if (categoryId) {
      where.categoryId = categoryId
    }
    
    if (isActive !== null && isActive !== undefined) {
      where.isActive = isActive === "true"
    }

    // Get total count
    const total = await tenantDb.product.count({ where })

    // Get paginated products
    const products = await tenantDb.product.findMany({
      where,
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        productTaxes: {
          include: {
            tax: true
          }
        },
        comboItems: {
          include: {
            componentProduct: {
              select: {
                id: true,
                sku: true,
                name: true,
                price: true,
              }
            }
          }
        },
        inventory: storeId ? {
          where: {
            storeId: storeId
          },
          select: {
            quantity: true,
            storeId: true,
          }
        } : true,
        variantCombinations: {
          where: { isActive: true },
          include: {
            options: {
              include: {
                option: {
                  include: {
                    template: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: {
            sku: 'asc',
          },
        },
        _count: {
          select: {
            variantDimensions: true,
            variantCombinations: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip: (page - 1) * limit,
      take: limit,
    })

    // Calculate stock: use database stock (maintained by transactions) or sum from variant combinations
    const productsWithStock = products.map(product => {
      let calculatedStock = 0
      
      // If product has variant combinations, sum up their stock (each variant has its own stock)
      if (product.variantCombinations && product.variantCombinations.length > 0) {
        calculatedStock = product.variantCombinations.reduce((sum, combo) => {
          return sum + (combo.stock || 0)
        }, 0)
      } else {
        // For simple products, use the stock field (maintained by inventory transactions)
        calculatedStock = product.stock || 0
      }
      
      return {
        ...product,
        stock: calculatedStock,
      }
    })

    return NextResponse.json({
      products: productsWithStock,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error("Error fetching products:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch products" },
      { status: 500 }
    )
  }
}

// POST - Create new product
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await req.json()
    const {
      tenantId,
      categoryId,
      sku,
      barcode,
      name,
      description,
      price,
      cost,
      compareAtPrice,
      trackInventory,
      stock,
      lowStockThreshold,
      image,
      images,
      brand,
      weight,
      weightUnit,
      taxable,
      taxIds, // Tax relationships through ProductTax join table
      isActive,
      productType,
      allowComboCustomization,
      comboTrackInventory,
      comboItems,
    } = body

    // Validation
    if (!name || !sku || !price) {
      return NextResponse.json(
        { error: "Name, SKU, and price are required" },
        { status: 400 }
      )
    }

    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant ID is required" },
        { status: 400 }
      )
    }

    // Get tenant info to check plan limits
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { plan: true },
    })

    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      )
    }

    // Get tenant database client
    const tenantDb = await getTenantClient(session.user.id, tenantId)

    // Check current product count
    const productCount = await tenantDb.product.count()

    // Check if tenant can add more products
    const limitCheck = canAddProduct(tenant.plan, productCount)
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { 
          error: limitCheck.message,
          limit: limitCheck.limit,
          current: limitCheck.current,
        },
        { status: 403 }
      )
    }

    // Check if SKU already exists
    const existingProduct = await tenantDb.product.findUnique({
      where: { sku },
    })

    if (existingProduct) {
      return NextResponse.json(
        { error: "Product with this SKU already exists" },
        { status: 400 }
      )
    }

    // Create product with tax relationships
    const product = await tenantDb.product.create({
      data: {
        categoryId: categoryId || null,
        sku,
        barcode: barcode || null,
        name,
        description: description || null,
        price: parseFloat(price),
        cost: cost ? parseFloat(cost) : null,
        compareAtPrice: compareAtPrice ? parseFloat(compareAtPrice) : null,
        trackInventory: trackInventory !== undefined ? trackInventory : true,
        stock: stock !== undefined ? parseInt(stock) : 0,
        lowStockThreshold: lowStockThreshold !== undefined ? parseInt(lowStockThreshold) : 10,
        image: image || null,
        images: images || [],
        brand: brand || null,
        weight: weight ? parseFloat(weight) : null,
        weightUnit: weightUnit || 'kg',
        taxable: taxable !== undefined ? taxable : true,
        isActive: isActive !== undefined ? isActive : true,
        productType: productType || 'SIMPLE',
        allowComboCustomization: allowComboCustomization !== undefined ? allowComboCustomization : false,
        comboTrackInventory: comboTrackInventory !== undefined ? comboTrackInventory : true,
        // Create tax relationships if taxIds provided
        productTaxes: taxIds && Array.isArray(taxIds) && taxIds.length > 0 ? {
          create: taxIds.map((taxId: string) => ({
            taxId: taxId
          }))
        } : undefined,
        // Create combo items if provided
        comboItems: comboItems && Array.isArray(comboItems) && comboItems.length > 0 ? {
          create: comboItems.map((item: any) => ({
            componentProductId: item.componentProductId,
            groupName: item.groupName || null,
            quantity: item.quantity || 1,
            priceAdjustment: item.priceAdjustment || 0,
            priceAdjustmentType: item.priceAdjustmentType || 'FIXED',
            sortOrder: item.sortOrder || 0,
            required: item.required !== undefined ? item.required : true,
          }))
        } : undefined,
      },
      include: {
        category: true,
        productTaxes: {
          include: {
            tax: true
          }
        },
        comboItems: {
          include: {
            componentProduct: {
              select: {
                id: true,
                sku: true,
                name: true,
                price: true,
              }
            }
          }
        }
      },
    })

    return NextResponse.json(product, { status: 201 })
  } catch (error: any) {
    console.error("Error creating product:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create product" },
      { status: 500 }
    )
  }
}
