import type { Metadata } from "next"
import { ArrowRightIcon } from "lucide-react"

import { Code, Source } from "@/components/docs/code"
import { DesignRef, DocPage, DocSection, Rules } from "@/components/docs/doc"
import { CardGrid } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { RowLink } from "@/components/kit/row-link"

export const metadata: Metadata = { title: "Screens" }

const SCREENS = [
  {
    href: "/demo",
    title: "Overview",
    pattern: "/patterns/dashboard",
    body: "KPI card grid with sparklines, operational KpiStrip, a 2:1 SplitRow of request throughput and category donut, then an attention CappedList.",
    sketch: [
      "▣ Demo │ Demo / Overview             ◐",
      "Overview                   [+ New item]",
      "┌ Items ┐┌ Attn ┐┌ Req/m ┐┌ Err/m ┐",
      "│Rules│Alerts│Runtime│CPU│Mem│Queue│",
      "┌ Throughput (24h) ────┐┌ Category ┐",
      "Needs attention  [Failed] [Degraded]",
    ],
  },
  {
    href: "/demo/executions",
    title: "Executions",
    pattern: "/patterns/list-page",
    body: "Server-paged fleet execution ledger with structured QueryFilters rules across 11 fields (service, level, region, group, check, source, records, duration, error rate, fired time, unacknowledged), row selection bulk actions, and multi-partition detail views.",
    sketch: [
      "Executions",
      "[Level = Critical ×] [+ Filter]",
      "Service         Level    Region   Dur",
      "orders_api      Critical US-EAST  4m12s",
      "billing_job     Warning  EU-WEST  1m08s",
      "          ‹ 1–20 of 160 ›    20 / page",
    ],
  },
  {
    href: "/demo/reports",
    title: "Reports",
    pattern: "/patterns/dashboard",
    body: "Multi-layer fleet reports hub (KPI cards, level donut, top firing checks, group health rows) drilling into 30-day health calendar group and stream reports.",
    sketch: [
      "Reports",
      "┌ Streams ┐┌ Crit ┐┌ Warn ┐┌ Health ┐",
      "┌ By level ────┐┌ Top checks ───────┐",
      "Group health",
      "EU Payments   ███████░░  94.2%",
      "US Checkout   ████████░  98.1%",
    ],
  },
  {
    href: "/demo/groups",
    title: "Alert groups",
    pattern: "/patterns/list-page",
    body: "CardList of LinkCards with URL-synced search, status and region filters, sort and pager; each card opens its detail view with pause/resume, re-evaluate, and edit routes.",
    sketch: [
      "Alert groups              [+ New group]",
      "[Search] [Status ▾] [Region ▾] [Sort ▾]",
      "┌ EU Payments ───┐┌ US Checkout ────┐",
      "│ [Active] EU    ││ [Active] US     │",
      "│ 94.2% · 12 str ││ 98.1% · 18 str  │",
      "└────────────────┘└─────────────────┘",
    ],
  },
  {
    href: "/demo/policies",
    title: "Policies",
    pattern: "/patterns/detail-page",
    body: "Hierarchical check-policy TreeList comparing inherited defaults against explicit per-check overrides on each policy’s detail page.",
    sketch: [
      "Policies",
      "[Search policies...]",
      "Base Default (12 checks)",
      " ├─ Strict Tier-1 (3 overrides)",
      " └─ Batch Relaxed (2 overrides)",
      "Check          Mode    Warn   Crit",
    ],
  },
  {
    href: "/demo/schedules",
    title: "Schedules",
    pattern: "/patterns/data",
    body: "Tabbed schedule registry: filters, a 7×24 UTC density heatmap with its KpiStrip (Week), a sortable client DataTable (List), and CSV export.",
    sketch: [
      "Schedules                 [Export CSV]",
      "(Week)(List)",
      "[Search...] [Status ▾] [Region ▾]",
      "UTC  00 01 02 03 ... 22 23",
      "Mon  ░  ▒  ▓  █  ...  ▒  ░",
      "│ 65 active │ 359/wk │ 01:00 │ Max 3 │",
    ],
  },
  {
    href: "/demo/stream",
    title: "Live stream",
    pattern: "/patterns/scale",
    body: "Live telemetry feed pairing a live rate strip, filtered DataTable, and a sticky MainAside inspector for structured JSON payloads.",
    sketch: [
      "Live stream                   [Pause]",
      "│ 46 of 200 │ 57 ms │ 17 critical     │",
      "[Search...] [Level ▾] [Region ▾]",
      "Normal    ledger_sync ┌ Payload ────┐",
      "Warning   edge_gw     │ { ... }     │",
      "Critical  ingest_job  └─────────────┘",
    ],
  },
  {
    href: "/demo/system",
    title: "System",
    pattern: "/patterns/list-page",
    body: "Engine health KpiStrip, then tabbed server-paged ListTables (engine events and audit log) using prefixed URL state (ev_* and aud_*).",
    sketch: [
      "System",
      "│ Degraded │ 36 str │ 9 pol │ 60 aud │",
      "(Engine events)(Operator audit log)",
      "[Search...] [Level ▾] [Region ▾]",
    ],
  },
  {
    href: "/demo/items",
    title: "Items",
    pattern: "/patterns/list-page",
    body: "URL-synced FilterBar with facet counts, server-paged ListTable with numbered Pager and PageSizeSelect, Columns menu, row selection, and the floating BulkBar.",
    sketch: [
      "Items                      [+ New item]",
      "[Search...] [Status ▾] [Category ▾] ...",
      "Name            Status   Owner    ...",
      "catalog-sync    Active   core     ...",
      "invoice-job     Failed   billing  ...",
      "          ‹ 1–20 of 48 ›     20 / page",
    ],
  },
  {
    href: "/demo/items/item-001",
    title: "Detail",
    pattern: "/patterns/detail-page",
    body: 'Back link, mono title with its copy button and status badge, Pause/Delete/Edit actions, Facts strip, and a calm non-sticky MainAside (width="md") with Metadata.',
    sketch: [
      "‹ Items",
      "catalog-sync ⧉ [Active] sync",
      "               [Pause][Delete][Edit]",
      "│ throughput │ latency │ errors │ upd │",
      "┌ General / Runtime ──┐┌ Metadata ──┐",
      "└─────────────────────┘└────────────┘",
    ],
  },
  {
    href: "/demo/items/new",
    title: "Create",
    pattern: "/patterns/create-edit",
    body: "Full-width two-column FormGrid of FormCards, validation on submit, #shell-foot FormBar, and unsaved-changes leave guard.",
    sketch: [
      "‹ Items",
      "New item",
      "┌ General ─────────┐┌ Runtime ──────┐",
      "│ Name [billing]   ││ Workers [4]   │",
      "└──────────────────┘└───────────────┘",
      "2 fields to fix       [Cancel][Create]",
    ],
  },
  {
    href: "/demo/items/item-001/edit",
    title: "Edit",
    pattern: "/patterns/create-edit",
    body: "The same two-column FormGrid preloaded with current values, per-field “Was ...” undo notes, and a #shell-foot FormBar disabled until dirty.",
    sketch: [
      "‹ catalog-sync",
      "Edit catalog-sync",
      "┌ General ─────────┐┌ Runtime ──────┐",
      "│ Owner [core ▾]   ││ Timeout [3000]│",
      "└──────────────────┘└───────────────┘",
      "No changes yet        [Cancel][Save]",
    ],
  },
  {
    href: "/demo/rules",
    title: "Rules",
    pattern: "/patterns/list-page",
    body: "Client-paged rules DataTable with filter facets, bulk mute/enable/delete, and a modal Dialog editor showing read-only definitions above the form.",
    sketch: [
      "Rules                      [+ New rule]",
      "[Search...] [Status ▾] [Trigger ▾]",
      "Rule                      Matches    ",
      "high-error-page [threshold]    18  ...",
      "slow-checkout   [anomaly]       6  ...",
    ],
  },
  {
    href: "/demo/activity",
    title: "Activity",
    pattern: "/patterns/list-page",
    body: "Server-paged workspace audit log ListTable with five URL-synced filters (scope, level, actor, date range, high impact) and a record inspection Dialog.",
    sketch: [
      "Activity",
      "[Search] [Scope ▾] [Level ▾] [Actor ▾]",
      "Event          Level     Actor   Time",
      "Updated item   Info      elena  11:56",
      "Rule fired     Critical  system 11:42",
    ],
  },
  {
    href: "/demo/settings",
    title: "Settings",
    pattern: "/patterns/settings",
    body: "Full-width two-column FormGrid of grouped FormCards, per-field “Was ...” undo notes, #shell-foot FormBar, and a review confirmation dialog before saving.",
    sketch: [
      "Settings",
      "┌ General ─────────┐┌ Alerts ───────┐",
      "│ Refresh [30] s   ││ Webhook [on]  │",
      "└──────────────────┘└───────────────┘",
      "┌ Scheduling ──────┐┌ Maintenance ──┐",
      "2 changes             [Discard][Save]",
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
          The built-in <span className="font-mono text-sm">Demo</span>{" "}
          (Operations Fleet) showcase demonstrates a complete internal
          operations panel: overview, executions, multi-layer reports, alert
          groups, inheritance policies, schedules with a 7×24 UTC heatmap, live
          telemetry streaming, multi-table system logs, item CRUD, routing
          rules, activity audit logs, and grouped settings. Every screen is
          built strictly from the kit against an in-memory mock store in{" "}
          <code className="font-mono text-sm">app/demo</code>.
        </p>
      }
    >
      <DocSection
        id="screens"
        title="The screens"
        description="Open any screen, resize the window, switch themes, tab through controls, or press ⌘K. Each card links to the pattern page explaining how it is built."
      >
        <CardGrid cols={2} density="entries">
          {SCREENS.map((screen) => (
            <article
              key={screen.href}
              // A column whose body takes the spare height, so the href and the
              // "How it’s built" footer sit at the bottom of every card in a row.
              className="flex h-full min-w-0 flex-col overflow-clip surface"
            >
              <div className="group row-host flex min-w-0 flex-1 flex-col gap-3 p-(--surface-pad)">
                <RowLink
                  href={screen.href}
                  label={`Open the ${screen.title} screen`}
                />
                <pre
                  aria-hidden
                  className="overflow-x-auto rounded-lg border border-border bg-background p-3 font-mono text-xs leading-snug text-muted-foreground"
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
                  <span className="font-mono" translate="no">
                    {screen.href}
                  </span>
                </span>
                <LinkButton
                  href={screen.pattern}
                  variant="ghost"
                  className="-ml-2.5 w-fit"
                >
                  How it’s built
                </LinkButton>
              </div>
            </article>
          ))}
        </CardGrid>
      </DocSection>

      <DocSection
        id="shell"
        title="The shell"
        description={
          <>
            <code>AppShell</code> wraps the shadcn Sidebar: the product mark on
            top, grouped nav with attention badges, and the operator at the
            foot. A slim top bar holds the sidebar toggle, breadcrumb (Fleet
            &amp; policies / Items / New), the ⌘K palette trigger, notifications
            bell, and theme switcher. It auto-folds to an icon rail below 1280px
            (⌘B) and becomes a sheet on phones. Only the content under the top
            bar scrolls. What the layout reads for the bell and the badges goes
            through <code>orNull</code>: when one fails, the panel stays, the
            badge is left out and the bell offers Retry.
          </>
        }
      >
        <Source file="app/demo/(ashy)/layout.tsx" />
      </DocSection>

      <DocSection id="routes" title="Route layout">
        <Code
          lang="bash"
          code={`app/
  layout.tsx                         fonts, ThemeProvider, TooltipProvider, Toaster
  not-found.tsx
  api/[...path]/route.ts             forwards /api/* to BACKEND_URL
  login/page.tsx                     built-in <LoginScreen> route (AUTH_MODE=proxy / SSO)
  healthz/route.ts                   container health check
  demo/(ashy)/                       Operations Fleet showcase
    layout.tsx                       <AshyProvider> + <AppShell>
    loading.tsx                      <PageSkeleton variant="title" /> neutral fallback
    error.tsx                        <ErrorState> + refresh/reset
    not-found.tsx                    <EmptyState> + NotFoundCrumb (+ nested not-found.tsx in executions/, groups/, items/, policies/, reports/)
    [...rest]/page.tsx               unmatched demo paths -> notFound()
    (overview)/page.tsx              overview (Server Component)
    (overview)/loading.tsx           overview-shaped skeleton
    executions/(list)/page.tsx       server-paged fleet execution ledger (+ loading.tsx)
    executions/[region]/[key]/       execution detail & partition breakdown (+ loading.tsx)
    reports/(list)/page.tsx          fleet reports hub (+ loading.tsx)
    reports/groups/[id]/             30-day group health report (+ loading.tsx)
    reports/streams/[id]/            stream trend & baseline drilldown (+ loading.tsx)
    groups/(list)/page.tsx           alert groups CardList (+ loading.tsx)
    groups/new, [id], [id]/edit      group create, detail & edit (+ loading.tsx)
    policies/(list)/page.tsx         policy inheritance tree (+ loading.tsx)
    policies/[id]/                   effective checks & override dialog (+ loading.tsx)
    schedules/page.tsx               week heatmap & schedules list (+ loading.tsx)
    stream/page.tsx                  live telemetry stream + MainAside (+ loading.tsx)
    system/page.tsx                  tabbed server-paged logs (ev_* / aud_*) (+ loading.tsx)
    items/(list)/page.tsx            server-paged items ListTable (+ loading.tsx)
    items/new, [id], [id]/edit       item create, detail & edit (+ loading.tsx)
    rules/page.tsx                   client-paged rules DataTable + Dialog editor (+ loading.tsx)
    activity/page.tsx                server-paged audit log ListTable + inspection Dialog (+ loading.tsx)
    settings/page.tsx                2-column FormGrid settings + FormBar (+ loading.tsx)`}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Group the sidebar, and keep it to about eight links.",
              why: "Separate what the operator monitors and manages (Monitoring, Fleet & policies, Automation) from how the panel is configured (Ashy). A panel that needs a deep tree is two panels.",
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
