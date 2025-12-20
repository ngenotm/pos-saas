"use client"

import * as React from "react"
import {
  IconBuilding,
  IconCreditCard,
  IconDashboard,
  IconDeviceDesktop,
  IconId,
  IconInnerShadowTop,
  IconListDetails,
  IconPackage,
  IconPackageImport,
  IconReceipt,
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
  IconCalculator,
  IconFileText,
  IconChartBar,
  IconTruck,
  IconFileInvoice,
  IconShoppingCart,
  IconCalendarEvent,
  IconCalendar,
  IconFolderOpen,
  IconCheckbox,
  IconClipboardList,
  IconCash,
} from "@tabler/icons-react"

import { NavDocuments } from "@/components/nav-documents"
import { NavMain } from "@/components/nav-main"
import { NavSecondary } from "@/components/nav-secondary"
import { NavUser } from "@/components/nav-user"
import { LanguageSwitcher } from "@/components/language-switcher"
import { useLocaleContext } from './locale-provider'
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

// Fallback data for when context is not available
const fallbackData = {
  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: IconDashboard,
    },
    {
      title: "Store Management",
      icon: IconBuilding,
      isActive: true,
      items: [
        {
          title: "Stores",
          url: "/dashboard/stores",
        },
        {
          title: "POS Devices",
          url: "/dashboard/pos-devices",
        },
      ],
    },
    {
      title: "People Management",
      icon: IconUsers,
      items: [
        {
          title: "Customers",
          url: "/dashboard/customers",
        },
        {
          title: "Team Members",
          url: "/dashboard/members",
        },
      ],
    },
    {
      title: "HR Management",
      icon: IconUsersGroup,
      items: [
        {
          title: "Employees",
          url: "/dashboard/employees",
        },
        {
          title: "Attendance",
          url: "/dashboard/attendance",
        },
      ],
    },
    {
      title: "Product Management",
      icon: IconPackage,
      items: [
        {
          title: "Categories",
          url: "/dashboard/categories",
        },
        {
          title: "Products",
          url: "/dashboard/products",
        },
        {
          title: "Master Variants",
          url: "/dashboard/master-variants",
        },
        // {
        //   title: "Product Variants",
        //   url: "/dashboard/product-variants",
        // },
        {
          title: "Promotions",
          url: "/dashboard/promotions",
        },
      ],
    },
    {
      title: "Inventory Management",
      icon: IconPackageImport,
      items: [
        {
          title: "Inventory",
          url: "/dashboard/inventory",
        },
        {
          title: "Stock Adjustment",
          url: "/dashboard/stock-adjustment",
        },
      ],
    },
    {
      title: "Procurement",
      icon: IconTruck,
      items: [
        {
          title: "Suppliers",
          url: "/dashboard/suppliers",
        },
        {
          title: "Purchase Orders",
          url: "/dashboard/purchase-orders",
        },
        {
          title: "Bills",
          url: "/dashboard/bills",
        },
      ],
    },
    {
      title: "Point of Sale",
      icon: IconShoppingCart,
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
      title: "Sales & Orders",
      icon: IconReceipt,
      items: [
        {
          title: "Sales Orders",
          url: "/dashboard/sales-orders",
        },
        {
          title: "Invoices",
          url: "/dashboard/invoices",
        },
      ],
    },
    {
      title: "Appointments",
      icon: IconCalendarEvent,
      items: [
        {
          title: "Appointments",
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
      title: "Accounting",
      icon: IconCalculator,
      items: [
        {
          title: "Chart of Accounts",
          url: "/dashboard/accounting/accounts",
        },
        {
          title: "Journal Entries",
          url: "/dashboard/accounting/journal-entries",
        },
        {
          title: "Journal Entry Lines",
          url: "/dashboard/accounting/journal-entries/lines",
        },
        {
          title: "Account Mapping",
          url: "/dashboard/accounting/account-mapping",
        },
        {
          title: "Financial Reports",
          url: "/dashboard/accounting/reports",
        },
      ],
    },
    {
      title: "Configuration",
      icon: IconAdjustments,
      items: [
        {
          title: "Taxes",
          url: "/dashboard/taxes",
        },
        {
          title: "Payment Methods",
          url: "/dashboard/payment-methods",
        },
        {
          title: "API Tokens",
          url: "/dashboard/api-tokens",
        },
      ],
    },
    {
      title: "Access Control",
      icon: IconShield,
      items: [
        {
          title: "Roles",
          url: "/dashboard/roles",
        },
        {
          title: "Modules",
          url: "/dashboard/modules",
        },
        {
          title: "Permissions",
          url: "/dashboard/permissions",
        },
      ],
    },
    {
      title: "Billing",
      icon: IconCreditCard,
      items: [
        {
          title: "Subscription",
          url: "/dashboard/subscription",
        },
        {
          title: "Payments",
          url: "/dashboard/payments",
        },
      ],
    },
  ],
  documents: [],
  navSecondary: []
}

