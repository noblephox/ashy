import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { CardList } from "@/components/kit/card-list"
import { DataTable } from "@/components/kit/data-table"
import { Freshness } from "@/components/kit/freshness"
import { ListTable } from "@/components/kit/list-table"
import { ErrorState } from "@/components/kit/states"

/**
 * What stands in a list while it asks again (docs/DESIGN_GUIDELINES.md §7): the
 * old rows or the old message, dimmed only when it takes longer than 150ms, and
 * the answer in full from its first moment.
 */
beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

type Row = { id: string }
const rowsOf = (...ids: string[]): Row[] => ids.map((id) => ({ id }))
type Shown = {
  rows: Row[]
  loading?: boolean
  polling?: boolean
  empty?: string
}

const LISTS = {
  ListTable: ({ rows, loading, polling, empty = "none" }: Shown) => (
    <ListTable
      label="Rows"
      columns={[{ id: "id", header: "ID", cell: (row: Row) => row.id }]}
      rows={rows}
      getRowId={(row) => row.id}
      loading={loading}
      polling={polling}
      empty={empty}
    />
  ),
  DataTable: ({ rows, loading, polling, empty = "none" }: Shown) => (
    <DataTable
      label="Rows"
      columns={[{ accessorKey: "id", header: "ID" }]}
      data={rows}
      getRowId={(row) => row.id}
      loading={loading}
      polling={polling}
      empty={empty}
    />
  ),
  CardList: ({ rows, loading, polling, empty = "none" }: Shown) => (
    <CardList
      label="Rows"
      rows={rows}
      getRowId={(row) => row.id}
      renderCard={(row) => <span>{row.id}</span>}
      loading={loading}
      polling={polling}
      empty={<span>{empty}</span>}
    />
  ),
}
const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms))
/** The first element with this text, and whether something around it dims it. */
const dimmed = (text: string) =>
  screen.getAllByText(text)[0].closest('[class*="opacity-60"]') !== null
const skeletons = (container: HTMLElement) =>
  container.querySelectorAll('[data-slot="skeleton"]').length

describe.each(Object.entries(LISTS))("%s", (_, List) => {
  it("dims the old rows past 150ms, and never the new ones", async () => {
    const { rerender } = render(<List rows={rowsOf("a")} />)
    rerender(<List rows={rowsOf("a")} loading />)
    await wait(140)
    expect(dimmed("a")).toBe(false)
    await wait(20)
    expect(dimmed("a")).toBe(true)
    rerender(<List rows={rowsOf("b")} />)
    expect(dimmed("b")).toBe(false)
    await wait(1000)
    expect(dimmed("b")).toBe(false)
  })

  it("a quiet poll is aria-busy and dims nothing", async () => {
    const { container, rerender } = render(<List rows={rowsOf("a")} />)
    expect(container.querySelector("[aria-busy]")).toBeNull()
    rerender(<List rows={rowsOf("a")} polling />)
    await wait(1000)
    expect(dimmed("a")).toBe(false)
    expect(container.querySelector("[aria-busy=true]")).not.toBeNull()
    rerender(<List rows={[]} polling empty="No match" />)
    await wait(1000)
    expect(dimmed("No match")).toBe(false)
    expect(skeletons(container)).toBe(0)
  })

  it("goes from rows to the message with no skeleton between", async () => {
    const { container, rerender } = render(<List rows={rowsOf("a")} />)
    rerender(<List rows={rowsOf("a")} loading empty="No match" />)
    await wait(300)
    rerender(<List rows={[]} empty="No match" />)
    expect(screen.getAllByText("No match").length).toBeGreaterThan(0)
    expect(dimmed("No match")).toBe(false)
    expect(skeletons(container)).toBe(0)
  })

  it("keeps the words of the answer on screen until the next answer", async () => {
    const { container, rerender } = render(<List rows={[]} empty="No match" />)
    rerender(<List rows={[]} loading empty="None yet" />)
    await wait(140)
    expect(dimmed("No match")).toBe(false)
    await wait(400)
    expect(dimmed("No match")).toBe(true)
    expect(screen.queryByText("None yet")).toBeNull()
    expect(skeletons(container)).toBe(0)
    rerender(<List rows={[]} empty="None yet" />)
    expect(dimmed("None yet")).toBe(false)
    expect(screen.queryByText("No match")).toBeNull()
  })

  it("draws a skeleton for a first load, and holds one that was seen for 400ms", async () => {
    const { container, rerender } = render(<List rows={[]} loading />)
    expect(screen.queryByText("none")).toBeNull()
    await wait(200)
    expect(skeletons(container)).toBeGreaterThan(0)
    rerender(<List rows={rowsOf("a")} />)
    expect(skeletons(container)).toBeGreaterThan(0)
    await wait(400)
    expect(skeletons(container)).toBe(0)
    expect(dimmed("a")).toBe(false)
  })
})

it("a filter that runs in the browser gets its own words at once, request or not", () => {
  const table = (globalFilter: string, empty: string) => (
    <DataTable
      label="Rows"
      columns={[{ accessorKey: "id", header: "ID" }]}
      data={rowsOf("a")}
      getRowId={(row) => row.id}
      globalFilter={globalFilter}
      loading
      empty={empty}
    />
  )
  const { container, rerender } = render(table("", "none"))
  rerender(table("zzzz", "No match"))
  expect(screen.getAllByText("No match").length).toBeGreaterThan(0)
  expect(skeletons(container)).toBe(0)
})

it("Retry and Refresh spin past 150ms of a request they did not start", async () => {
  render(
    <>
      <ErrorState what="rows" stale message="503" onRetry={() => {}} retrying />
      <Freshness updatedAt={null} loading onRefresh={() => {}} />
    </>
  )
  const retry = screen.getByRole("button", { name: "Retry" })
  const refresh = screen.getByRole("button", { name: "Refresh now" })
  expect(retry).not.toHaveAttribute("aria-busy")
  expect(refresh).not.toHaveAttribute("aria-busy")
  await wait(200)
  expect(retry).toHaveAttribute("aria-busy", "true")
  expect(refresh).toHaveAttribute("aria-busy", "true")
})
