"use client"

import * as React from "react"
import {
  IconBuilding,
  IconCamera,
  IconChartBar,
  IconCreditCard,
  IconDashboard,
  IconDatabase,
  IconDeviceDesktop,
  IconFileAi,
  IconFileDescription,
  IconFileWord,
  IconFolder,
  IconHelp,
  IconId,
  IconInnerShadowTop,
  IconListDetails,
  IconPackage,
  IconPackageImport,
  IconReceipt,
  IconReport,
  IconSearch,
  IconSettings,
  IconUsers,
  IconAdjustments,
  IconUsersGroup,
  IconClockHour4,
  IconTag,
  IconKey,
  IconReceipt2,
  IconWallet,
  IconPercentage,
  IconShield,
  IconBoxMultiple,
  IconLock,
  IconCalendar,
  IconFolderOpen,
  IconCheckbox,
  IconClipboardList,
  IconShoppingCart,
  IconCash,
} from "@tabler/icons-react"
import { useLocaleContext } from './locale-provider'

import { NavDocuments } from "@/components/nav-documents"
import { NavMain } from "@/components/nav-main"
import { NavSecondary } from "@/components/nav-secondary"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

const data = {
  user: {
    name: "shadcn",
    email: "m@example.com",
    avatar: "/avatars/shadcn.jpg",
  },
  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: IconDashboard,
      moduleId: "dashboard"
    },
    {
      title: "Stores",
      url: "/dashboard/stores",
      icon: IconBuilding,
      moduleId: "store-management"
    },
    {
      title: "Customers",
      url: "/dashboard/customers",
      icon: IconUsers,
      moduleId: "customer-management"
    },
    {
      title: "Employees",
      url: "/dashboard/employees",
      icon: IconId,
      moduleId: "employee-management"
    },
    {
      title: "Team Members",
      url: "/dashboard/members",
      icon: IconUsersGroup,
      moduleId: "team-management"
    },
    {
      title: "Attendance",
      url: "/dashboard/attendance",
      icon: IconClockHour4,
      moduleId: "attendance-management"
    },
    {
      title: "Categories",
      url: "/dashboard/categories",
      icon: IconListDetails,
      moduleId: "category-management"
    },
    {
      title: "Promotions",
      url: "/dashboard/promotions",
      icon: IconPercentage,
      moduleId: "promotion-management"
    },
    {
      title: "Products",
      url: "/dashboard/products",
      icon: IconPackage,
      moduleId: "product-management"
    },
    {
      title: "Master Variants",
      url: "/dashboard/master-variants",
      icon: IconAdjustments,
      moduleId: "variant-management"
    },
    // {
    //   title: "Product Variants",
    //   url: "/dashboard/product-variants",
    //   icon: IconTag,
    //   moduleId: "variant-management"
    // },
    {
      title: "Taxes",
      url: "/dashboard/taxes",
      icon: IconReceipt2,
      moduleId: "tax-management"
    },
    {
      title: "Payment Methods",
      url: "/dashboard/payment-methods",
      icon: IconWallet,
      moduleId: "payment-management"
    },
    {
      title: "Inventory",
      url: "/dashboard/inventory",
      icon: IconPackageImport,
      moduleId: "inventory-management"
    },
    {
      title: "Stock Adjustment",
      url: "/dashboard/stock-adjustment",
      icon: IconAdjustments,
      moduleId: "inventory-management"
    },
    {
      title: "Point of Sale",
      icon: IconShoppingCart,
      moduleId: "pos-management",
      items: [
        {
          title: "Orders",
          url: "/dashboard/orders",
        },
        {
          title: "Cash Drawer Sessions",
          url: "/dashboard/cash-drawer-sessions",
        },
      ],
    },
    {
      title: "Appointments",
      url: "/dashboard/appointments",
      icon: IconCalendar,
      moduleId: "appointments",
      items: [
        {
          title: "All Appointments",
          url: "/dashboard/appointments",
        },
        {
          title: "Services",
          url: "/dashboard/appointment-services",
        },
        {
          title: "Resources",
          url: "/dashboard/appointment-resources",
        },
        {
          title: "Settings",
          url: "/dashboard/appointment-settings",
        },
      ],
    },
    {
      title: "Projects",
      url: "/dashboard/projects",
      icon: IconFolderOpen,
      moduleId: "project-management",
      items: [
        {
          title: "All Projects",
          url: "/dashboard/projects",
        },
        {
          title: "Tasks",
          url: "/dashboard/tasks",
        },
        {
          title: "Timesheets",
          url: "/dashboard/timesheets",
        },
      ],
    },
    {
      title: "Invoices",
      url: "/dashboard/invoices",
      icon: IconFileDescription,
      moduleId: "financial"
    },
    {
      title: "POS Devices",
      url: "/dashboard/pos-devices",
      icon: IconDeviceDesktop,
      moduleId: "pos-management"
    },
    {
      title: "API Tokens",
      url: "/dashboard/api-tokens",
      icon: IconKey,
      moduleId: "api-management"
    },
    {
      title: "Roles",
      url: "/dashboard/roles",
      icon: IconShield,
      moduleId: "role-management"
    },
    {
      title: "Modules",
      url: "/dashboard/modules",
      icon: IconBoxMultiple,
      moduleId: "module-management"
    },
    {
      title: "Permissions",
      url: "/dashboard/permissions",
      icon: IconLock,
      moduleId: "permission-management"
    },
    {
      title: "Subscription",
      url: "/dashboard/subscription",
      icon: IconCreditCard,
      moduleId: "subscription-management"
    },
    {
      title: "Payments",
      url: "/dashboard/payments",
      icon: IconReceipt,
      moduleId: "payment-history"
    }           
  ],
  navClouds: [
    {
      title: "Capture",
      icon: IconCamera,
      isActive: true,
      url: "#",
      items: [
        {
          title: "Active Proposals",
          url: "#",
        },
        {
          title: "Archived",
          url: "#",
        },
      ],
    },
    {
      title: "Proposal",
      icon: IconFileDescription,
      url: "#",
      items: [
        {
          title: "Active Proposals",
          url: "#",
        },
        {
          title: "Archived",
          url: "#",
        },
      ],
    },
    {
      title: "Prompts",
      icon: IconFileAi,
      url: "#",
      items: [
        {
          title: "Active Proposals",
          url: "#",
        },
        {
          title: "Archived",
          url: "#",
        },
      ],
    },
  ],
  navSecondary: [
    {
      title: "Settings",
      url: "#",
      icon: IconSettings,
    },
    {
      title: "Get Help",
      url: "#",
      icon: IconHelp,
    },
    {
      title: "Search",
      url: "#",
      icon: IconSearch,
    },
  ],
  documents: [
    {
      name: "Data Library",
      url: "#",
      icon: IconDatabase,
    },
    {
      name: "Reports",
      url: "#",
      icon: IconReport,
    },
    {
      name: "Word Assistant",
      url: "#",
      icon: IconFileWord,
    },
  ],
}