export function AppSidebarFallback({ user, ...props }: React.ComponentProps<typeof Sidebar> & {
  user?: {
    name?: string | null
    email?: string | null
    role?: string | null
  }
}) {
  let navData = fallbackData.navMain
  let showLanguageSwitcher = false

  try {
    const { t } = useLocaleContext()
    showLanguageSwitcher = true
    
    // Create translated navigation data with grouping
    navData = [
      {
        title: t('navigation.dashboard'),
        url: "/dashboard",
        icon: IconDashboard,
      },
      {
        title: "Store Management",
        icon: IconBuilding,
        isActive: true,
        items: [
          {
            title: "Stores",
            url: "/dashboard/stores",
          }
        ],
      },
      {
        title: "People Management",
        icon: IconUsers,
        items: [
          {
            title: t('navigation.customers'),
            url: "/dashboard/customers",
          },
          {
            title: "Team Members",
            url: "/dashboard/members",
          },
        ],
      },
      {
        title: "HR Management",
        icon: IconUsersGroup,
        items: [
          {
            title: t('navigation.employees'),
            url: "/dashboard/employees",
          },
          {
            title: "Attendance",
            url: "/dashboard/attendance",
          },
        ],
      },
      {
        title: "Product Management",
        icon: IconPackage,
        items: [
          {
            title: t('navigation.categories'),
            url: "/dashboard/categories",
          },
          {
            title: t('navigation.products'),
            url: "/dashboard/products",
          },
          {
            title: "Master Variants",
            url: "/dashboard/master-variants",
          },
          {
            title: t('navigation.variants'),
            url: "/dashboard/product-variants",
          },
          {
            title: "Promotions",
            url: "/dashboard/promotions",
          },
        ],
      },
      {
        title: "Inventory Management",
        icon: IconPackageImport,
        items: [
          {
            title: t('navigation.inventory'),
            url: "/dashboard/inventory",
          },
          {
            title: "Stock Adjustment",
            url: "/dashboard/stock-adjustment",
          },
        ],
      },
      {
        title: "Procurement",
        icon: IconTruck,
        items: [
          {
            title: "Suppliers",
            url: "/dashboard/suppliers",
          },
          {
            title: "Purchase Orders",
            url: "/dashboard/purchase-orders",
          },
          {
            title: "Bills",
            url: "/dashboard/bills",
          },
        ],
      },
      {
        title: "Point of Sale",
        icon: IconShoppingCart,
        items: [
          {
            title: t('navigation.orders'),
            url: "/dashboard/orders",
          },
          {
            title: "Cash Drawer Sessions",
            url: "/dashboard/cash-drawer-sessions",
          },
          {
            title: "POS Devices",
            url: "/dashboard/pos-devices",
          },
        ],
      },
      {
        title: "Sales & Orders",
        icon: IconReceipt,
        items: [
          {
            title: "Sales Orders",
            url: "/dashboard/sales-orders",
          },
          {
            title: "Invoices",
            url: "/dashboard/invoices",
          },
        ],
      },
      {
        title: "Appointments",
        icon: IconCalendarEvent,
        items: [
          {
            title: "Appointments",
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
        title: "Accounting",
        icon: IconCalculator,
        items: [
          {
            title: "Chart of Accounts",
            url: "/dashboard/accounting/accounts",
          },
          {
            title: "Journal Entries",
            url: "/dashboard/accounting/journal-entries",
          },
          {
            title: "Journal Entry Lines",
            url: "/dashboard/accounting/journal-entries/lines",
          },
          {
            title: "Account Mapping",
            url: "/dashboard/accounting/account-mapping",
          },
          {
            title: "Financial Reports",
            url: "/dashboard/accounting/reports",
          },
        ],
      },
      {
        title: "Configuration",
        icon: IconAdjustments,
        items: [
          {
            title: t('navigation.taxes'),
            url: "/dashboard/taxes",
          },
          {
            title: "Payment Methods",
            url: "/dashboard/payment-methods",
          },
          {
            title: "API Tokens",
            url: "/dashboard/api-tokens",
          },
        ],
      },
      {
        title: "Access Control",
        icon: IconShield,
        items: [
          {
            title: "Roles",
            url: "/dashboard/roles",
          },
          {
            title: "Modules",
            url: "/dashboard/modules",
          },
          {
            title: "Permissions",
            url: "/dashboard/permissions",
          },
        ],
      },
      {
        title: "Billing",
        icon: IconCreditCard,
        items: [
          {
            title: "Subscription",
            url: "/dashboard/subscription",
          },
          {
            title: "Payments",
            url: "/dashboard/payments",
          },
        ],
      },
    ]
  } catch {
    // Context not available, use fallback
  }

  // Use provided user or fallback to default
  const userData = {
    name: user?.name || "User",
    email: user?.email || "user@example.com",
    avatar: "/avatars/shadcn.jpg",
  }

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
        <NavMain items={navData} />
        <NavDocuments items={fallbackData.documents} />
        <NavSecondary items={fallbackData.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={userData} />
        {/* {showLanguageSwitcher && (
          <div className="p-2">
            <LanguageSwitcher />
          </div>
        )} */}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}