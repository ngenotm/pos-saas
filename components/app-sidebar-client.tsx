"use client"

import { AppSidebar } from './app-sidebar'
import React from 'react'

// Temporary fallback translations for server-side rendering
const fallbackTranslations = {
  'navigation.dashboard': 'Dashboard',
  'navigation.customers': 'Customers',
  'navigation.employees': 'Employees',
  'navigation.categories': 'Categories',
  'navigation.products': 'Products',
//   'navigation.variants': 'Product Variants',
  'navigation.taxes': 'Taxes',
  'navigation.inventory': 'Inventory',
  'navigation.orders': 'Orders',
}

interface AppSidebarClientProps {
  user?: {
    name?: string | null
    email?: string | null
    role?: string | null
  }
  [key: string]: any
}

export function AppSidebarClient(props: AppSidebarClientProps) {
  return <AppSidebar {...props} />
}