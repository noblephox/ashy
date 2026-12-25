import { Suspense } from "react"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import {
  ActivityIcon,
  BarChart3Icon,
  BookOpenIcon,
  CalendarClockIcon,
  GitBranchIcon,
  LayersIcon,
  LayoutDashboardIcon,
  LayoutGridIcon,
  ListChecksIcon,
  PlayCircleIcon,
  RadioIcon,
  ServerCogIcon,
  SettingsIcon,
  ShieldAlertIcon,
} from "lucide-react"

import { DemoBell } from "@/app/demo/(ashy)/_components/demo-bell"
import { DemoOperator } from "@/app/demo/(ashy)/_components/demo-operator"
import { ItemSearch } from "@/app/demo/(ashy)/_components/item-search"
import {
  DEMO_LOGIN_PATH,
  DEMO_OPERATOR_AVATAR,
  DEMO_OPERATOR_NAME,
  DEMO_SIGNED_OUT_COOKIE,
} from "@/app/demo/_lib/demo-auth"
import { serverDemoApi } from "@/app/demo/_lib/server-api"
import { demoNow } from "@/app/demo/_lib/store"
import { AppShell, type NavGroup } from "@/components/kit/app-shell"
import { AshyProvider } from "@/components/kit/ashy-context"
import { AshyBreadcrumb } from "@/components/kit/crumbs"
import { OperatorBadge } from "@/components/kit/operator"
import { kitConfig } from "@/kit.config"
import { num } from "@/lib/format"
import { getOperator } from "@/lib/operator"
import { orNull } from "@/lib/server-api"

const DEMO_NAV: NavGroup[] = [
  {
    label: "Monitoring",
    items: [
      {
        href: "/demo",
        label: "Overview",
        icon: <LayoutDashboardIcon aria-hidden />,
      },
      {
        href: "/demo/executions",
        label: "Executions",
        icon: <PlayCircleIcon aria-hidden />,
      },
      {
        href: "/demo/reports",
        label: "Reports",
        icon: <BarChart3Icon aria-hidden />,
      },
      {
        href: "/demo/stream",
        label: "Live stream",
        icon: <RadioIcon aria-hidden />,
      },
    ],
  },
  {
    label: "Fleet & policies",
    items: [
      {
        href: "/demo/items",
        label: "Items",
        icon: <ListChecksIcon aria-hidden />,
      },
      {
        href: "/demo/groups",
        label: "Alert groups",
        icon: <LayersIcon aria-hidden />,
      },
      {
        href: "/demo/policies",
        label: "Policies",
        icon: <GitBranchIcon aria-hidden />,
      },
      {
        href: "/demo/rules",
        label: "Rules",
        icon: <ShieldAlertIcon aria-hidden />,
      },
    ],
  },
  {
    label: "Automation",
    items: [
      {
        href: "/demo/schedules",
        label: "Schedules",
        icon: <CalendarClockIcon aria-hidden />,
      },
      {
        href: "/demo/activity",
        label: "Activity",
        icon: <ActivityIcon aria-hidden />,
      },
      {
        href: "/demo/system",
        label: "System",
        icon: <ServerCogIcon aria-hidden />,
      },
    ],
  },
  {
    label: "Ashy",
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
  executions: "Executions",
  reports: "Reports",
  stream: "Live stream",
  items: "Items",
  groups: "Alert groups",
  policies: "Policies",
  rules: "Rules",
  schedules: "Schedules",
  activity: "Activity",
  system: "System",
  new: "New",
  edit: "Edit",
  settings: "Settings",
}

const HIDDEN_CRUMB_PATHS = [
  "/demo/reports/groups",
  "/demo/reports/streams",
  "/demo/executions/US-EAST",
  "/demo/executions/EU-WEST",
  "/demo/executions/AP-SOUTH",
]

export default async function DemoLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const cookieStore = await cookies()
  if (
    process.env.SHOWCASE_MOCK !== "1" &&
    cookieStore.get(DEMO_SIGNED_OUT_COOKIE)?.value === "1"
  ) {
    redirect(DEMO_LOGIN_PATH)
  }
  const sidebarState = cookieStore.get("sidebar_state")?.value
  const defaultOpen =
    sidebarState === undefined ? true : sidebarState === "true"
  const [notifications, overview, verifiedOperator] = await Promise.all([
    // Each may fail alone: the panel stays, the bell asks again by itself.
    orNull(serverDemoApi.notifications()),
    orNull(serverDemoApi.overview()),
    getOperator(),
  ])
  const operator = verifiedOperator ?? DEMO_OPERATOR_NAME

  // Not known is no badge; the next refresh reads it again.
  const attention = overview?.totals.attention ?? 0

  const nav: NavGroup[] = DEMO_NAV.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.href === "/demo/items" && attention > 0
        ? {
            ...item,
            badge: attention,
            badgeLabel:
              attention === 1
                ? "1 needs attention"
                : `${num(attention)} need attention`,
          }
        : item
    ),
  }))

  return (
    <AshyProvider
      now={demoNow()}
      auth={{ mode: "proxy", loginUrl: DEMO_LOGIN_PATH }}
    >
      <AppShell
        product="Demo"
        icon={LayoutGridIcon}
        logo={kitConfig.logo}
        home="/demo"
        nav={nav}
        defaultOpen={defaultOpen}
        commandPalette
        crumbs={CRUMBS}
        breadcrumb={
          <AshyBreadcrumb
            groups={nav}
            home="/demo"
            labels={CRUMBS}
            hidden={HIDDEN_CRUMB_PATHS}
          />
        }
        actions={<DemoBell initial={notifications} />}
        footer={
          <Suspense
            fallback={
              <OperatorBadge
                name={operator}
                detail="Demo account"
                avatar={DEMO_OPERATOR_AVATAR}
              />
            }
          >
            <DemoOperator name={operator} />
          </Suspense>
        }
        effects={<ItemSearch />}
      >
        {children}
      </AppShell>
    </AshyProvider>
  )
}