export function AppSidebar({ user, ...props }: React.ComponentProps<typeof Sidebar> & {
  user?: {
    name?: string | null
    email?: string | null
    role?: string | null
  }
}) {
  const { t } = useLocaleContext()
  
  // Use provided user or fallback to default
  const userData = {
    name: user?.name || "User",
    email: user?.email || "user@example.com",
    avatar: "/avatars/shadcn.jpg",
  }

  // Create translated navigation data
  const translatedNavMain = [
    {
      title: t('navigation.dashboard'),
      url: "/dashboard",
      icon: IconDashboard,
    },
    {
      title: "Stores",
      url: "/dashboard/stores",
      icon: IconBuilding,
    },
    {
      title: t('navigation.customers'),
      url: "/dashboard/customers",
      icon: IconUsers,
    },
    {
      title: t('navigation.employees'),
      url: "/dashboard/employees",
      icon: IconId,
    },
    {
      title: "Team Members",
      url: "/dashboard/members",
      icon: IconUsersGroup,
    },
    {
      title: "Attendance",
      url: "/dashboard/attendance",
      icon: IconClockHour4,
    },
    {
      title: t('navigation.categories'),
      url: "/dashboard/categories",
      icon: IconListDetails,
    },
    {
      title: t('navigation.products'),
      url: "/dashboard/products",
      icon: IconPackage,
    },
    {
      title: "Master Variants",
      url: "/dashboard/master-variants",
      icon: IconAdjustments,
    },
    {
      title: t('navigation.variants'),
      url: "/dashboard/product-variants",
      icon: IconTag,
    },
    {
      title: t('navigation.taxes'),
      url: "/dashboard/taxes",
      icon: IconReceipt2,
    },
    {
      title: "Payment Methods",
      url: "/dashboard/payment-methods",
      icon: IconWallet,
    },
    {
      title: t('navigation.inventory'),
      url: "/dashboard/inventory",
      icon: IconPackageImport,
    },
    {
      title: "Stock Adjustment",
      url: "/dashboard/stock-adjustment",
      icon: IconAdjustments,
    },
    {
      title: t('navigation.orders'),
      url: "/dashboard/orders",
      icon: IconReceipt,
    },
    {
      title: "Projects",
      url: "/dashboard/projects",
      icon: IconFolderOpen,
      items: [
        {
          title: "All Projects",
          url: "/dashboard/projects",
        },
        {
          title: "Tasks",
          url: "/dashboard/tasks",
        },
        {
          title: "Timesheets",
          url: "/dashboard/timesheets",
        },
      ],
    },
    {
      title: "POS Devices",
      url: "/dashboard/pos-devices",
      icon: IconDeviceDesktop,
    },
    {
      title: "API Tokens",
      url: "/dashboard/api-tokens",
      icon: IconKey,
    },
    {
      title: "Subscription",
      url: "/dashboard/subscription",
      icon: IconCreditCard,
    },
    {
      title: "Payments",
      url: "/dashboard/payments",
      icon: IconReceipt,
    }           
  ]

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:p-1.5!"
            >
              <a href="#">
                <IconInnerShadowTop className="size-5!" />
                <span className="text-base font-semibold">WEHA - SaaS</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={translatedNavMain} />
        <NavDocuments items={data.documents} />
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={userData} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
