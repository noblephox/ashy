import { readFileSync } from "node:fs"
import { join } from "node:path"

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}))

import { FolderIcon } from "lucide-react"

import { listExecutions, listSystemAudit, listSystemEvents } from "@/app/demo/_lib/fleet-store"
import { listActivity, listItems } from "@/app/demo/_lib/store"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { EntityChip } from "@/components/kit/entity-chip"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { Meter, MeterStack } from "@/components/kit/meter"
import { OverflowList } from "@/components/kit/overflow-list"
import { Pager } from "@/components/kit/pager"
import { SortHead } from "@/components/kit/sort-head"
import { StatusBadge } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"

function asPhone() {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: !query.includes("min-width"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  )
}

afterEach(() => vi.unstubAllGlobals())

describe("T1 table consistency guards", () => {
  it("T1-2: SortHead uses full-opacity inset ring-ring focus-visible (never ring-halo)", () => {
    render(
      <table>
        <thead>
          <tr>
            <SortHead sorted={null} onSort={() => {}}>
              Rule
            </SortHead>
          </tr>
        </thead>
      </table>
    )
    const btn = screen.getByRole("button", { name: "Rule" })
    expect(btn).toHaveClass(
      "focus-visible:ring-2",
      "focus-visible:ring-ring",
      "focus-visible:ring-inset"
    )
    expect(btn.className).not.toContain("ring-halo")
  })

  it("T1-6: PhoneRow renders MeterStack and Meter as compact inline text instead of visual bar stacks", () => {
    asPhone()
    type Row = { id: string; name: string; status: string; cpu: number; mem: number; rps: number }
    const cols: ListColumn<Row>[] = [
      { id: "name", header: "Service", hideable: false, priority: 1, cell: (r) => r.name },
      {
        id: "status",
        header: "Status",
        priority: 1,
        cell: (r) => <StatusBadge look={{ label: r.status, tone: "ok" }} />,
      },
      {
        id: "util",
        header: "Utilization",
        priority: 2,
        cell: (r) => (
          <MeterStack>
            <Meter variant="inline" label="CPU" value={r.cpu} max={100} warnAt={0.85} />
            <Meter variant="inline" label="Mem" value={r.mem} max={100} warnAt={0.85} />
          </MeterStack>
        ),
      },
      {
        id: "rps",
        header: "Req/s",
        align: "end",
        priority: 2,
        cell: (r) => String(r.rps),
      },
    ]
    const { container } = render(
      <ListTable
        label="Services"
        columns={cols}
        rows={[{ id: "s1", name: "Catalog Search", status: "OK", cpu: 64, mem: 91, rps: 0 }]}
        getRowId={(r) => r.id}
        empty="none"
      />
    )
    const row = container.querySelector('[data-slot="phone-row"]')!
    expect(row.querySelector('[data-slot="meter-stack"]')).toBeNull()
    expect(row.querySelector('[data-slot="meter"]')).toBeNull()
    expect(row).toHaveTextContent("CPU 64% · Mem 91%, high · Req/s 0")
  })

  it("PhoneRow colours a full meter only when it has a warnAt", () => {
    asPhone()
    type Row = { id: string; name: string }
    const cols: ListColumn<Row>[] = [
      { id: "name", header: "Service", hideable: false, priority: 1, cell: (r) => r.name },
      {
        id: "rate",
        header: "Rates",
        priority: 2,
        cell: () => (
          <MeterStack>
            <Meter variant="inline" label="Sample" value={100} max={100} />
            <Meter variant="inline" label="CPU" value={99} max={99} warnAt={0.85} />
          </MeterStack>
        ),
      },
    ]
    const { container } = render(
      <ListTable
        label="Services"
        columns={cols}
        rows={[{ id: "s1", name: "Catalog Search" }]}
        getRowId={(r) => r.id}
        empty="none"
      />
    )
    const row = container.querySelector<HTMLElement>('[data-slot="phone-row"]')!
    expect(row).toHaveTextContent("Sample 100% · CPU 99/99, high")
    expect(within(row).getByText("100%")).not.toHaveClass("text-warn-label")
    expect(within(row).getByText("99/99")).toHaveClass("text-warn-label")
  })

  it("T1-8: ListTable follows the 3-state sort cycle (sortFirst -> opposite -> none)", () => {
    type Row = { id: string; name: string; count: number }
    const cols: ListColumn<Row>[] = [
      { id: "name", header: "Name", sort: "name", cell: (r) => r.name },
      { id: "count", header: "Count", sort: "count", sortFirst: "desc", cell: (r) => String(r.count) },
    ]
    const rows = [{ id: "1", name: "alpha", count: 10 }]
    const seen: string[] = []
    const onSort = (next: string) => seen.push(next)

    const { rerender } = render(
      <ListTable label="Items" columns={cols} rows={rows} getRowId={(r) => r.id} empty="none" onSortChange={onSort} />
    )
    fireEvent.click(screen.getByRole("button", { name: /Name/ }))
    expect(seen.at(-1)).toBe("name")

    rerender(
      <ListTable label="Items" columns={cols} rows={rows} getRowId={(r) => r.id} empty="none" sort="name" onSortChange={onSort} />
    )
    fireEvent.click(screen.getByRole("button", { name: /Name/ }))
    expect(seen.at(-1)).toBe("-name")

    rerender(
      <ListTable label="Items" columns={cols} rows={rows} getRowId={(r) => r.id} empty="none" sort="-name" onSortChange={onSort} />
    )
    fireEvent.click(screen.getByRole("button", { name: /Name/ }))
    expect(seen.at(-1)).toBe("none")

    // desc-first column cycles -count -> count -> none
    rerender(
      <ListTable label="Items" columns={cols} rows={rows} getRowId={(r) => r.id} empty="none" sort="none" onSortChange={onSort} />
    )
    fireEvent.click(screen.getByRole("button", { name: /Count/ }))
    expect(seen.at(-1)).toBe("-count")

    rerender(
      <ListTable label="Items" columns={cols} rows={rows} getRowId={(r) => r.id} empty="none" sort="-count" onSortChange={onSort} />
    )
    fireEvent.click(screen.getByRole("button", { name: /Count/ }))
    expect(seen.at(-1)).toBe("count")

    rerender(
      <ListTable label="Items" columns={cols} rows={rows} getRowId={(r) => r.id} empty="none" sort="count" onSortChange={onSort} />
    )
    fireEvent.click(screen.getByRole("button", { name: /Count/ }))
    expect(seen.at(-1)).toBe("none")
  })

  it("goes back to the order the list opens with, and shows that one as nobody's choice", () => {
    type Row = { id: string; name: string; at: string }
    const cols: ListColumn<Row>[] = [
      { id: "name", header: "Name", sort: "name", cell: (r) => r.name },
      { id: "at", header: "Time", sort: "at", sortFirst: "desc", cell: (r) => r.at },
    ]
    const rows = ["1", "2"].map((id) => ({ id, name: `n${id}`, at: id }))
    const onSort = vi.fn()
    const table = (sort: string, defaultSort: string) => (
      <ListTable label="Items" columns={cols} rows={rows} getRowId={(r) => r.id} empty="-" sort={sort} defaultSort={defaultSort} onSortChange={onSort} />
    )
    const { rerender } = render(table("-at", "-at"))
    const next = (name: string) => {
      fireEvent.click(screen.getByRole("button", { name }))
      return onSort.mock.lastCall?.[0]
    }
    expect(next("Time")).toBe("at")
    rerender(table("at", "-at"))
    expect(next("Time")).toBe("-at")
    rerender(table("-name", "-at"))
    expect(next("Name")).toBe("-at")
    // It opens in the direction a click would give second: both stay in reach.
    rerender(table("-name", "-name"))
    expect(next("Name")).toBe("name")
    rerender(table("name", "-name"))
    expect(next("Name")).toBe("-name")
    cleanup()

    asPhone()
    const pill = () =>
      document.querySelector<HTMLElement>('[data-slot="table-mobile-controls"]')!
    const phone = render(table("-at", "-at"))
    expect(
      within(pill()).getByRole("button", { name: /^Sort/ }).textContent
    ).toBe("Sort")
    expect(within(pill()).queryByRole("button", { name: /^clear/i })).toBeNull()
    fireEvent.click(within(pill()).getByRole("button", { name: /^Sort/ }))
    expect(screen.queryByRole("option", { name: "Default" })).toBeNull()
    expect(
      screen.getByRole("option", { name: "Time (newest)" })
    ).toHaveAttribute("aria-selected", "true")
    phone.unmount()
    render(table("name", "-at"))
    expect(pill().textContent).toContain("Name (A–Z)")
    fireEvent.click(within(pill()).getByRole("button", { name: /^clear/i }))
    expect(onSort).toHaveBeenLastCalledWith("-at")
  })

  it("T1-8 & T1-12: store sorters support signed tokens, sort='none', and activity sorting", () => {
    const itemsDefault = listItems({ sort: "name" })
    const itemsNone = listItems({ sort: "none" })
    expect(itemsNone.items.map((i) => i.id)).toEqual(itemsDefault.items.map((i) => i.id))
    const itemsDesc = listItems({ sort: "-name" })
    expect(itemsDesc.items[0]?.name).not.toBe(itemsDefault.items[0]?.name)

    const actDesc = listActivity({ sort: "-at" })
    const actAsc = listActivity({ sort: "at" })
    const actNone = listActivity({ sort: "none" })
    expect(actNone.entries.map((e) => e.id)).toEqual(actDesc.entries.map((e) => e.id))
    expect(actAsc.entries[0]?.id).not.toBe(actDesc.entries[0]?.id)

    const evDefault = listSystemEvents({ sort: "-at" })
    const evNone = listSystemEvents({ sort: "none" })
    expect(evNone.items.map((e) => e.id)).toEqual(evDefault.items.map((e) => e.id))

    const audDefault = listSystemAudit({ sort: "-at" })
    const audNone = listSystemAudit({ sort: "none" })
    expect(audNone.items.map((e) => e.id)).toEqual(audDefault.items.map((e) => e.id))

    const exDefault = listExecutions({ sort: "firedAt", dir: "desc" })
    const exNone = listExecutions({ sort: "none", dir: "asc" })
    expect(exNone.items.map((e) => e.key)).toEqual(exDefault.items.map((e) => e.key))
  })

  it("T1-9: ListTable and DataTable both default to 6 skeleton rows when loading with no rows", () => {
    type Row = { id: string; name: string }
    const listCols: ListColumn<Row>[] = [{ id: "name", header: "Name", cell: (r) => r.name }]
    const dataCols: Columns<Row> = [{ accessorKey: "name", header: "Name" }]

    const list = render(
      <ListTable label="Services" columns={listCols} rows={[]} getRowId={(r) => r.id} loading empty="none" />
    )
    const data = render(
      <DataTable label="Services" columns={dataCols} data={[]} getRowId={(r) => r.id} loading empty="none" />
    )
    expect(list.container.querySelectorAll("tbody tr")).toHaveLength(6)
    expect(data.container.querySelectorAll("tbody tr")).toHaveLength(6)
  })

  it("T1-11: single-page DataTable footer collapses to sr-only on phone when no footer control is interactive", () => {
    asPhone()
    type Row = { id: string; name: string }
    const dataCols: Columns<Row> = [{ accessorKey: "name", header: "Name" }]
    const { container } = render(
      <DataTable
        label="Checks"
        columns={dataCols}
        data={[{ id: "1", name: "Error rate" }]}
        getRowId={(r) => r.id}
        showPageSize={false}
        empty="none"
      />
    )
    const footOuter = container.querySelector('[data-slot="table-foot"]')?.parentElement
    expect(footOuter).not.toBeNull()
    expect(footOuter?.className).toContain(
      "max-sm:not-has-[[data-pager],[data-slot=page-size-select],:focus-visible]:sr-only"
    )
  })

  it("T1-13: /components/tables docs page stays aligned with kit behavior", () => {
    const source = readFileSync(
      join(process.cwd(), "app/(docs)/components/tables/page.tsx"),
      "utf8"
    )
    expect(source).not.toContain("Three tables share one look")
    expect(source).not.toContain("panel_cols")
    expect(source).not.toContain("the id truncates first")
    expect(source).not.toContain("plus a Clear filters button")
    expect(source).toContain("Two tables share one look")
    expect(source).toContain("ashy_cols_&lt;slug&gt;")
  })

  it("T1-14: opening ColumnsContextMenu from TableFooter sets aria-expanded so single-page footer stays open", () => {
    type Row = { id: string; name: string; extra: string }
    const dataCols: Columns<Row> = [
      { accessorKey: "name", header: "Name", meta: { hideable: false } },
      { accessorKey: "extra", header: "Extra" },
    ]
    const { container } = render(
      <DataTable
        label="Checks"
        columns={dataCols}
        data={[{ id: "1", name: "Error rate", extra: "2%" }]}
        getRowId={(r) => r.id}
        columnsKey="t1-14-single-page"
        showPageSize={false}
        empty="none"
      />
    )
    const footOuter = container.querySelector('[data-slot="table-foot"]')?.parentElement
    expect(footOuter?.className).toContain("[aria-expanded=true]")
    const colsBtn = container.querySelector<HTMLButtonElement>(
      '[data-slot="table-foot-columns"]'
    )!
    expect(colsBtn).not.toBeNull()
    expect(colsBtn).not.toHaveAttribute("aria-expanded")
    expect(colsBtn.className).toContain("aria-expanded:not-sr-only")

    // Opening from footer trigger marks button aria-expanded="true"
    fireEvent.click(colsBtn)
    expect(colsBtn).toHaveAttribute("aria-expanded", "true")
    expect(
      document.querySelector('[data-slot="dropdown-menu-content"][data-columns-menu]')
    ).not.toBeNull()

    // Right-clicking table header opens ColumnsContextMenu without expanding footer trigger
    fireEvent.keyDown(
      document.querySelector('[data-slot="dropdown-menu-content"][data-columns-menu]')!,
      { key: "Escape" }
    )
    expect(colsBtn).not.toHaveAttribute("aria-expanded")
    fireEvent.contextMenu(container.querySelector("thead")!)
    expect(
      document.querySelector('[data-slot="dropdown-menu-content"][data-columns-menu]')
    ).not.toBeNull()
    expect(colsBtn).not.toHaveAttribute("aria-expanded")
  })

  it("T1-15: phone MobileSort includes selectable Default (none) on sorted ListTables and custom sortOptions omitting none", () => {
    asPhone()
    type Row = { id: string; target: string; at: string }
    const cols: ListColumn<Row>[] = [
      { id: "target", header: "Target", sort: "target", cell: (r) => r.target },
      { id: "at", header: "When", sort: "at", sortFirst: "desc", cell: (r) => r.at },
    ]
    const onSortChange = vi.fn()

    // 1. Default sort options on a sorted ListTable always include Default (none)
    const derived = render(
      <ListTable
        label="Activity"
        columns={cols}
        rows={[
          { id: "1", target: "api", at: "now" },
          { id: "2", target: "web", at: "now" },
        ]}
        getRowId={(r) => r.id}
        sort="-at"
        onSortChange={onSortChange}
        empty="none"
      />
    )
    const derivedCombo = derived.container.querySelector<HTMLElement>(
      '[data-slot="table-mobile-controls"] [data-slot="filter-field"] button'
    )!
    fireEvent.click(derivedCombo)
    const defaultOpt1 = screen.getByRole("option", { name: "Default" })
    expect(defaultOpt1).toBeInTheDocument()
    fireEvent.pointerDown(defaultOpt1)
    fireEvent.mouseUp(defaultOpt1)
    fireEvent.click(defaultOpt1)
    expect(onSortChange).toHaveBeenCalledWith("none")
    derived.unmount()

    // 2. Explicit non-empty sortOptions omitting "none" also gets Default prepended
    const custom = render(
      <ListTable
        label="Events"
        columns={cols}
        rows={[
          { id: "1", target: "api", at: "now" },
          { id: "2", target: "web", at: "now" },
        ]}
        getRowId={(r) => r.id}
        sort="none"
        sortOptions={[
          { value: "-at", label: "Newest first" },
          { value: "at", label: "Oldest first" },
        ]}
        onSortChange={onSortChange}
        empty="none"
      />
    )
    const customCombo = custom.container.querySelector<HTMLElement>(
      '[data-slot="table-mobile-controls"] [data-slot="filter-field"] button'
    )!
    expect(customCombo).toHaveTextContent("Sort")
    fireEvent.click(customCombo)
    const defaultOpt2 = screen.getByRole("option", { name: "Default" })
    expect(defaultOpt2).toHaveAttribute("aria-selected", "true")
  })

  it("T1-16: app/themes.css unifies .row-host hover onto --table-hover, in a popover too", () => {
    const themes = readFileSync(join(process.cwd(), "app/themes.css"), "utf8")
    const kit = readFileSync(join(process.cwd(), "app/kit.css"), "utf8")
    // A popover's rows are lit as any row (the quiet step): no rule of their own.
    expect(themes).not.toContain('[data-slot="popover-content"] .row-host')
    expect(themes).toContain(
      "--press: color-mix(in srgb, var(--wash) var(--press-a), var(--table-hover));"
    )
    expect(kit).not.toContain("--color-press-selected")
  })

  it("T1-18 & T1-19: app/kit.css keeps Light 16% --halo-field across all Light accents on border-ring controls and gives borderless ring-halo controls full-opacity 2px --ring focus", () => {
    const css = readFileSync(join(process.cwd(), "app/kit.css"), "utf8")
    // Light 16% attenuation applies via --halo-field across all Light accents on controls carrying border-ring
    expect(css).toContain(
      "--halo-field: color-mix(in oklab, var(--ring) 16%, transparent);"
    )
    expect(css).toMatch(
      /\[class\*="ring-halo"\]\[class\*="border-ring"\]:not\([\s\S]*?\)\s*\{\s*--tw-ring-color:\s*var\(--halo-field\);/
    )
    // Controls using ring-halo without border-ring get full-opacity 2px --ring on :focus-visible
    expect(css).toMatch(
      /\[class\*="ring-halo"\]:not\(\s*\[class\*="border-ring"[\s\S]*?\):focus-visible\s*\{\s*--tw-ring-color:\s*var\(--ring\);\s*--tw-ring-shadow:\s*var\(--tw-ring-inset,\s*\)\s*0 0 0\s+calc\(2px \+ var\(--tw-ring-offset-width\)\) var\(--tw-ring-color\);/
    )
  })

  it("T1-18 & T1-19: Pager jump, EntityChip, and OverflowList folds match the shared focus-visible owner rules", () => {
    // 1. Pager jump button ([data-pager-jump]) uses ring-halo without border-ring -> upgraded by kit.css
    const pager = render(
      <Pager
        total={25}
        offset={0}
        count={10}
        page={1}
        pageSize={10}
        hasPrev={false}
        hasNext={true}
        onPrev={() => {}}
        onNext={() => {}}
        onPageChange={() => {}}
      />
    )
    const jump = pager.container.querySelector<HTMLElement>("[data-pager-jump]")!
    expect(jump).not.toBeNull()
    expect(jump.className).toContain("ring-halo")
    expect(jump.className).not.toContain("border-ring")
    pager.unmount()

    // 2. EntityChip uses ring-halo without border-ring -> upgraded by kit.css
    const chip = render(
      <EntityChip href="/demo/items/api" icon={FolderIcon}>
        api-gateway
      </EntityChip>
    )
    const chipEl = chip.container.querySelector<HTMLElement>('[data-slot="entity-chip"]')!
    expect(chipEl).not.toBeNull()
    expect(chipEl.className).toContain("ring-halo")
    chip.unmount()

    // 3. OverflowList label fold ([data-overflow-more="label"]) uses ring-halo without border-ring -> upgraded by kit.css,
    //    and button fold ([data-overflow-more="button"]) carries focus-visible:border-ring + data-variant="outline"
    const overflow = render(
      <OverflowList noun="tags" lines={1} max={1}>
        <Tag key="a">alpha</Tag>
        <Tag key="b">beta</Tag>
        <Tag key="c">gamma</Tag>
      </OverflowList>
    )
    const labelMore = overflow.container.querySelector<HTMLElement>(
      '[data-overflow-more="label"]'
    )!
    const buttonMore = overflow.container.querySelector<HTMLElement>(
      '[data-overflow-more="button"]'
    )!
    expect(labelMore).not.toBeNull()
    expect(labelMore.className).toContain("ring-halo")
    expect(labelMore.className).not.toContain("border-ring")
    expect(buttonMore).not.toBeNull()
    expect(buttonMore).toHaveAttribute("data-variant", "outline")
    expect(buttonMore.className).toContain("focus-visible:border-ring")
  })
})
