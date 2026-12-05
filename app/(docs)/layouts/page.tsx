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
      "▣ Workspace │ Workspace / Overview  ◐",
      "Overview              updated 4s ↻",
      "│ 48 │ 36 │ 5 │ 3 │",
      "Needs attention  [degraded] [failed]",
      "┌ Activity ────┐┌ Categories ┐",
      "└──────────────┘└────────────┘",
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
      "[Search…] [Category ▾] [Owner ▾]",
      "☐ name          status   owner …",
      "☐ catalog-sync  Active   core  …",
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
      "│ owner │ throughput │ latency │ …",
      "Activity …       ┌ Properties ┐",
      "History …        └────────────┘",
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
      "┌ Workspace ───────┐┌ Save ─────┐",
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
      "  The requested workspace item",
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
          The built-in <span className="font-mono text-sm">Workspace</span> demo
          shows a complete internal operations panel: an overview, filterable
          items list, item detail, create and edit forms, and grouped settings.
          Every screen is built strictly from the kit against an in-memory mock
          store in <code className="font-mono text-sm">app/demo</code>.
        </p>
      }
    >
      <DocSection
        id="screens"
        title="The screens"
        description="Open any screen, resize the window, switch themes, tab through controls, or press ⌘K. Each card links to the pattern page explaining how it is built."
      >
        <ul className="grid gap-4 sm:grid-cols-2">
          {SCREENS.map((screen) => (
            <li
              key={screen.href}
              // A column whose body takes the spare height, so the href and the
              // "How it’s built" footer sit at the bottom of every card in a row.
              className="group row-host flex h-full flex-col gap-3 surface p-4"
            >
              <RowLink
                href={screen.href}
                label={`Open the ${screen.title} screen`}
              />
              <pre
                aria-hidden
                className="overflow-x-auto rounded-lg bg-muted/50 p-3 font-mono text-[0.65rem] leading-snug text-muted-foreground"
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
            foot. A slim top bar holds the sidebar toggle, breadcrumb (Workspace
            / Items / New item), the ⌘K palette trigger, notifications bell, and
            theme switcher. It collapses to an icon rail (⌘B) and becomes a
            sheet on phones. Only the content under the top bar scrolls.
          </>
        }
      >
        <Source file="app/demo/(panel)/layout.tsx" />
      </DocSection>

      <DocSection id="routes" title="Route layout">
        <Code
          lang="bash"
          code={`app/
  layout.tsx                 fonts, ThemeProvider, TooltipProvider, Toaster
  not-found.tsx
  api/[...path]/route.ts     forwards /api/* to BACKEND_URL
  healthz/route.ts           container health check
  demo/(panel)/
    layout.tsx               <PanelProvider> + <AppShell>
    loading.tsx              <PageSkeleton> shaped like the overview
    error.tsx                <ErrorState> + refresh/reset
    not-found.tsx            <EmptyState> + NotFoundCrumb
    page.tsx                 overview (Server Component)
    items/page.tsx           list: initial server fetch → client view
    items/new/page.tsx       create form
    items/[id]/page.tsx      detail page
    items/[id]/edit/page.tsx edit form
    settings/page.tsx        grouped settings`}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Group the sidebar, and keep it to about eight links.",
              why: "Separate what the operator manages (Workspace) from how the panel is configured (Panel). A panel that needs a deep tree is two panels.",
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
