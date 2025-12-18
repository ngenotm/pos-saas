import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET, PUT, DELETE } from '@/app/api/tenant/employees/[id]/route'
import { getServerSession } from 'next-auth'
import { getTenantClient } from '@/lib/tenant-context'

vi.mock('next-auth')
vi.mock('@/lib/tenant-context')

describe('Employee Detail API - GET /api/tenant/employees/[id]', () => {
  const mockSession = {
    user: {
      id: 'user-123',
      tenantId: 'tenant-123',
    },
  }

  const mockTenantDb = {
    employee: {
      findUnique: vi.fn(),
    },
    store: {
      findMany: vi.fn(),
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)
  })

  it('should return employee details with allowed stores', async () => {
    const mockEmployee = {
      id: 'emp-1',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      role: 'Manager',
      allowedStoreIds: ['store-1', 'store-2'],
      roleRef: { id: 'role-1', name: 'Manager', description: 'Manager role' },
    }

    const mockStores = [
      { id: 'store-1', name: 'Downtown', city: 'NYC' },
      { id: 'store-2', name: 'Uptown', city: 'NYC' },
    ]

    mockTenantDb.employee.findUnique.mockResolvedValue(mockEmployee)
    mockTenantDb.store.findMany.mockResolvedValue(mockStores)

    const request = new NextRequest('http://localhost:3000/api/tenant/employees/emp-1')
    const params = { id: 'emp-1' }
    const response = await GET(request, { params })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.id).toBe('emp-1')
    expect(data.allowedStores).toHaveLength(2)
    expect(data.allowedStores[0].name).toBe('Downtown')
  })

  it('should return 404 if employee not found', async () => {
    mockTenantDb.employee.findUnique.mockResolvedValue(null)

    const request = new NextRequest('http://localhost:3000/api/tenant/employees/emp-999')
    const params = { id: 'emp-999' }
    const response = await GET(request, { params })
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data.error).toBe('Employee not found')
  })

  it('should return employee without stores if allowedStoreIds is empty', async () => {
    const mockEmployee = {
      id: 'emp-1',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      role: 'Manager',
      allowedStoreIds: [],
      roleRef: null,
    }

    mockTenantDb.employee.findUnique.mockResolvedValue(mockEmployee)

    const request = new NextRequest('http://localhost:3000/api/tenant/employees/emp-1')
    const params = { id: 'emp-1' }
    const response = await GET(request, { params })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.allowedStores).toHaveLength(0)
    expect(mockTenantDb.store.findMany).not.toHaveBeenCalled()
  })
})

describe('Employee Detail API - PUT /api/tenant/employees/[id]', () => {
  const mockSession = {
    user: {
      id: 'user-123',
      tenantId: 'tenant-123',
    },
  }

  const mockTenantDb = {
    employee: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)
  })

  it('should update employee successfully', async () => {
    const existingEmployee = {
      id: 'emp-1',
      email: 'old@example.com',
      firstName: 'John',
      lastName: 'Doe',
      role: 'Manager',
    }

    mockTenantDb.employee.findUnique.mockResolvedValueOnce(existingEmployee)
    mockTenantDb.employee.findUnique.mockResolvedValueOnce(null) // No email conflict
    mockTenantDb.employee.update.mockResolvedValue({
      ...existingEmployee,
      firstName: 'John Updated',
      email: 'new@example.com',
    })

    const updateData = {
      firstName: 'John Updated',
      email: 'new@example.com',
    }

    const request = new NextRequest('http://localhost:3000/api/tenant/employees/emp-1', {
      method: 'PUT',
      body: JSON.stringify(updateData),
    })
    const params = { id: 'emp-1' }
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.firstName).toBe('John Updated')
    expect(data.email).toBe('new@example.com')
  })

  it('should return 404 if employee not found', async () => {
    mockTenantDb.employee.findUnique.mockResolvedValue(null)

    const updateData = {
      firstName: 'John Updated',
    }

    const request = new NextRequest('http://localhost:3000/api/tenant/employees/emp-999', {
      method: 'PUT',
      body: JSON.stringify(updateData),
    })
    const params = { id: 'emp-999' }
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data.error).toBe('Employee not found')
  })

  it('should return 409 if new email already exists', async () => {
    const existingEmployee = {
      id: 'emp-1',
      email: 'old@example.com',
    }

    mockTenantDb.employee.findUnique.mockResolvedValueOnce(existingEmployee)
    mockTenantDb.employee.findUnique.mockResolvedValueOnce({
      id: 'emp-2',
      email: 'existing@example.com',
    })

    const updateData = {
      email: 'existing@example.com',
    }

    const request = new NextRequest('http://localhost:3000/api/tenant/employees/emp-1', {
      method: 'PUT',
      body: JSON.stringify(updateData),
    })
    const params = { id: 'emp-1' }
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(409)
    expect(data.error).toContain('already exists')
  })

  it('should update employee with allowed stores', async () => {
    const existingEmployee = {
      id: 'emp-1',
      email: 'john@example.com',
      allowedStoreIds: ['store-1'],
    }

    mockTenantDb.employee.findUnique.mockResolvedValueOnce(existingEmployee)
    mockTenantDb.employee.findUnique.mockResolvedValueOnce(null)
    mockTenantDb.employee.update.mockResolvedValue({
      ...existingEmployee,
      allowedStoreIds: ['store-1', 'store-2', 'store-3'],
    })

    const updateData = {
      allowedStoreIds: ['store-1', 'store-2', 'store-3'],
    }

    const request = new NextRequest('http://localhost:3000/api/tenant/employees/emp-1', {
      method: 'PUT',
      body: JSON.stringify(updateData),
    })
    const params = { id: 'emp-1' }
    const response = await PUT(request, { params })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.allowedStoreIds).toHaveLength(3)
  })
})

describe('Employee Detail API - DELETE /api/tenant/employees/[id]', () => {
  const mockSession = {
    user: {
      id: 'user-123',
      tenantId: 'tenant-123',
    },
  }

  const mockTenantDb = {
    employee: {
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getServerSession).mockResolvedValue(mockSession as any)
    vi.mocked(getTenantClient).mockResolvedValue(mockTenantDb as any)
  })

  it('should delete employee successfully', async () => {
    mockTenantDb.employee.findUnique.mockResolvedValue({ id: 'emp-1' })
    mockTenantDb.employee.delete.mockResolvedValue({ id: 'emp-1' })

    const request = new NextRequest('http://localhost:3000/api/tenant/employees/emp-1', {
      method: 'DELETE',
    })
    const params = { id: 'emp-1' }
    const response = await DELETE(request, { params })
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.message).toContain('deleted successfully')
  })

  it('should return 404 if employee not found', async () => {
    mockTenantDb.employee.findUnique.mockResolvedValue(null)

    const request = new NextRequest('http://localhost:3000/api/tenant/employees/emp-999', {
      method: 'DELETE',
    })
    const params = { id: 'emp-999' }
    const response = await DELETE(request, { params })
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data.error).toBe('Employee not found')
  })

  it('should return 500 if deletion fails due to foreign key constraint', async () => {
    mockTenantDb.employee.findUnique.mockResolvedValue({ id: 'emp-1' })
    mockTenantDb.employee.delete.mockRejectedValue(new Error('Foreign key constraint'))

    const request = new NextRequest('http://localhost:3000/api/tenant/employees/emp-1', {
      method: 'DELETE',
    })
    const params = { id: 'emp-1' }
    const response = await DELETE(request, { params })
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Failed to delete employee')
  })
})
