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
    },
    {
      title: "Stores",
      url: "/dashboard/stores",
      icon: IconBuilding,
    },
    {
      title: "Customers",
      url: "/dashboard/customers",
      icon: IconUsers,
    },
    {
      title: "Employees",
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
      title: "Categories",
      url: "/dashboard/categories",
      icon: IconListDetails,
    },
    {
      title: "Promotions",
      url: "/dashboard/promotions",
      icon: IconPercentage,
    },
    {
      title: "Products",
      url: "/dashboard/products",
      icon: IconPackage,
    },
    {
      title: "Master Variants",
      url: "/dashboard/master-variants",
      icon: IconAdjustments,
    },
    {
      title: "Product Variants",
      url: "/dashboard/product-variants",
      icon: IconTag,
    },
    {
      title: "Taxes",
      url: "/dashboard/taxes",
      icon: IconReceipt2,
    },
    {
      title: "Payment Methods",
      url: "/dashboard/payment-methods",
      icon: IconWallet,
    },
    {
      title: "Inventory",
      url: "/dashboard/inventory",
      icon: IconPackageImport,
    },
    {
      title: "Stock Adjustment",
      url: "/dashboard/stock-adjustment",
      icon: IconAdjustments,
    },
    {
      title: "Orders",
      url: "/dashboard/orders",
      icon: IconReceipt,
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
                <span className="text-base font-semibold">WEHA - Saas</span>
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
