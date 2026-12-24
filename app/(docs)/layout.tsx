import { cookies } from "next/headers"
import Link from "next/link"
import { ExternalLinkIcon } from "lucide-react"

import { DOCS_NAV } from "@/components/docs/nav"
import { AppShell } from "@/components/kit/app-shell"
import { Kbd } from "@/components/ui/kbd"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { kitConfig } from "@/kit.config"

import "./docs.css"

/** The showcase runs in the same shell it documents. */
export default async function DocsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const cookieStore = await cookies()
  const sidebarState = cookieStore.get("sidebar_state")?.value
  const defaultOpen = sidebarState === undefined ? true : sidebarState === "true"

  return (
    <AppShell
      product={kitConfig.productName}
      icon={kitConfig.icon}
      logo={kitConfig.logo}
      nav={DOCS_NAV}
      // A page of its own that is not in the sidebar.
      crumbs={{ matrix: "Table layout matrix" }}
      defaultOpen={defaultOpen}
      collapsible="offcanvas"
      // No icons, so no rail: on tablets the nav folds away entirely and the
      // top bar's toggle brings it back, so examples get the page's width.
      autoCollapse
      contained={false}
      commandPalette
      // ⌘K lazily fetches the docs search index on first open instead of
      // serializing every section + keyword into every docs page RSC payload.
      paletteIndexUrl="/docs-index.json"
      actions={
        <span className="hidden text-xs whitespace-nowrap text-muted-foreground sm:inline">
          <Kbd>D</Kbd> toggles dark mode
        </span>
      }
      footer={
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href="/demo" target="_blank" />}
              className="text-muted-foreground"
            >
              <ExternalLinkIcon aria-hidden />
              Workspace demo
              <span className="sr-only"> (opens in a new tab)</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      }
    >
      {children}
    </AppShell>
  )
}
