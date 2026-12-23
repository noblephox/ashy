import { Fragment } from "react"
import type { Metadata } from "next"

import { DocPage, DocSection, Rules } from "@/components/docs/doc"
import { PreviewButton } from "@/components/docs/preview-only"
import { FormGrid } from "@/components/kit/form-layout"
import { CardGrid, CardStack, MainAside } from "@/components/kit/layout"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { KpiCard, KpiCardGrid } from "@/components/widgets/kpi-card"

export const metadata: Metadata = { title: "Layout and shape" }

const RADII = [
  { name: "rounded-md", use: "24px controls inside fields and tables, chips" },
  { name: "rounded-lg", use: "every control from 28px up, days and menu rows (--radius)" },
  { name: "rounded-xl", use: "cards, tables, panels" },
  { name: "rounded-full", use: "badges, tags, status pills" },
]

const SPACING_TIERS = [
  {
    tier: "Hairlines",
    token: "gap-px / surface-divided",
    desktop: "1px",
    phone: "1px",
    use: "Cells in stat strips (Facts, StatGrid, KpiStrip) and divided lists.",
  },
  {
    tier: "Attached & entries",
    token: 'gap-2 / density="entries"',
    desktop: "8px",
    phone: "8px",
    use: "Filter bar over table, tabs over panel, icon/action pairs, and collection entry cards (LinkCard grids).",
  },
  {
    tier: "Card blocks",
    token: "gap-(--card-gap)",
    desktop: "12px",
    phone: "8px",
    use: "Infographic, status, chart, form, and detail cards (CardGrid, CardStack, SplitRow, MainAside, FormGrid).",
  },
  {
    tier: "Page blocks",
    token: "gap-6 (PAGE_CONTAINER)",
    desktop: "24px",
    phone: "16px",
    use: "Top-level blocks inside PageFrame: header, card blocks, titled sections, and tables.",
  },
]

const PADDING_TIERS = [
  {
    tier: "Page & shell",
    token: "--page-px",
    desktop: "24px",
    phone: "16px",
    use: "PAGE_CONTAINER and FormBar inner band (scrollbar-compensated); AppShell top bar uses px-3 (12px).",
  },
  {
    tier: "Card & overlay body",
    token: "--card-spacing / --overlay-px",
    desktop: "16px (sm: 12px)",
    phone: "12px",
    use: "Card, ChartCard, FormCard, DialogBody, SheetBody, DrawerBody, and full ErrorState.",
  },
  {
    tier: "Divided strips & footers",
    token: "--strip-px / --strip-py",
    desktop: "16x12px",
    phone: "12x12px",
    use: "Facts (7-8 in one row: 12px sides, 16px at the two ends), StatGrid, KpiStrip, LinkCard, Alert, Toast (16x12px on phones too), and overlay headers and footers.",
  },
  {
    tier: "Popover & code",
    token: "--popover-pad",
    desktop: "12px (sm: 10px)",
    phone: "12px (sm: 10px)",
    use: "PopoverContent (8px compact, 4px menu), CodeBlock, ErrorBlock, and DialogError (12x8px).",
  },
  {
    tier: "Menu & control",
    token: "px-2.5 / px-2 py-1.5 / p-1",
    desktop: "10 / 8 / 4px",
    phone: "10 / 8 / 4px",
    use: "Inputs, selects, DateField, Button (lg: 12px, xs: 8px), menu shells (4px), and menu items (8x6px).",
  },
  {
    tier: "Inline pills & tags",
    token: "--pill-px",
    desktop: "8px (10px regular)",
    phone: "8px (10px regular)",
    use: "Badge, StatusBadge, Delta, and Tag share --pill-px (dashed Tag uses 0px); step up to regular (10px) inside the 14 regular header, meta, and bar containers.",
  },
]

/** Breaks only after a " / ", never inside a token. */
function TokenParts({ text }: { text: string }) {
  const parts = text.split(" / ")
  return parts.map((part, i) => (
    <Fragment key={part}>
      <span className="whitespace-nowrap">
        {i < parts.length - 1 ? `${part} /` : part}
      </span>{" "}
    </Fragment>
  ))
}

