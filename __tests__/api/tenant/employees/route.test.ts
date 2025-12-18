import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET, POST } from '@/app/api/tenant/employees/route'
import { getServerSession } from 'next-auth'
import { getTenantClient } from '@/lib/tenant-context'
import mainPrisma from '@/lib/prisma-main'
import * as planLimits from '@/lib/plan-limits'

// Mock dependencies
vi.mock('next-auth')
vi.mock('@/lib/tenant-context')
vi.mock('@/lib/prisma-main')
vi.mock('@/lib/plan-limits')

describe('Employees API - GET /api/tenant/employees', () => {
  const mockSession = {
    user: {
      id: 'user-123',
      tenantId: 'tenant-123',
      email: 'test@example.com',
    },
  }

  const mockTenantDb = {
    employee: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  it('should return 401 if user is not authenticated', async () => {
    vi.mocked(getServerSession).mockResolvedValue(null)

    const request = new NextRequest('http://localhost:3000/api/tenant/employees')
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(401)
    expect(data.error).toBe('Unauthorized')
  })

  it('should return 400 if tenant ID is missing', async () => {
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: 'user-123', tenantId: null },
    } as any)

    const request = new NextRequest('http://localhost:3000/api/tenant/employees')
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('No tenant selected')
  })

  it('should return paginated employees with default parameters', async () => {
    const mockEmployees = [
      {
        id: 'emp-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        role: 'Manager',
        isActive: true,
        roleRef: { id: 'role-1', name: 'Manager', description: 'Manager role' },
      },
      {
        id: 'emp-2',
        firstName: 'Jane',
        lastName: 'Smith',
        email: 'jane@example.com',
        role: 'Cashier',
        isActive: true,
        roleRef: { id: 'role-2', name: 'Cashier', description: 'Cashier role' },
      },
    ]

    mockTenantDb.employee.count.mockResolvedValueOnce(2) // total count
    mockTenantDb.employee.count.mockResolvedValueOnce(1) // with login count
    mockTenantDb.employee.findMany.mockResolvedValue(mockEmployees)

    const request = new NextRequest('http://localhost:3000/api/tenant/employees')
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.employees).toHaveLength(2)
    expect(data.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1,
    })
    expect(data.employeesWithLogin).toBe(1)
  })

  it('should filter employees by search query', async () => {
    mockTenantDb.employee.count.mockResolvedValueOnce(1)
    mockTenantDb.employee.count.mockResolvedValueOnce(0)
    mockTenantDb.employee.findMany.mockResolvedValue([
      {
        id: 'emp-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        role: 'Manager',
      },
    ])

    const request = new NextRequest(
      'http://localhost:3000/api/tenant/employees?search=john'
    )
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(mockTenantDb.employee.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { firstName: { contains: 'john', mode: 'insensitive' } },
          ]),
        }),
      })
    )
  })

  it('should filter employees by isActive status', async () => {
    mockTenantDb.employee.count.mockResolvedValueOnce(1)
    mockTenantDb.employee.count.mockResolvedValueOnce(0)
    mockTenantDb.employee.findMany.mockResolvedValue([])

    const request = new NextRequest(
      'http://localhost:3000/api/tenant/employees?isActive=true'
    )
    const response = await GET(request)

    expect(mockTenantDb.employee.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isActive: true,
        }),
      })
    )
  })

  it('should handle pagination parameters', async () => {
    mockTenantDb.employee.count.mockResolvedValueOnce(25)
    mockTenantDb.employee.count.mockResolvedValueOnce(0)
    mockTenantDb.employee.findMany.mockResolvedValue([])

    const request = new NextRequest(
      'http://localhost:3000/api/tenant/employees?page=2&limit=5'
    )
    const response = await GET(request)
    const data = await response.json()

    expect(data.pagination).toEqual({
      page: 2,
      limit: 5,
      total: 25,
      totalPages: 5,
    })
    expect(mockTenantDb.employee.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 5,
        take: 5,
      })
    )
  })

  it('should handle database errors gracefully', async () => {
    mockTenantDb.employee.count.mockRejectedValue(new Error('Database error'))

    const request = new NextRequest('http://localhost:3000/api/tenant/employees')
    const response = await GET(request)
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Failed to fetch employees')
  })
})

