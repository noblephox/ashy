import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import { type Columns } from "@/components/kit/data-table"
import { VirtualTable } from "@/components/kit/virtual-table"

beforeAll(() => {
  // jsdom has no layout: give the scroller a 440px viewport.
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 440,
  })
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 800,
  })
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

afterEach(() => {
  cleanup()
})

type Row = { id: string; n: number }
const ROWS: Row[] = Array.from({ length: 20_000 }, (_, i) => ({
  id: `r${i}`,
  n: i,
}))
const COLUMNS: Columns<Row> = [
  {
    accessorKey: "id",
    header: "Id",
    meta: { priority: 1, minWidth: 140, wrap: "truncate", hideable: false },
  },
  {
    accessorKey: "n",
    header: "N",
    meta: { priority: 2, width: "w-24", align: "end" },
  },
]

function Table() {
  return (
    <VirtualTable
      label="Rows"
      columns={COLUMNS}
      data={ROWS}
      getRowId={(r) => r.id}
      rowHref={(r) => `/r/${r.id}`}
      rowLabel={(r) => `Open ${r.id}`}
      height={440}
      empty="none"
    />
  )
}

describe("VirtualTable", () => {
  it("names the table, counts every row, and draws only a window", () => {
    render(<Table />)
    const table = screen.getByRole("table", { name: "Rows" })
    expect(table).toHaveAttribute("aria-rowcount", "20001")
    const rows = within(table).getAllByRole("row")
    expect(rows.length).toBeLessThan(60)
    expect(rows[0]).toHaveAttribute("aria-rowindex", "1")
    expect(rows[1]).toHaveAttribute("aria-rowindex", "2")
    expect(
      screen.getByRole("region", { name: "Rows, 20,000 rows, scrolls" })
    ).toHaveAttribute("tabindex", "0")
  })

  it("server-renders the first screen of rows", () => {
    const html = renderToString(<Table />)
    expect(html).toContain("Open r0")
    expect(html).not.toContain("Open r500")
  })

  it("supports onRowOpen via RowAction with click and ArrowDown/ArrowUp keyboard focus", () => {
    const onOpen = vi.fn()
    render(
      <VirtualTable
        label="Interactive rows"
        columns={COLUMNS}
        data={ROWS.slice(0, 50)}
        getRowId={(r) => r.id}
        onRowOpen={onOpen}
        rowLabel={(r) => `Inspect ${r.id}`}
        height={440}
        empty="none"
      />
    )
    const firstBtn = screen.getByRole("button", { name: "Inspect r0" })
    const secondBtn = screen.getByRole("button", { name: "Inspect r1" })
    fireEvent.click(firstBtn)
    expect(onOpen).toHaveBeenCalledWith(ROWS[0])

    firstBtn.focus()
    fireEvent.keyDown(firstBtn, { key: "ArrowDown" })
    expect(document.activeElement).toBe(secondBtn)
    fireEvent.keyDown(secondBtn, { key: "ArrowUp" })
    expect(document.activeElement).toBe(firstBtn)
  })

  it("renders virtualized mobileRow cards below sm and fires onRowOpen", () => {
    const onOpen = vi.fn()
    const { container } = render(
      <VirtualTable
        label="Mobile ledger"
        columns={COLUMNS}
        data={ROWS.slice(0, 200)}
        getRowId={(r) => r.id}
        onRowOpen={onOpen}
        rowLabel={(r) => `Inspect ${r.id}`}
        mobileRow={(r) => <span data-slot="mobile-card">{r.id}</span>}
        height={440}
        empty="none"
      />
    )
    expect(
      container.querySelector('[data-slot="virtual-table-scroll"]')
    ).toHaveClass("max-sm:hidden")
    const mobileScroll = container.querySelector(
      '[data-slot="virtual-table-mobile-scroll"]'
    )
    expect(mobileScroll).toHaveClass("sm:hidden")
    const mobileList = within(mobileScroll as HTMLElement).getByRole("list", {
      name: "Mobile ledger",
    })
    const items = within(mobileList).getAllByRole("listitem")
    // Bounded virtualization on mobile too (200 rows -> only a window drawn).
    expect(items.length).toBeGreaterThan(0)
    expect(items.length).toBeLessThan(40)
    fireEvent.click(
      within(mobileList).getByRole("button", { name: "Inspect r0" })
    )
    expect(onOpen).toHaveBeenCalledWith(ROWS[0])
  })

  it("emits scoped SSR budget <style> rules matching ListTable and DataTable", () => {
    type WideRow = {
      id: string
      a: string
      b: string
      c: string
      d: string
      e: string
    }
    const wideCols: Columns<WideRow> = [
      {
        accessorKey: "id",
        header: "Id",
        meta: { priority: 1, minWidth: 180, hideable: false },
      },
      { accessorKey: "a", header: "A", meta: { priority: 1, width: "w-32" } },
      { accessorKey: "b", header: "B", meta: { priority: 2, minWidth: 220 } },
      { accessorKey: "c", header: "C", meta: { priority: 3, minWidth: 200 } },
      { accessorKey: "d", header: "D", meta: { priority: 4, width: "w-36" } },
      { accessorKey: "e", header: "E", meta: { priority: 4, width: "w-40" } },
    ]
    const html = renderToString(
      <VirtualTable
        label="Wide"
        columns={wideCols}
        data={[{ id: "1", a: "a", b: "b", c: "c", d: "d", e: "e" }]}
        getRowId={(r) => r.id}
        height={440}
        empty="none"
      />
    )
    expect(html).toContain("data-table-budget=")
    expect(html).toContain("<style>")
    expect(html).toContain('@container table (min-width:')
  })

  it("opens ColumnsContextMenu via Shift+F10 on header or footer Columns button", () => {
    const { container } = render(
      <VirtualTable
        label="Rows"
        columns={COLUMNS}
        data={ROWS.slice(0, 20)}
        getRowId={(r) => r.id}
        columnsKey="vt-cols"
        height={440}
        empty="none"
      />
    )
    const thead = container.querySelector("thead")!
    fireEvent.keyDown(thead, { key: "F10", shiftKey: true })
    expect(
      document.querySelector('[data-slot="columns-context-menu"]')
    ).not.toBeNull()
    fireEvent.keyDown(window, { key: "Escape" })
    expect(
      document.querySelector('[data-slot="columns-context-menu"]')
    ).toBeNull()

    const colsBtn = container.querySelector<HTMLButtonElement>(
      '[data-slot="table-foot-columns"]'
    )!
    fireEvent.click(colsBtn)
    expect(
      document.querySelector('[data-slot="columns-context-menu"]')
    ).not.toBeNull()
  })
})
