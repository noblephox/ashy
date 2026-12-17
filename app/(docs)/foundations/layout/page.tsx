import type { Metadata } from "next"

import { DocPage, DocSection, Rules } from "@/components/docs/doc"
import { PreviewButton } from "@/components/docs/preview-only"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export const metadata: Metadata = { title: "Layout and shape" }

const RADII = [
  { name: "rounded-md", use: "chips inside controls, swatches" },
  { name: "rounded-lg", use: "buttons, inputs, menus (--radius)" },
  { name: "rounded-xl", use: "cards, tables, panels" },
  { name: "rounded-full", use: "badges, tags and filter pills" },
]

const SPACE = [
  { token: "gap-1.5 / 2", px: "6–8", use: "icon to label, badge groups, cards in a CardGrid/CardStack" },
  {
    token: "gap-3 / 4",
    px: "12–16",
    use: "fields in a form, cells in a stat grid",
  },
  { token: "gap-6", px: "24", use: "sections on a page (PAGE_CONTAINER)" },
]

export default function LayoutPage() {
  return (
    <DocPage
      title="Layout and shape"
      lead="A 4px grid, one content column, one scroller, borders instead of shadows, and two row heights."
    >
      <DocSection
        id="container"
        title="The page column"
        description={
          <>
            The sidebar is 16rem, or a 3rem icon rail when collapsed. Every
            panel page sits beside it in <code>PAGE_CONTAINER</code>:{" "}
            <code>max-w-[96rem]</code>, 16px padding on phones and 24px from{" "}
            <code>sm</code>, with 24px (<code>gap-6</code>) between sections.
            Forms and prose keep their own comfortable column width inside it.
          </>
        }
      >
        <div className="flex overflow-clip surface">
          <div
            data-sidebar-surface=""
            className="hidden w-32 shrink-0 flex-col gap-2 border-r bg-sidebar p-3 text-xs text-muted-foreground sm:flex">
            <div className="h-6 rounded bg-sidebar-accent" />
            sidebar · 16rem
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="h-3 rounded bg-track" />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex h-9 items-center border-b px-4 text-xs text-muted-foreground">
              top bar · 50px (--shell-bar-h) · toggle, section, actions
            </div>
            <div className="mx-auto grid max-w-md gap-2 px-4 py-6">
              <div className="h-6 w-40 rounded bg-track" />
              <div className="h-3 w-64 max-w-full rounded bg-track" />
              {/* A stat strip: a framed surface-divided, like the real one. */}
              <div className="mt-4 surface-divided grid-cols-4 rounded-lg">
                {[0, 1, 2, 3].map((index) => (
                  <div key={index} className="h-10" />
                ))}
              </div>
              <div className="mt-4 h-24 rounded-lg ring-1 ring-border" />
            </div>
          </div>
        </div>
      </DocSection>

      <DocSection
        id="spacing"
        title="Spacing"
        description="Tailwind’s 4px scale, with four steps doing almost all the work."
      >
        <ul className="surface-divided">
          {SPACE.map((item) => (
            <li
              key={item.token}
              className="grid grid-cols-[5.5rem_2.75rem_minmax(0,1fr)] items-center gap-3 bg-card px-4 py-3 text-sm sm:grid-cols-[7rem_3rem_minmax(0,1fr)] sm:gap-4"
            >
              <code className="font-mono text-xs">{item.token}</code>
              <span className="text-muted-foreground tabular-nums">
                {item.px}
              </span>
              <span className="break-words text-muted-foreground">
                {item.use}
              </span>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="surfaces"
        title="Surfaces"
        description={
          <>
            The page is <code>bg-background</code>. Grounded panels on it
            (cards, tables, stat strips, lists) are a <code>surface</code>:{" "}
            <code>bg-card</code>, a 1px ring in Light (fill step in Dark; nested
            cards inside another card, overlay, quiet block, or sidebar restore{" "}
            <code>--border</code> automatically), and <code>rounded-xl</code>.
            Floating overlays (menus, dialogs, popovers, toasts) sit a step
            higher on <code>bg-popover</code> with <code>shadow-popup</code> and
            explicit <code>border-popup-line</code> (solved to control-grade
            outline contrast against <code>--popover</code> across Crisp /
            Balanced / Soft in Light, Dark, and Night). Inside a surface, table
            header rows stay flush on the card (<code>bg-table-head</code>),
            footers use <code>bg-subtle</code>, quiet inset blocks use{" "}
            <code>bg-muted</code>, read-only fields &amp; code blocks use{" "}
            <code>bg-control-readonly</code>, overlay footers use{" "}
            <code>bg-overlay-band</code>, and hovered rows use{" "}
            <code>bg-table-hover</code>.
          </>
        }
      >
        <div className="grid gap-4 rounded-xl border border-dashed bg-background p-4 sm:grid-cols-2">
          <div className="grid gap-1 surface p-4">
            <code className="font-mono text-xs">surface</code>
            <span className="text-sm text-muted-foreground">
              Cards, table frames, panels
            </span>
          </div>
          <div className="surface-divided grid-cols-2">
            <div className="grid gap-1 p-4">
              <code className="font-mono text-xs">surface-divided</code>
              <span className="text-sm text-muted-foreground">Stat strips</span>
            </div>
            <div className="grid gap-1 p-4">
              <span className="text-xs text-muted-foreground">cell</span>
              <span className="text-sm">hairline gaps</span>
            </div>
          </div>
          <div className="overflow-clip surface sm:col-span-2">
            <div className="border-b bg-table-head px-4 py-2 text-xs text-muted-foreground">
              header row · bg-table-head (flush on card)
            </div>
            <div className="px-4 py-2 text-sm">row on the card background</div>
            <div className="border-t bg-table-hover px-4 py-2 text-sm">
              hovered row · bg-table-hover
            </div>
            <div className="border-t bg-subtle px-4 py-2 text-xs text-muted-foreground">
              footer band · bg-subtle
            </div>
          </div>
          <div className="grid content-start gap-2 surface p-4">
            <code className="font-mono text-xs">Sub-surface fills</code>
            <div className="grid gap-1.5 text-xs">
              <div className="rounded-md bg-muted px-2.5 py-1.5 text-foreground">
                <code>bg-muted</code> · inset quiet block
              </div>
              <div className="rounded-md border border-border bg-control-readonly px-2.5 py-1.5 text-foreground">
                <code>bg-control-readonly</code> · read-only field / code
              </div>
            </div>
          </div>
          <div className="grid content-start gap-2 rounded-xl border border-popup-line bg-popover bg-clip-border p-4 text-popover-foreground shadow-popup">
            <code className="font-mono text-xs">
              bg-popover · shadow-popup · border-popup-line
            </code>
            <div className="grid gap-1 surface p-3">
              <code className="font-mono text-xs">nested .surface</code>
              <span className="text-xs text-muted-foreground">
                Restores <code>--card-edge: var(--border)</code> in Dark &amp;
                Night
              </span>
            </div>
            <div className="rounded-md border border-border bg-overlay-band px-2.5 py-1.5 text-xs text-foreground">
              <code>bg-overlay-band</code> · overlay footer / side rail
            </div>
          </div>
        </div>
      </DocSection>

      <DocSection
        id="shape"
        title="Shape"
        description="The radius grows with the size of the thing. A button never has the same radius as the card it sits in."
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {RADII.map((item) => (
            <div key={item.name} className="grid gap-2">
              <div
                className={`${item.name} h-16 border-2 border-dashed border-border bg-muted`}
              />
              <code className="font-mono text-xs">{item.name}</code>
              <span className="text-xs text-muted-foreground">{item.use}</span>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection
        id="density"
        title="Controls and rows"
        description={
          <>
            Controls are <code>h-8</code> (32px) by default and <code>h-7</code>{" "}
            when small; one row of a filter bar or toolbar uses one height.
            Table rows are 44px (<code>--row-h</code>: one 24px line centred),
            and 36px under <code>table-dense</code> for tables inside cards,
            popovers and sheets. Icons are <code>size-4</code> in controls and{" "}
            <code>size-3.5</code> in badges and dense UI.
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <PreviewButton size="xs">xs · h-6</PreviewButton>
          <PreviewButton size="sm">sm · h-7</PreviewButton>
          <PreviewButton>default · h-8</PreviewButton>
          <PreviewButton size="lg">lg · h-9</PreviewButton>
        </div>
        {/* The real Table, so the geometry is the kit's: 44px regular rows
            under an h-9 head, 36px dense rows under an h-8 head, each row's
            1px border inside its height. Stacked, not side by side: the two
            frames have different heights by design (docs/DESIGN_GUIDELINES.md §5 Side by
            side). */}
        <div className="grid gap-4">
          {[
            {
              name: "Regular",
              dense: false,
              caption: (
                <>
                  Regular row · 44px · lists, the page’s own tables · head{" "}
                  <code className="font-mono">h-9</code>
                </>
              ),
            },
            {
              name: "Dense",
              dense: true,
              caption: (
                <>
                  <code className="font-mono">table-dense</code> · 36px ·
                  tables inside cards and sheets · head{" "}
                  <code className="font-mono">h-8</code>
                </>
              ),
            },
          ].map((row) => (
            <figure key={row.name} className="grid gap-2">
              <div className="overflow-clip surface">
                <Table
                  aria-label={`${row.name} rows`}
                  className={row.dense ? "table-dense" : undefined}
                >
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="text-right">Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[0, 1].map((index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <div className="h-6 w-32 rounded bg-track" />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {index ? "1,240" : "87"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <figcaption className="text-xs text-muted-foreground">
                {row.caption}
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          On touch screens, give primary actions{" "}
          <code className="font-mono text-xs">size=&quot;lg&quot;</code> and
          keep 8px between neighbours. Panels are desk tools first, but they
          still have to work on a phone during an incident.
        </p>
      </DocSection>

      <DocSection
        id="scrolling"
        title="One scroller"
        description={
          <>
            The page itself never scrolls. The shell is one screen tall and only{" "}
            <code>#main</code>, the content under the 50px (<code>--shell-bar-h</code>) top bar, scrolls. The
            shell boxes around it use <code>overflow-clip</code>, not{" "}
            <code>overflow-hidden</code>: a hidden box is still a scroll
            container, so a <code>#hash</code> jump used to scroll it too and
            push the top bar off screen. Sticky things (an aside, a FormBar, a
            BulkBar) stick to <code>#main</code>.
          </>
        }
      >
        <Rules
          items={[
            {
              rule: (
                <>
                  Anchored sections get <code>scroll-mt-*</code>.
                </>
              ),
              why: "A jumped-to heading lands below anything sticky above it: scroll-mt-4 under the bare top bar, scroll-mt-20 when a sticky save bar sits on top (settings below lg).",
            },
            {
              rule: (
                <>
                  Asides stick at <code>STICKY_TOP</code>.
                </>
              ),
              why: "One offset app-wide (lg:top-6, components/kit/layout.tsx): the gap between the columns, so a stuck aside has the same room on every side, and every aside and table of contents lines up.",
            },
            {
              rule: "Frames clip, they don’t scroll.",
              why: "A rounded frame that must cut its corners uses overflow-clip, so a sticky child inside it still sticks. Only a table that is wider than its frame scrolls sideways, in its own scroller.",
            },
            {
              rule: "A new page starts at the top.",
              why: "ShellScrollReset scrolls #main to the top on a new pathname; a search-param change (a filter) keeps the position.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