describe('Employees API - POST /api/tenant/employees', () => {
  const mockSession = {
    user: {
      id: 'user-123',
      tenantId: 'tenant-123',
      email: 'test@example.com',
    },
  }

  const mockTenantDb = {
    employee: {
      count: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    role: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
  }

  const mockMainPrisma = {
    tenant: {
      findUnique: vi.fn(),
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)
    vi.mocked(mainPrisma).tenant = mockMainPrisma.tenant as any
    // Reset plan limits mock to allow by default
    vi.mocked(planLimits.canAddEmployee).mockReturnValue({
      allowed: true,
      message: '',
      limit: 10,
      current: 5,
    })
  })

  it('should create a new employee successfully', async () => {
    const newEmployee = {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phone: '+1234567890',
      role: 'Manager',
      hourlyRate: '25',
      hiredAt: '2024-01-01',
      isActive: true,
      allowedStoreIds: ['store-1', 'store-2'],
    }

    mockMainPrisma.tenant.findUnique.mockResolvedValue({
      id: 'tenant-123',
      plan: 'PRO',
    })
    mockTenantDb.employee.count.mockResolvedValue(5)
    mockTenantDb.employee.findUnique.mockResolvedValue(null)
    mockTenantDb.role.findFirst.mockResolvedValue({
      id: 'role-1',
      name: 'Manager',
    })
    mockTenantDb.employee.create.mockResolvedValue({
      id: 'emp-1',
      ...newEmployee,
      hourlyRate: 25,
      hiredAt: new Date('2024-01-01'),
    })

    const request = new NextRequest('http://localhost:3000/api/tenant/employees', {
      method: 'POST',
      body: JSON.stringify(newEmployee),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(201)
    expect(data.id).toBe('emp-1')
    expect(data.firstName).toBe('John')
    expect(data.email).toBe('john@example.com')
  })

  it('should return 400 if required fields are missing', async () => {
    const invalidEmployee = {
      firstName: 'John',
      // lastName missing
      role: 'Manager',
    }

    const request = new NextRequest('http://localhost:3000/api/tenant/employees', {
      method: 'POST',
      body: JSON.stringify(invalidEmployee),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toContain('required')
  })

  it('should return 409 if email already exists', async () => {
    mockMainPrisma.tenant.findUnique.mockResolvedValue({
      id: 'tenant-123',
      plan: 'PRO',
    })
    mockTenantDb.employee.count.mockResolvedValue(5)
    mockTenantDb.employee.findUnique.mockResolvedValue({
      id: 'existing-emp',
      email: 'john@example.com',
    })

    const newEmployee = {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      role: 'Manager',
    }

    const request = new NextRequest('http://localhost:3000/api/tenant/employees', {
      method: 'POST',
      body: JSON.stringify(newEmployee),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(409)
    expect(data.error).toContain('already exists')
  })

  it('should return 403 if employee limit is reached', async () => {
    vi.mocked(planLimits.canAddEmployee).mockReturnValue({
      allowed: false,
      message: 'Employee limit reached',
      limit: 3,
      current: 3,
    })

    mockMainPrisma.tenant.findUnique.mockResolvedValue({
      id: 'tenant-123',
      plan: 'FREE',
    })
    mockTenantDb.employee.count.mockResolvedValue(3)

    const newEmployee = {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      role: 'Manager',
    }

    const request = new NextRequest('http://localhost:3000/api/tenant/employees', {
      method: 'POST',
      body: JSON.stringify(newEmployee),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(403)
    expect(data.error).toBeDefined()
    expect(data.limit).toBe(3)
  })

  it('should create employee without email', async () => {
    mockMainPrisma.tenant.findUnique.mockResolvedValue({
      id: 'tenant-123',
      plan: 'PRO',
    })
    mockTenantDb.employee.count.mockResolvedValue(5)
    mockTenantDb.role.findFirst.mockResolvedValue({
      id: 'role-1',
      name: 'Cashier',
    })
    mockTenantDb.employee.create.mockResolvedValue({
      id: 'emp-1',
      firstName: 'John',
      lastName: 'Doe',
      email: null,
      role: 'Cashier',
    })

    const newEmployee = {
      firstName: 'John',
      lastName: 'Doe',
      role: 'Cashier',
    }

    const request = new NextRequest('http://localhost:3000/api/tenant/employees', {
      method: 'POST',
      body: JSON.stringify(newEmployee),
    })
    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(201)
    expect(data.email).toBeNull()
  })

  it('should auto-create role if it does not exist', async () => {
    mockMainPrisma.tenant.findUnique.mockResolvedValue({
      id: 'tenant-123',
      plan: 'PRO',
    })
    mockTenantDb.employee.count.mockResolvedValue(5)
    mockTenantDb.employee.findUnique.mockResolvedValue(null)
    mockTenantDb.role.findFirst.mockResolvedValue(null)
    mockTenantDb.role.create.mockResolvedValue({
      id: 'role-new',
      name: 'CustomRole',
    })
    mockTenantDb.employee.create.mockResolvedValue({
      id: 'emp-1',
      firstName: 'John',
      lastName: 'Doe',
      role: 'CustomRole',
    })

    const newEmployee = {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      role: 'CustomRole',
    }

    const request = new NextRequest('http://localhost:3000/api/tenant/employees', {
      method: 'POST',
      body: JSON.stringify(newEmployee),
    })
    const response = await POST(request)

    expect(mockTenantDb.role.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'CustomRole',
        }),
      })
    )
    expect(response.status).toBe(201)
  })
})
