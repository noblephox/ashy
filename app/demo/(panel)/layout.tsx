import { cookies } from "next/headers"
import {
  BookOpenIcon,
  LayoutDashboardIcon,
  LayoutGridIcon,
  ListChecksIcon,
  SettingsIcon,
} from "lucide-react"

import { DemoBell } from "@/app/demo/(panel)/_components/demo-bell"
import { ItemSearch } from "@/app/demo/(panel)/_components/item-search"
import { AppShell, type NavGroup } from "@/components/kit/app-shell"
import { PanelBreadcrumb } from "@/components/kit/crumbs"
import { OperatorBadge } from "@/components/kit/operator"
import { PanelProvider } from "@/components/kit/panel-context"
import { serverDemoApi } from "@/lib/demo-server-api"
import { DEMO_NOW } from "@/lib/demo-store"
import { getOperatorName } from "@/lib/operator"

const DEMO_NAV: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      {
        href: "/demo",
        label: "Overview",
        icon: <LayoutDashboardIcon aria-hidden />,
      },
      {
        href: "/demo/items",
        label: "Items",
        icon: <ListChecksIcon aria-hidden />,
      },
    ],
  },
  {
    label: "Panel",
    items: [
      {
        href: "/demo/settings",
        label: "Settings",
        icon: <SettingsIcon aria-hidden />,
      },
      {
        href: "/",
        label: "Kit docs",
        icon: <BookOpenIcon aria-hidden />,
      },
    ],
  },
]

const CRUMBS = {
  demo: "Overview",
  items: "Items",
  new: "New item",
  edit: "Edit",
  settings: "Settings",
}

export default async function DemoLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const cookieStore = await cookies()
  const sidebarState = cookieStore.get("sidebar_state")?.value
  const defaultOpen = sidebarState === undefined ? true : sidebarState === "true"
  const [notifications, overview, operator] = await Promise.all([
    serverDemoApi.notifications(),
    serverDemoApi.overview(),
    getOperatorName(),
  ])

  const nav: NavGroup[] = DEMO_NAV.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.href === "/demo/items" && overview.totals.attention > 0
        ? {
            ...item,
            badge: overview.totals.attention,
            badgeLabel: `${overview.totals.attention} need attention`,
          }
        : item
    ),
  }))

  return (
    <PanelProvider now={DEMO_NOW}>
      <AppShell
        product="Workspace"
        icon={LayoutGridIcon}
        home="/demo"
        nav={nav}
        defaultOpen={defaultOpen}
        commandPalette
        crumbs={CRUMBS}
        breadcrumb={<PanelBreadcrumb groups={nav} home="/demo" labels={CRUMBS} />}
        actions={<DemoBell initial={notifications} />}
        footer={<OperatorBadge name={operator} />}
        effects={<ItemSearch />}
      >
        {children}
      </AppShell>
    </PanelProvider>
  )
}
