import type { Metadata } from "next"
import { ArrowRightIcon } from "lucide-react"

import { Code, Source } from "@/components/docs/code"
import { DesignRef, DocPage, DocSection, Rules } from "@/components/docs/doc"
import { LinkButton } from "@/components/kit/link-button"
import { RowLink } from "@/components/kit/row-link"

export const metadata: Metadata = { title: "Screens" }

const SCREENS = [
  {
    href: "/demo",
    title: "Overview",
    pattern: "/patterns/dashboard",
    body: "Header with Freshness, a stat strip whose cells open filtered views, an attention queue, a time series, and ranked breakdowns.",
    sketch: [
      "▣ Ashy Fleet │ Ashy Fleet / Overview  ◐",
      "Overview              updated 4s ↻",
      "│ 48 │ 36 │ 5 │ 3 │",
      "Needs attention  [degraded] [failed]",
      "┌ Activity ────┐┌ Categories ┐",
      "└──────────────┘└────────────┘",
    ],
  },
  {
    href: "/demo/executions",
    title: "Executions",
    pattern: "/patterns/list-page",
    body: "Server-paged fleet execution ledger with severity, region, and source filters, Select Mode bulk actions, and multi-shard detail views.",
    sketch: [
      "Executions                         ↻",
      "[Search...] [Level ▾] [Region ▾]",
      "service        region  level    dur",
      "orders_api     US-EAST Critical 4m12s",
      "billing_worker EU-WEST Warning  1m08s",
      "1–20 of 160             ‹ Prev Next ›",
    ],
  },
  {
    href: "/demo/reports",
    title: "Reports",
    pattern: "/patterns/dashboard",
    body: "Multi-layer Operations Fleet reports hub with 14-day health strips, group rollups, and stream-level trend and baseline drilldowns.",
    sketch: [
      "Reports",
      "│ 24 streams │ 96.4% health │ 2 crit │",
      "Core Checkout   ▪▪▪▪▪▪▪▪▪▪▪▪▪▪ 98.2%",
      "Edge Gateways   ▪▪▪▪▪▪▪▪▪▪▪▪▫▪ 94.1%",
      "Top checks: Error rate · P95 latency",
    ],
  },
  {
    href: "/demo/groups",
    title: "Alert groups",
    pattern: "/patterns/list-page",
    body: "Scoped alert groups linked to inheritance policies, with Select Mode bulk pause/resume, re-evaluation triggers, and detail/edit routes.",
    sketch: [
      "Alert groups            [+ New group]",
      "[Search...] [Status ▾] [Region ▾]",
      "group          region  policy   state",
      "Core Checkout  US-EAST Strict   Active",
      "Batch Ingest   ALL     Default  Paused",
    ],
  },
  {
    href: "/demo/policies",
    title: "Policies",
    pattern: "/patterns/detail-page",
    body: "Hierarchical check-policy tree comparing inherited defaults against explicit per-check overrides with strict view/edit separation.",
    sketch: [
      "Policies",
      "Base Default (8 checks)",
      " ├─ Strict Tier-1 (3 overrides)",
      " └─ Batch Relaxed (2 overrides)",
      "Check          Mode    Warn   Crit",
    ],
  },
  {
    href: "/demo/schedules",
    title: "Schedules",
    pattern: "/patterns/data",
    body: "Tabbed schedule registry with a filterable client table, 7×24 UTC density heatmap, framed upcoming-starts list, and CSV export.",
    sketch: [
      "Schedules              [Export CSV]",
      "(Week)(Upcoming)(List)",
      "UTC  00 01 02 03 ... 22 23",
      "Mon  ░  ▒  ▓  █  ...  ▒  ░",
      "Tue  ░  ▒  ▓  ▓  ...  ░  ░",
    ],
  },
  {
    href: "/demo/stream",
    title: "Live stream",
    pattern: "/patterns/scale",
    body: "High-volume live telemetry feed: a paged DataTable with level and region filters and structured JSON payload inspection.",
    sketch: [
      "Live stream            1,200 events",
      "[Search...] [Severity ▾] [Region ▾]",
      "15:42:08  OK    US-EAST  orders_api",
      "15:42:04  WARN  EU-WEST  edge_gw",
      "15:41:59  ERR   AP-SOUTH ingest_job",
    ],
  },
  {
    href: "/demo/system",
    title: "System",
    pattern: "/patterns/list-page",
    body: "Two independent server-paged ListTables (engine events and operator audit log) on one page using prefixed URL state (ev_* and aud_*).",
    sketch: [
      "System",
      "│ Healthy │ 24 streams │ 6 policies │",
      "Engine events   [ev_q]  ‹ 1–10 / 120 ›",
      "Audit log      [aud_q]  ‹ 1–10 / 60  ›",
    ],
  },
  {
    href: "/demo/items",
    title: "List",
    pattern: "/patterns/list-page",
    body: "URL-synced filter bar with facet counts, a sortable table with paging, Columns menu, selection, and the sticky bulk action bar.",
    sketch: [
      "Items              ↻ [+ New item]",
      "(All 48)(Active 36)(Degraded 5)(Failed 3)",
      "[Search...] [Category ▾] [Owner ▾]",
      "☐ name          status   owner ...",
      "☐ catalog-sync  Active   core  ...",
      "1–15 of 48              ‹ Prev Next ›",
    ],
  },
  {
    href: "/demo/items/item-001",
    title: "Detail",
    pattern: "/patterns/detail-page",
    body: "Back link, mono identifier title with status badge, Pause/Resume and Edit actions, facts strip, history, and a sticky properties aside.",
    sketch: [
      "‹ Back to Items",
      "catalog-sync ⧉ [Active] pipeline",
      "                 [Edit][Pause] ⋯",
      "│ owner │ throughput │ latency │ ...",
      "Activity ...       ┌ Properties ┐",
      "History ...        └────────────┘",
    ],
  },
  {
    href: "/demo/items/new",
    title: "Create",
    pattern: "/patterns/create-edit",
    body: "Single column of fieldsets, blur validation, server 422 errors placed under their fields, sticky FormBar, and unsaved-changes leave guard.",
    sketch: [
      "‹ All items",
      "New item",
      "Identity  Name [billing-export]",
      "Details   Category [Pipeline ▾]",
      "────────────────────────────────",
      "2 fields to fix  [Cancel][Create]",
    ],
  },
  {
    href: "/demo/items/item-001/edit",
    title: "Edit",
    pattern: "/patterns/create-edit",
    body: "The same form preloaded with the item’s current values. Save stays outline and disabled until something changes.",
    sketch: [
      "‹ Back to catalog-sync",
      "Edit catalog-sync",
      "Category [Pipeline ▾] Owner [core ▾]",
      "Notes [Nightly catalog sync job]",
      "────────────────────────────────",
      "No changes.        [Cancel][Save]",
    ],
  },
  {
    href: "/demo/settings",
    title: "Settings",
    pattern: "/patterns/settings",
    body: "Grouped cards of setting rows, a sticky summary aside showing old → new diffs, a review confirmation dialog, and per-row 422 errors.",
    sketch: [
      "Settings",
      "┌ Fleet ───────────┐┌ Save ─────┐",
      "│ poll    [30] s   ││ 2 changes │",
      "│ retain  [14] d   ││ 30 → 15   │",
      "└──────────────────┘│ [Review]  │",
      "┌ Alerts ──────────┐└───────────┘",
    ],
  },
  {
    href: "/demo/items/does-not-exist",
    title: "Not found",
    pattern: "/patterns/states",
    body: "A missing item on a detail route triggers notFound() and renders the route group’s not-found.tsx with a clear way back.",
    sketch: [
      "",
      "              ⊘",
      "       Item not found",
      "  The requested fleet item",
      "  does not exist or was removed.",
      "        [Back to items]",
    ],
  },
]

