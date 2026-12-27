import type { Metadata } from "next"

import { Code } from "@/components/docs/code"
import {
  DesignRef,
  DOC_ROW,
  DocPage,
  DocSection,
  Rules,
} from "@/components/docs/doc"

export const metadata: Metadata = { title: "Motion" }

const ALLOWED = [
  {
    what: "Opening a page",
    how: "a thin line along the lower edge of the top bar: 150ms delay, then it fills and fades in 200ms",
    why: "Says that the press was heard while the next page is on its way. A quick one shows nothing.",
  },
  {
    what: "Slow route skeleton",
    how: "animate-skeleton-in on PageSkeleton: 150ms delay, then 150ms ease-out opacity",
    why: "Warm navigations (< 150ms) never strobe a skeleton; cold loads (>= 150ms) fade in smoothly without shifting layout.",
  },
  {
    what: "Menus, popovers, selects",
    how: "Base UI data-starting-style / data-ending-style: opacity + scale-95 + 6px slide, 100ms ease-out",
    why: "Shows where the popup came from and animates smoothly on both open and close.",
  },
  {
    what: "Dialogs and sheets",
    how: "fade + scale-[0.97] (dialog: 150ms in / 100ms out), slide from the edge (sheet: 250ms ease-drawer)",
    why: "Says the page underneath is waiting.",
  },
  {
    what: "Drawer",
    how: "slide from the edge + swipe follow (250ms ease-drawer; 0ms while swiping)",
    why: "Tracks direct drag physics and settles cleanly onto snap points or off-screen.",
  },
  {
    what: "Tooltip",
    how: "opacity + 4px slide (150ms in / 100ms out ease-out; instant when warm)",
    why: "Confirms an icon or shortcut label without flashing when moving across adjacent triggers.",
  },
  {
    what: "Toast",
    how: "transform + opacity + height, 200ms ease-out with stack expand and swipe dismiss",
    why: "Announces background results at the viewport edge and clears without disturbing page layout.",
  },
  {
    what: "Accordion and Collapsible",
    how: "panel height + opacity + chevron rotate, 200ms ease-out",
    why: "Shows disclosure opening in place instead of snapping surrounding content downward.",
  },
  {
    what: "Sidebar",
    how: "width + edge slide, 200ms ease-out (first fold instant via data-sidebar-instant)",
    why: "Keeps spatial orientation when collapsing to the icon rail or toggling off-canvas.",
  },
  {
    what: "BulkBar",
    how: "opacity + scale-[0.98] + 12px slide from below and symmetric exit, 200ms ease-drawer",
    why: "Draws the eye to where the actions appeared and clears smoothly when selection empties.",
  },
  {
    what: "Charts and value bars",
    how: "one-shot chart draw-in (400ms), chart tooltip (100ms), Progress / RankedList / ShareBar fill (300ms) ease-out",
    why: "Shows live value changes and first-paint series proportions without replaying on unrelated re-renders.",
  },
  {
    what: "Busy states",
    how: "Spinner, the Freshness icon, busy StatusBadges spin; indeterminate Progress sweeps",
    why: "Something is happening right now; it stops when it’s done.",
  },
  {
    what: "Tabs and Segmented",
    how: "Tabs: colour only, 100ms; Segmented: the chosen part slides, 150ms ease-out",
    why: "Tabs swap what is under them at once; a slide would come late. Segmented shows which way the choice went.",
  },
  {
    what: "Switches, checkboxes, sliders",
    how: "thumb and tick, 150ms ease-out",
    why: "The control answers the press it was given.",
  },
  {
    what: "Select Mode",
    how: "the rows' content glides aside and back, its checkbox with it, 200ms ease-drawer",
    why: "The names make room for the boxes instead of jumping.",
  },
  {
    what: "Notes and panels in place",
    how: "fade in, 150ms ease-out (a ChartDetail panel, the FormBar's hint, a copied tick)",
    why: "New text that comes into a page that is being read does not flash.",
  },
  {
    what: "Hover",
    how: "colour only, 150ms ease-out, on rows, buttons, links and fields",
    why: "Tells what can be pressed. Nothing grows, turns or slides under the pointer.",
  },
]

const LOADING_TIERS = [
  {
    tier: "Fast / warm (< 150ms)",
    behavior:
      "No skeleton painted; the page you left stays until the next one takes its place",
    why: "PageSkeleton is unseen for its first 150ms, so a short wait never flashes one. PageFrame keeps the page that was left in sight for that time, so the content area is never blank.",
  },
  {
    tier: "Cold / slow (≥ 150ms)",
    behavior:
      "Shape-matched PageSkeleton fades in (150ms ease-out); PageFrame holds a 500ms dwell (150ms reveal + 350ms steady) and 200ms cross-fade (LoadingGate: 450ms / 200ms; TableCore initial skeleton: 400ms dwell)",
    why: "Each route’s loading.tsx mirrors its real layout (list, detail, form + aside, or stats) so resolved content lands cleanly in place without flashing.",
  },
  {
    tier: "In-page update (filter / sort / poll)",
    behavior:
      "Mounted content stays, with aria-busy, and Freshness spins past 150ms. A table dims until the answer to a filter or a sort; a poll by itself dims nothing",
    why: "Never replaces live rows with skeletons once data is already on screen.",
  },
]

