import { renderToStaticMarkup } from "react-dom/server"
import { fireEvent, render, screen } from "@testing-library/react"
import { ESLint } from "eslint"
import { ActivityIcon, BoxIcon } from "lucide-react"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}))

import { barScale, BarList } from "@/components/kit/bar-list"
import {
  CappedList,
  DEFAULT_CAPPED_MAX_EXPAND,
} from "@/components/kit/capped-list"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { Facts } from "@/components/kit/facts"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { CardGrid } from "@/components/kit/layout"
import { LinkCard } from "@/components/kit/link-card"
import { OverflowList } from "@/components/kit/overflow-list"
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE_OPTIONS,
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
  Pager,
} from "@/components/kit/pager"
import { StatGrid } from "@/components/kit/stat"
import { SkeletonTable } from "@/components/kit/states"
import { Tag } from "@/components/kit/tag"
import {
  Item,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item"
import { ActivityFeed } from "@/components/widgets/activity-feed"
import { ChartKey } from "@/components/widgets/chart-card"
import { Countdown } from "@/components/widgets/countdown"
import {
  DonutChart,
  donutRows,
  FoldedBreakdown,
} from "@/components/widgets/donut-chart"
import { EntityRow } from "@/components/widgets/entity-row"
import { GaugeChart } from "@/components/widgets/gauge-chart"
import { ItemList } from "@/components/widgets/item-list"
import { KpiCard, KpiCardGrid } from "@/components/widgets/kpi-card"
import { KpiStrip } from "@/components/widgets/kpi-strip"
import {
  PULSE_BARS_MAX,
  PulseBars,
  WAVEFORM_MAX_POINTS,
  Waveform,
} from "@/components/widgets/live"
import { QuoteCarousel } from "@/components/widgets/quote-carousel"
import { RankedList } from "@/components/widgets/ranked-list"
import { ShareBar, shareBarRows } from "@/components/widgets/share-bar"
import { treeHasMatch, TreeList, type TreeNode } from "@/components/widgets/tree-list"
import { clampServerPage } from "@/hooks/use-server-table-state"
import { share } from "@/lib/format"
import {
  PAGE_SIZE_PREFS_PREFIX,
  parsePageSize,
  readPageSizePrefWithFallback,
  resetPageSizePrefsCache,
  writePageSizePref,
} from "@/lib/page-size-prefs"

describe("data-1: CappedList, EntityRow, and Item invariants", () => {
  it("CappedList honors cap + 1 no-fold rule", () => {
    const items = Array.from({ length: 6 }, (_, i) => `item-${i + 1}`)
    const { container } = render(
      <CappedList
        items={items}
        cap={5}
        noun="items"
        getKey={(x) => x}
        renderItem={(x) => <span>{x}</span>}
      />
    )
    expect(container.querySelectorAll("li")).toHaveLength(6)
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("CappedList enforces maxExpand = 30 ceiling with muted note and auto aria-controls", () => {
    expect(DEFAULT_CAPPED_MAX_EXPAND).toBe(30)
    const items = Array.from({ length: 50 }, (_, i) => `row-${i + 1}`)
    const { container } = render(
      <CappedList
        items={items}
        cap={6}
        noun="events"
        getKey={(x) => x}
        renderItem={(x) => <span>{x}</span>}
      />
    )
    const list = container.querySelector("ul")
    expect(list?.id).toBeTruthy()
    expect(container.querySelectorAll("li")).toHaveLength(6)

    const toggle = screen.getByRole("button", { name: /Show 30 of 50 events/i })
    expect(toggle).toHaveAttribute("aria-controls", list!.id)
    expect(toggle).toHaveAttribute("aria-expanded", "false")

    fireEvent.click(toggle)
    expect(container.querySelectorAll("li")).toHaveLength(30)
    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText("Showing 30 of 50 events")).toBeInTheDocument()
  })

  it("CappedList renders a single moreHref LinkButton with total and no inline expand button", () => {
    const sliced = Array.from({ length: 6 }, (_, i) => `alert-${i + 1}`)
    render(
      <CappedList
        items={sliced}
        cap={6}
        total={42}
        moreHref="/items?attention=1"
        noun="items"
        getKey={(x) => x}
        renderItem={(x) => <span>{x}</span>}
      />
    )
    const link = screen.getByRole("link", { name: "View all 42 items" })
    expect(link).toHaveAttribute("href", "/items?attention=1")
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("CappedList renders empty fallback when items is empty and returns null otherwise", () => {
    const { container: emptyNull } = render(
      <CappedList
        items={[]}
        noun="items"
        getKey={(x: string) => x}
        renderItem={(x) => <span>{x}</span>}
      />
    )
    expect(emptyNull.firstChild).toBeNull()

    render(
      <CappedList
        items={[]}
        noun="items"
        empty={<p>Nothing here yet.</p>}
        getKey={(x: string) => x}
        renderItem={(x) => <span>{x}</span>}
      />
    )
    expect(screen.getByText("Nothing here yet.")).toBeInTheDocument()
  })

  it("EntityRow filters unsafe href via safeHref, supports optional href, and omits the facts line when facts is empty", () => {
    const { container: unsafe } = render(
      <EntityRow href="javascript:alert(1)" name="Bad Link" facts={[]} />
    )
    expect(unsafe.querySelector("a")).toBeNull()
    expect(unsafe.querySelector(".row-host")).toBeNull()
    expect(unsafe.querySelector('[data-slot="fact-line"]')).toBeNull()

    const { container: passive } = render(<EntityRow name="Static Row" />)
    expect(passive.querySelector("a")).toBeNull()
    expect(passive.querySelector('[data-slot="fact-line"]')).toBeNull()

    const { container: valid } = render(
      <EntityRow href="/items/1" name="Valid Row" facts={["eu-west", "42 ms"]} />
    )
    expect(valid.querySelector("a")).toHaveAttribute("href", "/items/1")
    expect(valid.querySelector('[data-slot="fact-line"]')).toHaveTextContent(
      "eu-west · 42 ms"
    )
  })

  it("Item applies min-w-0 on ItemContent, respects variant='row' sizes, and sets role='listitem' inside ItemGroup only", () => {
    const { container: grouped } = render(
      <ItemGroup>
        <Item variant="row" size="default">
          <ItemContent>
            <ItemTitle>Default row</ItemTitle>
          </ItemContent>
        </Item>
        <Item variant="row" size="sm">
          <ItemContent>
            <ItemTitle>Small row</ItemTitle>
          </ItemContent>
        </Item>
        <Item variant="row" size="xs">
          <ItemContent>
            <ItemTitle>XS row</ItemTitle>
          </ItemContent>
        </Item>
      </ItemGroup>
    )
    const items = grouped.querySelectorAll('[data-slot="item"]')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveAttribute("role", "listitem")
    expect(items[0].className).toContain("py-3")
    expect(items[1].className).toContain("py-2.5")
    expect(items[2].className).toContain("py-2")
    expect(
      grouped.querySelector('[data-slot="item-content"]')?.className
    ).toContain("min-w-0")

    const { container: standalone } = render(
      <Item variant="row">
        <ItemContent>
          <ItemTitle>Standalone</ItemTitle>
        </ItemContent>
      </Item>
    )
    expect(standalone.querySelector('[data-slot="item"]')).not.toHaveAttribute(
      "role"
    )
  })
})

describe("data-1: Table defaults, persistence, density, and Pager math", () => {
  type SimpleRow = { id: string; name: string }
  const cols: Columns<SimpleRow> = [
    { accessorKey: "name", header: "Name", meta: { hideable: false } },
  ]
  const sampleRows: SimpleRow[] = Array.from({ length: 30 }, (_, i) => ({
    id: `r-${i + 1}`,
    name: `Row ${i + 1}`,
  }))

  beforeEach(() => {
    window.localStorage.clear()
    resetPageSizePrefsCache()
  })

  it("exports canonical page-size constants and strictly parses persisted values", () => {
    expect(DEFAULT_PAGE_SIZE).toBe(20)
    expect(MIN_PAGE_SIZE).toBe(10)
    expect(MAX_PAGE_SIZE).toBe(200)
    expect(DEFAULT_PAGE_SIZE_OPTIONS).toEqual([10, 20, 50, 100, 200])

    expect(parsePageSize("20")).toBe(20)
    expect(parsePageSize("20abc")).toBeNull()
    expect(parsePageSize("0")).toBeNull()
    expect(parsePageSize("500")).toBeNull()
    expect(parsePageSize("-10")).toBeNull()
    expect(parsePageSize("15", { allowed: DEFAULT_PAGE_SIZE_OPTIONS })).toBeNull()

    expect(clampServerPage(45, "99", 20)).toEqual({
      totalPages: 3,
      page: 3,
      offset: 40,
      hasPrev: true,
      hasNext: false,
    })
  })

  it("readPageSizePrefWithFallback falls back to SSR cookie when localStorage is corrupted", () => {
    window.localStorage.setItem(`${PAGE_SIZE_PREFS_PREFIX}orders`, "corrupted!")
    expect(readPageSizePrefWithFallback("orders", "50")).toBe("50")

    resetPageSizePrefsCache()
    window.localStorage.setItem(`${PAGE_SIZE_PREFS_PREFIX}orders`, "999")
    expect(readPageSizePrefWithFallback("orders", "50")).toBe("50")
  })

  it("DataTable guards pageSize={NaN}, decouples pageSizeKey when showPageSize={false}, and applies density='compact'", () => {
    const { container: nanTable } = render(
      <DataTable
        label="NaN Guard"
        columns={cols}
        data={sampleRows}
        getRowId={(r) => r.id}
        pageSize={Number.NaN}
        empty="Empty"
      />
    )
    expect(nanTable.querySelectorAll("tbody tr")).toHaveLength(20)

    writePageSizePref("shared-cols-key", 50)
    const { container: hiddenSize } = render(
      <DataTable
        label="Fixed Page Size"
        columns={cols}
        data={sampleRows}
        getRowId={(r) => r.id}
        columnsKey="shared-cols-key"
        pageSize={10}
        showPageSize={false}
        density="compact"
        empty="Empty"
      />
    )
    expect(hiddenSize.querySelectorAll("tbody tr")).toHaveLength(10)
    expect(hiddenSize.querySelector(".table-dense")).toBeInTheDocument()
  })

  it("SkeletonTable applies density='compact' (h-8 header, min-h-9 rows, table-dense)", () => {
    const { container } = render(<SkeletonTable density="compact" rows={3} />)
    expect(container.querySelector(".table-dense")).toBeInTheDocument()
    expect(container.querySelector(".h-8.border-b")).toBeInTheDocument()
    expect(container.querySelectorAll(".min-h-9")).toHaveLength(3)
  })

  it("Pager does not compute bogus totalPages on a short final page when pageSize is omitted", () => {
    const onPageChange = vi.fn()
    render(
      <Pager
        total={5}
        offset={3}
        count={2}
        hasPrev={true}
        hasNext={false}
        onPrev={vi.fn()}
        onNext={vi.fn()}
        onPageChange={onPageChange}
      />
    )
    expect(screen.getAllByText("4–5 of 5").length).toBeGreaterThanOrEqual(1)
    expect(
      screen.queryByRole("button", { name: /page 3 of 3/i })
    ).not.toBeInTheDocument()
    expect(
      document.querySelector("[data-pager-jump]")
    ).not.toBeInTheDocument()
  })
})

describe("data-1: Data widgets and high-cardinality safety", () => {
  it("OverflowList caps initial SSR render to PROBE_PER_LINE * lines instead of mounting all 100 items", () => {
    const tags = Array.from({ length: 100 }, (_, i) => `tag-${i + 1}`)
    const html = renderToStaticMarkup(
      <OverflowList noun="tags" lines={1} texts={tags}>
        {tags.map((tag) => (
          <Tag key={tag}>{tag}</Tag>
        ))}
      </OverflowList>
    )
    const doc = new DOMParser().parseFromString(html, "text/html")
    const visibleItems = doc.querySelectorAll(
      '[data-slot="overflow-list"] > li:not([data-fold-more])'
    )
    expect(visibleItems.length).toBeLessThanOrEqual(16)
    expect(visibleItems.length).toBeGreaterThan(0)
  })

  it("collection and strip widgets return null (or empty) at 0 items and keep barScale floor", () => {
    expect(barScale(0)).toBe(0)
    expect(barScale(0.001)).toBe(0.02)
    expect(barScale(2)).toBe(1)

    const { container: emptyAll } = render(
      <>
        <ItemList items={[]} />
        <ActivityFeed items={[]} />
        <BarList bars={[]} />
        <RankedList label="Top" columns={["Count"]} rows={[]} />
        <Facts items={[]} />
        <StatGrid>{null}</StatGrid>
        <KpiStrip>{null}</KpiStrip>
        <ChartKey items={[]} />
      </>
    )
    expect(emptyAll.innerHTML).toBe("")

    render(
      <>
        <ItemList items={[]} empty={<span>No items</span>} />
        <ActivityFeed items={[]} empty={<span>No activity</span>} />
        <BarList bars={[]} empty={<span>No bars</span>} />
        <RankedList
          label="Top"
          columns={["Count"]}
          rows={[]}
          empty={<span>No ranked</span>}
        />
        <Facts items={[]} empty={<span>No facts</span>} />
        <StatGrid empty={<span>No stats</span>}>{null}</StatGrid>
        <KpiStrip empty={<span>No kpis</span>}>{null}</KpiStrip>
      </>
    )
    expect(screen.getByText("No items")).toBeInTheDocument()
    expect(screen.getByText("No activity")).toBeInTheDocument()
    expect(screen.getByText("No bars")).toBeInTheDocument()
    expect(screen.getByText("No ranked")).toBeInTheDocument()
    expect(screen.getByText("No facts")).toBeInTheDocument()
    expect(screen.getByText("No stats")).toBeInTheDocument()
    expect(screen.getByText("No kpis")).toBeInTheDocument()
  })

  it("ActivityFeed respects cap and renders moreHref LinkButton", () => {
    const items = Array.from({ length: 8 }, (_, i) => ({
      key: `e-${i}`,
      icon: ActivityIcon,
      title: `Event ${i + 1}`,
    }))
    const { container } = render(
      <ActivityFeed items={items} cap={3} moreHref="/activity" />
    )
    expect(container.querySelectorAll("li")).toHaveLength(3)
    expect(
      screen.getByRole("link", { name: "View all 8" })
    ).toHaveAttribute("href", "/activity")
  })

  it("TreeList handles cyclic parent refs without hanging and honors defaultExpandDepth={0}", () => {
    const cyclic: TreeNode[] = [
      { key: "root", parent: null, title: "Root" },
      { key: "a", parent: "root", title: "Node A" },
      { key: "b", parent: "a", title: "Node B" },
      { key: "c", parent: "b", title: "Node C" },
      { key: "loop1", parent: "loop2", title: "Loop 1" },
      { key: "loop2", parent: "loop1", title: "Loop 2" },
    ]
    expect(treeHasMatch(cyclic, "node b")).toBe(true)
    expect(treeHasMatch(cyclic, "missing")).toBe(false)

    render(
      <TreeList
        label="Hierarchy"
        nodes={cyclic}
        defaultExpandDepth={0}
      />
    )
    const rootToggle = screen.getByRole("button", { name: "Unfold Root" })
    expect(rootToggle).toHaveAttribute("aria-expanded", "false")
  })

  it("LinkCard guards safeHref, wraps >= 5 facts cleanly, and supports ArrowRight/ArrowLeft in CardGrid", () => {
    const fiveFacts = [
      { label: "Health", value: "99.1%" },
      { label: "Errors", value: "2" },
      { label: "Streams", value: "12" },
      { label: "Latency", value: "48 ms" },
      { label: "Region", value: "eu-west" },
    ]
    const { container } = render(
      <CardGrid density="entries">
        <LinkCard href="/groups/1" title="Alpha" facts={fiveFacts} />
        <LinkCard href="/groups/2" title="Beta" />
        <LinkCard href="javascript:alert(1)" title="Unsafe" />
      </CardGrid>
    )
    const links = screen.getAllByRole("link")
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveAttribute("aria-label", "Open Alpha")
    expect(links[1]).toHaveAttribute("aria-label", "Open Beta")

    const dl = container.querySelector("dl")
    expect(dl?.className).toContain("grid-cols-2")
    expect(dl?.className).toContain("@[24rem]/card:grid-cols-3")
    expect(dl?.className).not.toContain("grid-flow-col")

    const { container: fourWrap } = render(
      <LinkCard
        href="/groups/4"
        title="Gamma"
        facts={fiveFacts.slice(0, 4)}
      />
    )
    const dl4 = fourWrap.querySelector("dl")
    expect(dl4?.className).toContain("@[18rem]/card:flex")
    expect(dl4?.className).toContain("@[18rem]/card:justify-between")

    links[0].focus()
    fireEvent.keyDown(links[0], { key: "ArrowRight" })
    expect(document.activeElement).toBe(links[1])
    fireEvent.keyDown(links[1], { key: "ArrowLeft" })
    expect(document.activeElement).toBe(links[0])
  })

  it("KpiCardGrid adapts desktop columns for 2, 3, and 4 cards", () => {
    const makeCards = (n: number) =>
      Array.from({ length: n }, (_, i) => (
        <KpiCard key={i} label={`Metric ${i + 1}`} value={i + 1} />
      ))

    const { container: two } = render(<KpiCardGrid>{makeCards(2)}</KpiCardGrid>)
    const grid2 = two.querySelector('[data-slot="kpi-card-grid"] > div')
    expect(grid2?.className).toContain("grid-cols-2")
    expect(grid2?.className).not.toContain("grid-cols-4")

    const { container: three } = render(
      <KpiCardGrid>{makeCards(3)}</KpiCardGrid>
    )
    const grid3 = three.querySelector('[data-slot="kpi-card-grid"] > div')
    expect(grid3?.className).toContain("@min-[56rem]/kpis:grid-cols-3")

    const { container: four } = render(
      <KpiCardGrid>{makeCards(4)}</KpiCardGrid>
    )
    const grid4 = four.querySelector('[data-slot="kpi-card-grid"] > div')
    expect(grid4?.className).toContain("@min-[56rem]/kpis:grid-cols-4")
  })

  it("ShareBar folds 7 active parts into 4 + 'Other (3)' with overflow-hidden", () => {
    const parts = Array.from({ length: 7 }, (_, i) => ({
      key: `p-${i}`,
      label: `Part ${i + 1}`,
      share: 100 - i * 10,
    }))
    const rows = shareBarRows(parts)
    expect(rows).toHaveLength(5)
    expect(rows[4].label).toBe("Other (3)")

    const { container } = render(
      <ShareBar parts={parts} summary="Seven parts breakdown" />
    )
    expect(container.querySelector('[role="img"]')?.className).toContain(
      "overflow-hidden"
    )
    expect(screen.getByText("Other (3)")).toBeInTheDocument()
  })

  it("DonutChart and GaugeChart share folding, FoldedBreakdown (FadeScroll), and share() formatting", () => {
    expect(share(0.002)).toBe("<1%")
    expect(share(0.996)).toBe(">99%")

    const parts = [
      { key: "a", label: "Alpha", value: 500 },
      { key: "b", label: "Beta", value: 300 },
      { key: "c", label: "Gamma", value: 150 },
      { key: "d", label: "Delta", value: 40 },
      { key: "e", label: "Epsilon", value: 5 },
      { key: "f", label: "Zeta", value: 3 },
      { key: "g", label: "Eta", value: 2 },
    ]
    const folded = donutRows(parts)
    expect(folded).toHaveLength(5)
    expect(folded[4].label).toBe("Other (3)")

    const { container: breakdown } = render(
      <FoldedBreakdown row={folded[4]} exact={(v) => String(v)} />
    )
    expect(breakdown.querySelector('[data-slot="fade-scroll"]')).toBeInTheDocument()
    expect(screen.getByText("Epsilon")).toBeInTheDocument()

    const { container: charts } = render(
      <>
        <DonutChart parts={parts} summary="Donut summary" />
        <GaugeChart parts={parts} summary="Gauge summary" />
      </>
    )
    expect(charts.querySelectorAll('[data-slot="donut-other-trigger"]')).toHaveLength(2)
  })

  it("PulseBars and Waveform survive NaN and cap huge arrays", () => {
    const huge = Array.from({ length: 1500 }, (_, i) =>
      i % 50 === 0 ? Number.NaN : i % 100
    )
    const { container } = render(
      <>
        <PulseBars values={huge} summary="Pulse telemetry" />
        <Waveform values={huge} summary="Waveform telemetry" />
      </>
    )
    expect(
      container.querySelectorAll('[data-slot="pulse-bar"]')
    ).toHaveLength(PULSE_BARS_MAX)

    const polyline = container.querySelector('[data-slot="waveform"] polyline')
    const points = (polyline?.getAttribute("points") ?? "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
    expect(points.length).toBeLessThanOrEqual(WAVEFORM_MAX_POINTS)
    expect(points.every((pt) => !pt.includes("NaN"))).toBe(true)
  })

  it("QuoteCarousel clamps index when quotes shrink and disables buttons at N=1", () => {
    const three = [
      { key: "1", author: "Alice", text: "First" },
      { key: "2", author: "Bob", text: "Second" },
      { key: "3", author: "Carol", text: "Third" },
    ]
    const { rerender } = render(
      <QuoteCarousel label="Reviews" quotes={three} />
    )
    fireEvent.click(screen.getByRole("button", { name: "Next" }))
    fireEvent.click(screen.getByRole("button", { name: "Next" }))
    expect(screen.getByText("Carol")).toBeInTheDocument()

    rerender(<QuoteCarousel label="Reviews" quotes={[three[0]]} />)
    expect(screen.getByText("Alice")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()
  })

  it("Countdown syncs seconds when idle and formats 3665s as 1:01:05", () => {
    const { rerender } = render(
      <Countdown seconds={3665} label="Maintenance window" />
    )
    expect(screen.getByText("1:01:05")).toBeInTheDocument()

    rerender(<Countdown seconds={90.8} label="Maintenance window" />)
    expect(screen.getByText("01:30")).toBeInTheDocument()

    rerender(<Countdown seconds={-15} label="Maintenance window" />)
    expect(screen.getByText("00:00")).toBeInTheDocument()
  })

  it("KeyValueGrid includes deleted compare keys in diff output", () => {
    render(
      <KeyValueGrid
        values={{ kept: "yes", updated: "new" }}
        compare={{ kept: "yes", updated: "old", removed_key: "gone" }}
      />
    )
    const deletedTerm = screen.getByText("removed_key")
    expect(deletedTerm).toBeInTheDocument()
    expect(deletedTerm.className).toContain("font-medium")
    expect(screen.getByText("—")).toBeInTheDocument()
  })

  it("ItemList accepts Icon items and renders CutText on detail", () => {
    render(
      <ItemList
        label="Upcoming"
        items={[
          {
            key: "a",
            icon: BoxIcon,
            title: "Build",
            detail: "Every 15m",
            value: "42",
          },
        ]}
      />
    )
    expect(screen.getByText("Build")).toBeInTheDocument()
    expect(screen.getByText("Every 15m")).toBeInTheDocument()
  })
})

describe("data-1: ESLint collection, scale, and table guardrails", () => {
  const SCREEN_PATH = "app/demo/(ashy)/_components/data-1-guardrail-fixture.tsx"
  let eslint: ESLint

  beforeAll(async () => {
    eslint = new ESLint({ cwd: process.cwd() })
    // The first run loads the config and every plugin; no test should pay for it.
    await eslint.lintText("", { filePath: "app/warm-up.tsx" })
  }, 60_000)

  async function lint(code: string) {
    const [result] = await eslint.lintText(code, { filePath: SCREEN_PATH })
    return result.messages.filter((m) => m.ruleId === "no-restricted-syntax")
  }

  it("bans legacy viewport table-cell hiding utilities", async () => {
    const bad = await lint(
      `export const cols = [{ meta: { className: "hidden sm:table-cell" } }]\n`
    )
    expect(bad.some((m) => m.message.includes("meta.priority"))).toBe(true)

    const good = await lint(
      `export const cols = [{ meta: { priority: 2 } }]\n`
    )
    expect(good).toEqual([])
  })

  it("bans bare FadeScroll in CardGrid/Section and fixed-height FadeScroll outside fixed frames, allowing CardContent", async () => {
    const badDirect = await lint(
      `export function S() { return <CardGrid><FadeScroll>hi</FadeScroll></CardGrid> }\n`
    )
    expect(badDirect.some((m) => m.message.includes("CardGrid or Section"))).toBe(true)

    const badBareHeight = await lint(
      `export function S() { return <div><FadeScroll className="max-h-48">hi</FadeScroll></div> }\n`
    )
    expect(badBareHeight.some((m) => m.message.includes("fixed frame"))).toBe(true)

    const goodInCard = await lint(
      `export function S() { return <Card><CardContent><FadeScroll className="max-h-48">hi</FadeScroll></CardContent></Card> }\n`
    )
    expect(goodInCard).toEqual([])
  })

  it("bans non-standard literal pageSize values and allows canonical options", async () => {
    const bad = await lint(
      `export function S() { return <DataTable pageSize={6} data={[]} columns={[]} empty="x" /> }\n`
    )
    expect(bad.some((m) => m.message.includes("DEFAULT_PAGE_SIZE_OPTIONS"))).toBe(true)

    const good = await lint(
      `export function S() { return <DataTable pageSize={20} data={[]} columns={[]} empty="x" /> }\n`
    )
    expect(good).toEqual([])
  })

  it("bans excessive CappedList cap literals above 20 and allows <= 20", async () => {
    const bad = await lint(
      `export function S() { return <CappedList items={[]} cap={25} noun="items" getKey={(x: string) => x} renderItem={(x) => x} /> }\n`
    )
    expect(bad.some((m) => m.message.includes("cap must stay <= 20"))).toBe(true)

    const good = await lint(
      `export function S() { return <CappedList items={[]} cap={8} noun="items" getKey={(x: string) => x} renderItem={(x) => x} /> }\n`
    )
    expect(good).toEqual([])
  })
})