/** A size, with its bracketed variant on a line of its own. */
function Size({ text }: { text: string }) {
  const [size, variant] = text.split(/ (?=\()/)
  return (
    <>
      {size}
      {variant ? <span className="block">{variant}</span> : null}
    </>
  )
}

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
            The sidebar is 16rem, auto-folding to a 3rem icon rail between
            768px and 1279px (and an off-canvas sheet below 768px). Every panel
            page sits beside it in <code>PAGE_CONTAINER</code>:{" "}
            <code>max-w-[96rem]</code>, 16px margins on phones (<code>p-4</code>
            ) and 24px from <code>sm</code> (<code>sm:p-6</code>, counting the
            scrollbar lane so edges align), with <code>gap-6</code> between
            page blocks (24px desktop, 16px on phones) and{" "}
            <code>*:min-w-0</code>. Forms and settings fill the same column in a
            two-column <code>FormGrid</code> (splitting at <code>52rem</code> of{" "}
            <code>@container/form</code>).
          </>
        }
      >
        <div className="flex overflow-clip surface">
          <div
            data-sidebar-surface=""
            className="hidden w-32 shrink-0 flex-col gap-2 border-r bg-sidebar p-3 text-xs text-muted-foreground sm:flex"
          >
            <div className="h-6 rounded bg-sidebar-accent" />
            sidebar · 16rem
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="h-3 rounded bg-track" />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex h-(--shell-bar-h) items-center border-b px-3 text-xs text-muted-foreground">
              top bar · 50px (--shell-bar-h) · px-3 (12px) · toggle, breadcrumb, actions
            </div>
            <div className="p-4 sm:p-6">
              <CardStack>
                <KpiCardGrid>
                  <KpiCard label="Items" value="48" caption="36 active" />
                  <KpiCard label="Attention" value="5" caption="2 failed" />
                </KpiCardGrid>
                <MainAside
                  width="half"
                  label="Layout preview aside"
                  aside={
                    <Card>
                      <CardContent className="text-xs text-muted-foreground">
                        MainAside · width=&quot;half&quot; from 56rem
                      </CardContent>
                    </Card>
                  }
                >
                  <Card>
                    <CardContent className="text-xs text-muted-foreground">
                      Main column · PAGE_CONTAINER (max-w-96rem)
                    </CardContent>
                  </Card>
                </MainAside>
              </CardStack>
            </div>
          </div>
        </div>
      </DocSection>

      <DocSection
        id="spacing"
        title="Spacing"
        description="Four spacing tiers govern the whole kit so hairlines, attached controls, card blocks, and page sections never blend into one another."
      >
        <div className="overflow-clip surface">
          <Table aria-label="Spacing tiers">
            <TableHeader>
              <TableRow>
                <TableHead>Tier</TableHead>
                <TableHead>Token / Primitive</TableHead>
                <TableHead className="text-right">Desktop</TableHead>
                <TableHead className="text-right">Phone</TableHead>
                <TableHead>Where it applies</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {SPACING_TIERS.map((item) => (
                <TableRow key={item.tier} data-multiline="">
                  <TableCell className="font-medium whitespace-nowrap">
                    {item.tier}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <code className="font-mono text-xs">{item.token}</code>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {item.desktop}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {item.phone}
                  </TableCell>
                  <TableCell className="min-w-56 whitespace-normal text-muted-foreground">
                    {item.use}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <CardStack>
          <CardGrid cols={2} min="16rem">
            <Card>
              <CardContent className="grid gap-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  CardGrid &amp; CardStack
                </span>
                <span>
                  12px desktop / 8px phone (<code>--card-gap</code>) for
                  infographic, chart, status, and detail cards.
                </span>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="grid gap-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  Entry grids (<code>density=&quot;entries&quot;</code>)
                </span>
                <span>
                  8px gap for collection entry cards (<code>LinkCard</code>{" "}
                  grids) so scannable item records stay compact.
                </span>
              </CardContent>
            </Card>
          </CardGrid>

          <FormGrid
            left={
              <Card>
                <CardContent className="grid gap-1 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">
                    FormGrid · left column
                  </span>
                  <span>
                    Full-width 2-column form cards from <code>52rem</code> of{" "}
                    <code>@container/form</code>.
                  </span>
                </CardContent>
              </Card>
            }
            right={
              <Card>
                <CardContent className="grid gap-1 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">
                    FormGrid · right column
                  </span>
                  <span>
                    Balanced beside left at <code>--card-gap</code>; stacks
                    below <code>52rem</code>.
                  </span>
                </CardContent>
              </Card>
            }
          />
        </CardStack>
      </DocSection>

      <DocSection
        id="padding"
        title="Internal padding"
        description="Six internal padding tiers pair with the 4-tier gap scale so pages, cards, divided strips, popovers, controls, and pills share one tokenized rhythm."
      >
        <div className="overflow-clip surface">
          <Table aria-label="Internal padding tiers">
            <TableHeader>
              <TableRow>
                <TableHead>Tier</TableHead>
                <TableHead>Token / Classes</TableHead>
                <TableHead className="text-right">Desktop</TableHead>
                <TableHead className="text-right">Phone</TableHead>
                <TableHead>Where it applies</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {PADDING_TIERS.map((item) => (
                <TableRow key={item.tier} data-multiline="">
                  <TableCell className="font-medium whitespace-nowrap">
                    {item.tier}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <code className="font-mono text-xs">
                      <TokenParts text={item.token} />
                    </code>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    <Size text={item.desktop} />
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    <Size text={item.phone} />
                  </TableCell>
                  <TableCell className="min-w-56 whitespace-normal text-muted-foreground">
                    {item.use}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <Rules
          items={[
            {
              rule: "Framed list rows use two tiers: 16x12px rich or 16x10px compact.",
              why: "Multi-line rows (EntityRow, Item variant=\"row\", default CappedList) use 16x12px (py-3); dense single-line lists (ItemList, phone table rows, CappedList density=\"compact\") use 16x10px (py-2.5); both start at --surface-pad, so 12px in on phones, as cards do; tabular lists (RankedList, TreeList) keep a 44px row floor (min-h-11 py-2).",
            },
            {
              rule: "Children inside CardContent negotiate padding in the primitive.",
              why: "EmptyState, NoMatches, LoadingState, and Accordion adjust automatically inside [data-slot=card-content] so stock Card + CardContent keeps an exact --card-spacing perimeter with zero screen overrides; full-bleed card lists use CARD_BLEED and CARD_INSET from components/ui/card.",
            },
            {
              rule: "Compact mobile step-down for 2-column KPIs and divided strips.",
              why: "Below 40rem, cards and divided strips (Facts, StatGrid, KpiStrip at 12x12px) recover 8px per cell inside 2-column phone grids while preserving 16px desktop alignment.",
            },
            {
              rule: "Framed Section headers align plain text to the interior text axis on both edges.",
              why: "When Section wraps a framed surface (Card, Table, Facts, EmptyState, framed CappedList), plain text indents to the interior text axis on both sides (pl-4 left, and pr-4 right when a plain note has no bordered actions; 12px on phones and over Card size=\"sm\"), while bordered actions stay flush at pr-0 to align with the outer frame border.",
            },
          ]}
        />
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
            Joined stat strips (<code>StatGrid</code>, <code>Facts</code>,{" "}
            <code>KpiStrip</code>) use <code>surface-divided</code> (
            <code>gap-px</code> hairlines). Floating overlays (menus, dialogs,
            popovers, toasts) sit a step higher on <code>bg-popover</code> with{" "}
            <code>shadow-popup</code> and explicit{" "}
            <code>border-popup-line</code> (solved to control-grade outline
            contrast against <code>--popover</code> across Crisp / Balanced /
            Soft in Light, Dark, and Night). Inside a surface, table header rows
            stay flush on the card (<code>bg-table-head</code>), footers use{" "}
            <code>bg-subtle</code>, quiet inset blocks use <code>bg-muted</code>
            , read-only fields &amp; code blocks use{" "}
            <code>bg-control-readonly</code>, overlay footers use{" "}
            <code>bg-overlay-band</code>, and hovered rows use{" "}
            <code>bg-table-hover</code>.
          </>
        }
      >
        <div className="rounded-xl border border-dashed bg-background p-4">
          <CardStack>
            <CardGrid cols={2} min="16rem">
              <div className="grid gap-1 surface p-(--surface-pad)">
                <code className="font-mono text-xs">surface</code>
                <span className="text-sm text-muted-foreground">
                  Cards, table frames, panels
                </span>
              </div>
              <div className="surface-divided grid-cols-2">
                <div className="grid gap-1 p-(--surface-pad)">
                  <code className="font-mono text-xs">surface-divided</code>
                  <span className="text-sm text-muted-foreground">
                    Stat strips (gap-px)
                  </span>
                </div>
                <div className="grid gap-1 p-(--surface-pad)">
                  <span className="text-xs text-muted-foreground">cell</span>
                  <span className="text-sm">hairline gaps</span>
                </div>
              </div>
            </CardGrid>
            <div className="overflow-clip surface">
              <div className="border-b bg-table-head px-(--surface-pad) py-2 text-xs text-muted-foreground">
                header row · bg-table-head (flush on card)
              </div>
              <div className="px-(--surface-pad) py-2 text-sm">
                row on the card background
              </div>
              <div className="border-t border-(--divider) bg-table-hover px-(--surface-pad) py-2 text-sm">
                hovered row · bg-table-hover
              </div>
              <div className="border-t border-(--divider) bg-subtle px-(--surface-pad) py-2 text-xs text-muted-foreground">
                footer band · bg-subtle
              </div>
            </div>
            <CardGrid cols={2} min="16rem">
              <div className="grid content-start gap-2 surface p-(--surface-pad)">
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
              <div className="grid content-start gap-2 rounded-xl border border-popup-line bg-popover bg-clip-border p-(--overlay-px) text-popover-foreground shadow-popup">
                <code className="font-mono text-xs">
                  bg-popover · shadow-popup · border-popup-line
                </code>
                <div className="grid gap-1 surface p-3">
                  <code className="font-mono text-xs">nested .surface</code>
                  <span className="text-xs text-muted-foreground">
                    Restores <code>--card-edge: var(--border)</code> in Dark
                    &amp; Night
                  </span>
                </div>
                <div className="rounded-md border border-border bg-overlay-band px-2.5 py-1.5 text-xs text-foreground">
                  <code>bg-overlay-band</code> · overlay footer / side rail
                </div>
              </div>
            </CardGrid>
          </CardStack>
        </div>
      </DocSection>

      <DocSection
        id="shape"
        title="Shape"
        description="The radius grows with the size of the thing. A button never has the same radius as the card it sits in."
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {RADII.map((item) => (
            <div key={item.name} className="grid content-start gap-2">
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
            popovers and dialogs. Icons are <code>size-4</code> in controls and
            disclosure chevrons, <code>size-3.5</code> in regular badges and
            tags, and <code>size-3</code> in compact badges,{" "}
            <code>EntityChip</code>, and <code>xs</code> buttons.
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
            frames have different heights by design (docs/DESIGN_GUIDELINES.md §2 Layout). */}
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
                  tables inside cards and dialogs · head{" "}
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
                        <TableCell className="text-right">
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
          On coarse pointers (touch screens), standard controls step up to 40px
          automatically (<code>pointer-coarse:h-10</code>), and compact icon
          buttons expand their tap target via the{" "}
          <code className="font-mono text-xs">touch-hit</code> utility while
          keeping 8px between neighbours.
        </p>
      </DocSection>

      <DocSection
        id="scrolling"
        title="One scroller"
        description={
          <>
            The page itself never scrolls. The shell is one screen tall and only{" "}
            <code>#main</code>, the content under the 50px top bar (
            <code>--shell-bar-h</code>), scrolls. The shell boxes around it use{" "}
            <code>overflow-clip</code>, not <code>overflow-hidden</code>: a
            hidden box is still a scroll container, so a <code>#hash</code> jump
            used to scroll it too and push the top bar off screen.{" "}
            <code>FormBar</code> portals into <code>#shell-foot</code> below{" "}
            <code>#main</code> so it never scrolls or bounces and the scrollbar
            ends above it; <code>BulkBar</code> floats <code>absolute</code>{" "}
            over the bottom of <code>#main</code> with{" "}
            <code>--bulk-bar-clearance</code> reserving scroll room beneath the
            last row. Asides and TOCs stick inside <code>#main</code>.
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
              why: "A jumped-to heading lands below the top bar with breathing room: scroll-mt-4 under the bare top bar.",
            },
            {
              rule: (
                <>
                  Asides stick at <code>STICKY_TOP</code>.
                </>
              ),
              why: "One offset app-wide (@min-[56rem]/page:top-6, components/kit/layout.tsx): the page’s own 24px margin, so a stuck aside has the same room above and below and every aside and table of contents lines up.",
            },
            {
              rule: (
                <>
                  <code>FormBar</code> mounts in <code>#shell-foot</code>;{" "}
                  <code>BulkBar</code> floats over <code>#main</code>.
                </>
              ),
              why: "AppShell reserves a non-scrolling #shell-foot band below #main for save bars, while BulkBar floats absolute over the bottom of #main with --bulk-bar-clearance so the last row clears the bar without shifting layout.",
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