export default function MotionPage() {
  return (
    <DocPage
      title="Motion"
      lead="One entrance, and otherwise motion only answers something the operator did. A panel that moves on its own reads as busy, and busy reads as broken."
    >
      <DocSection
        id="allowed"
        title="What may move"
        description="This is the whole list. Anything else stays still."
      >
        <dl className="surface-divided">
          {ALLOWED.map((item) => (
            <div key={item.what} className={DOC_ROW}>
              <dt className="text-sm font-medium">{item.what}</dt>
              <dd className="grid gap-0.5 text-sm">
                <span className="font-mono text-xs">{item.how}</span>
                <span className="text-muted-foreground">{item.why}</span>
              </dd>
            </div>
          ))}
        </dl>
      </DocSection>

      <DocSection
        id="loading-tiers"
        title="Route loading thresholds"
        description="Warm navigations and cold loads need different motion: fast transitions swap crisply with zero skeleton flash, while slow loads reveal a shape-matched skeleton only after 150ms."
      >
        <dl className="surface-divided">
          {LOADING_TIERS.map((item) => (
            <div key={item.tier} className={DOC_ROW}>
              <dt className="text-sm font-medium">{item.tier}</dt>
              <dd className="grid gap-0.5 text-sm">
                <span className="font-mono text-xs">{item.behavior}</span>
                <span className="text-muted-foreground">{item.why}</span>
              </dd>
            </div>
          ))}
        </dl>
      </DocSection>

      <DocSection
        id="reduced"
        title="Reduced motion"
        description={
          <>
            Under <code>prefers-reduced-motion: reduce</code>,{" "}
            <code>app/kit.css</code> cuts decorative animations to 0.01ms, turns
            transitions off (no <code>transitionend</code> fires) and disables
            smooth scrolling globally while preserving{" "}
            <code>[data-slot=&quot;spinner&quot;]</code> and the 150ms{" "}
            <code>animation-delay</code> on <code>.animate-skeleton-in</code> so
            active loading indicators remain legible and fast navigations never
            flash skeletons.
          </>
        }
      >
        <Code
          lang="css"
          code={`/* app/kit.css */
@media (prefers-reduced-motion: reduce) {
  *:not([data-slot="spinner"]):not(.animate-spin):not(:-webkit-autofill),
  ::before,
  ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
  *:not(:-webkit-autofill),
  ::before,
  ::after {
    transition: none !important;
    scroll-behavior: auto !important;
  }
  [data-slot="progress-indicator"][data-indeterminate] {
    width: 40%;
    margin-inline: auto;
    transform: none;
    will-change: auto;
    animation: none;
    opacity: 0.65;
  }
}`}
        />
      </DocSection>

      <DocSection
        id="no-flicker"
        title="No flicker"
        description="Most unwanted motion isn’t an animation: it is the page changing under the reader after it appeared. These rules keep the first paint final."
      >
        <Rules
          items={[
            {
              rule: "The server and the browser agree on the time.",
              why: "Relative times are measured against the panel’s now (AshyProvider now, DEMO_NOW in the Workspace demo), never Date.now() during render. Otherwise “4m ago” changes to “5m ago” on hydration.",
            },
            {
              rule: "Browser-only values have a server snapshot.",
              why: "useSyncExternalStore with a getServerSnapshot (column choices, Freshness’s clock): the server and the first client paint use the default, then the stored value applies once.",
            },
            {
              rule: "The skeleton shows on the first load only.",
              why: "usePoll().initial is true until the first answer; a refresh keeps the data on screen and spins Freshness. useLive seeds the server’s payload so there is no skeleton at all.",
            },
            {
              rule: "Skeletons have the loaded page’s heights.",
              why: "PageSkeleton rows are the 44px row and rowHeight its content, so the table lands where the bars were. See Patterns › States.",
            },
            {
              rule: "A filter change keeps the old rows, marked busy.",
              why: "The list never blanks between two answers; aria-busy is set until the new page lands.",
            },
            {
              rule: "The sidebar’s first fold is instant.",
              why: "SidebarAutoCollapse folds at tablet width on mount without the width transition (data-sidebar-instant), so a page never opens with the nav sliding shut.",
            },
          ]}
        />
        <DesignRef section="§7 Required Screen States & Motion" />
      </DocSection>
    </DocPage>
  )
}