export default function LayoutsPage() {
  return (
    <DocPage
      title="Screens"
      lead={
        <p>
          The built-in <span className="font-mono text-sm">Ashy Fleet</span>{" "}
          Operations Fleet showcase demonstrates a complete internal operations
          panel: overview, executions, multi-layer reports, alert groups,
          inheritance policies, schedules with a 7×24 UTC heatmap, live
          telemetry streaming, multi-table system logs, item CRUD, and grouped
          settings. Every screen is built strictly from the kit against an
          in-memory mock store in{" "}
          <code className="font-mono text-sm">app/demo</code>.
        </p>
      }
    >
      <DocSection
        id="screens"
        title="The screens"
        description="Open any screen, resize the window, switch themes, tab through controls, or press ⌘K. Each card links to the pattern page explaining how it is built."
      >
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {SCREENS.map((screen) => (
            <li
              key={screen.href}
              // A column whose body takes the spare height, so the href and the
              // "How it’s built" footer sit at the bottom of every card in a row.
              className="flex h-full min-w-0 flex-col overflow-clip surface"
            >
              <div className="group row-host flex flex-1 min-w-0 flex-col gap-3 p-4">
              <RowLink
                href={screen.href}
                label={`Open the ${screen.title} screen`}
              />
              <pre
                aria-hidden
                className="overflow-x-auto rounded-lg border border-border bg-background p-3 font-mono text-[0.65rem] leading-snug text-muted-foreground"
              >
                {screen.sketch.join("\n")}
              </pre>
              <span className="flex items-center justify-between gap-2 font-medium">
                <span>{screen.title}</span>
                <ArrowRightIcon
                  className="size-4 text-muted-foreground group-hover:text-foreground"
                  aria-hidden
                />
              </span>
              <span className="flex-1 text-sm text-muted-foreground">
                {screen.body}
              </span>
              <span className="text-xs text-muted-foreground">
                <span className="font-mono">{screen.href}</span>
              </span>
              <LinkButton
                href={screen.pattern}
                variant="ghost"
                size="xs"
                className="-ml-2 w-fit"
              >
                How it’s built
              </LinkButton>
              </div>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="shell"
        title="The shell"
        description={
          <>
            <code>AppShell</code> wraps the shadcn Sidebar: the product mark on
            top, grouped nav with attention badges, and the operator at the
            foot. A slim top bar holds the sidebar toggle, breadcrumb (Ashy
            Fleet / Items / New item), the ⌘K palette trigger, notifications
            bell, and theme switcher. It collapses to an icon rail (⌘B) and
            becomes a sheet on phones. Only the content under the top bar
            scrolls.
          </>
        }
      >
        <Source file="app/demo/(ashy)/layout.tsx" />
      </DocSection>

      <DocSection id="routes" title="Route layout">
        <Code
          lang="bash"
          code={`app/
  layout.tsx                     fonts, ThemeProvider, TooltipProvider, Toaster
  not-found.tsx
  api/[...path]/route.ts         forwards /api/* to BACKEND_URL
  healthz/route.ts               container health check
  demo/(ashy)/                   Operations Fleet showcase
    layout.tsx                   <AshyProvider> + <AppShell>
    loading.tsx                  <PageSkeleton> shaped like the overview
    error.tsx                    <ErrorState> + refresh/reset
    not-found.tsx                <EmptyState> + NotFoundCrumb
    page.tsx                     overview (Server Component)
    executions/page.tsx          server-paged fleet execution ledger
    reports/page.tsx             multi-layer fleet reports hub → group → stream
    groups/page.tsx              alert groups list, detail, create & edit
    policies/page.tsx            policy inheritance tree & check overrides
    schedules/page.tsx           schedules list, 7×24 UTC heatmap & CSV export
    stream/page.tsx              live telemetry stream (paged DataTable)
    system/page.tsx              dual independent server-paged tables (ev_* / aud_*)
    items/page.tsx               list: initial server fetch → client view
    items/new/page.tsx           create form
    items/[id]/page.tsx          detail page
    items/[id]/edit/page.tsx     edit form
    rules/page.tsx               client-paged rules, a row opens its Dialog
    activity/page.tsx            audit log stream with detail inspection
    settings/page.tsx            grouped settings`}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Group the sidebar, and keep it to about eight links.",
              why: "Separate what the operator monitors and manages (Monitoring, Fleet & Policies, Automation) from how the panel is configured (Ashy). A panel that needs a deep tree is two panels.",
            },
            {
              rule: "Sidebar links are sections, never actions or sub-pages.",
              why: "“New item” lives at /items/new, reached from the primary button on the Items list. Items stays active and the breadcrumb shows the path.",
            },
            {
              rule: "Badges in the sidebar are counts that need action.",
              why: "Degraded or failed items that need attention. Never totals: “48 items” is a stat, not a sidebar badge.",
            },
            {
              rule: "Every page starts with a PageHeader.",
              why: "Title, optional live context (only when non-obvious), and actions on the right. A detail page adds Back, a mono identifier title, and status metadata beside the heading.",
            },
            {
              rule: "Every route group has loading, error, and not-found.",
              why: "Shaped like the page they stand in for, so nothing jumps when the real content arrives.",
            },
          ]}
        />
        <DesignRef section="§2 Layout, Surfaces & Spacing" />
      </DocSection>
    </DocPage>
  )
}
