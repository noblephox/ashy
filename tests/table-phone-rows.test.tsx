import { fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}))

import { BulkButton } from "@/components/kit/bulk-bar"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { NameLine } from "@/components/kit/name-line"
import { RowMenu } from "@/components/kit/row-menu"
import { StatusBadge } from "@/components/kit/status-badge"
import { nodeText } from "@/components/kit/table-core"
import { useRowSelection } from "@/hooks/use-row-selection"

type Row = { id: string; name: string; status: string; health: number }
const ROWS: Row[] = [
  { id: "a", name: "alert-router", status: "Healthy", health: 99 },
  { id: "b", name: "billing-rollup", status: "Failed", health: 41 },
]
const LOOK = (label: string) => ({ label, tone: "neutral" as const })

const listColumns: ListColumn<Row>[] = [
  {
    id: "status",
    header: "Status",
    cell: (row) => <StatusBadge look={LOOK(row.status)} />,
  },
  {
    id: "name",
    header: "Name",
    hideable: false,
    cell: (row) => (
      <NameLine mono wrap secondary="svc">
        {row.name}
      </NameLine>
    ),
  },
  {
    id: "health",
    header: "Health",
    align: "end",
    priority: 1,
    cell: (row) => `${row.health}%`,
  },
  {
    id: "region",
    header: "Region",
    priority: 3,
    cell: () => "eu-west",
  },
  {
    id: "actions",
    header: "",
    cellKind: "menu",
    cell: (row) => (
      <RowMenu
        label={`Actions for ${row.name}`}
        items={[
          { label: "Edit", onSelect: () => {} },
          { label: "Pause", onSelect: () => {} },
        ]}
      />
    ),
  },
]

function List() {
  const selection = useRowSelection()
  return (
    <ListTable
      label="Services"
      columns={listColumns}
      rows={ROWS}
      getRowId={(row) => row.id}
      selection={selection}
      bulkActions={() => <BulkButton onClick={() => {}}>Pause</BulkButton>}
      empty="none"
    />
  )
}

const dataColumns: Columns<Row> = [
  {
    accessorKey: "name",
    header: "Name",
    meta: { hideable: false },
    cell: ({ row }) => <NameLine mono>{row.original.name}</NameLine>,
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <StatusBadge look={LOOK(row.original.status)} />,
  },
]

function Data() {
  const selection = useRowSelection()
  return (
    <DataTable
      label="Services"
      columns={dataColumns}
      data={ROWS}
      getRowId={(row) => row.id}
      selection={selection}
      bulkActions={() => <BulkButton onClick={() => {}}>Pause</BulkButton>}
      empty="none"
    />
  )
}

/** Below `sm`: matchMedia says no to `(min-width: 640px)`. */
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

describe("row checkbox names", () => {
  it("names each box after the row's name column when no selectLabel is given", () => {
    const { container } = render(<List />)
    fireEvent.contextMenu(container.querySelector("tbody tr")!)
    expect(
      screen.getByRole("checkbox", { name: "Select alert-router" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("checkbox", { name: "Select billing-rollup" })
    ).toBeInTheDocument()
    expect(screen.queryByRole("checkbox", { name: "Select row" })).toBeNull()
  })

  it("reads a DataTable's cells too (not the component that draws them)", () => {
    const { container } = render(<Data />)
    fireEvent.contextMenu(container.querySelector("tbody tr")!)
    expect(
      screen.getByRole("checkbox", { name: "Select alert-router" })
    ).toBeInTheDocument()
  })

  it("nodeText: a NameLine's name, a StatusBadge's label, no sr-only text", () => {
    expect(
      nodeText(
        <span>
          <NameLine secondary="id">alpha</NameLine>
          <span className="sr-only">hidden</span>
        </span>
      )
    ).toBe("alpha")
    expect(nodeText(<StatusBadge look={LOOK("Failed")} />)).toBe("Failed")
  })
})

describe("phone rows (no mobileRow)", () => {
  it("builds a row from the columns: name, status at the right, the rest muted, the menu last", () => {
    asPhone()
    const { container } = render(<List />)
    expect(container.querySelector("table")).toBeNull()
    const rows = container.querySelectorAll('[data-slot="phone-row"]')
    expect(rows).toHaveLength(2)
    const first = rows[0] as HTMLElement
    // The name truncates on one line (its `wrap` is dropped).
    expect(
      first.querySelector('[data-slot="name-line"] .truncate')
    ).toHaveTextContent("alert-router")
    expect(first).toHaveTextContent("Healthy")
    // A figure carries its head; a priority-3 column stays out.
    expect(first).toHaveTextContent("Health 99%")
    expect(first).not.toHaveTextContent("eu-west")
    expect(
      within(first).getByRole("button", { name: "Actions for alert-router" })
    ).toBeInTheDocument()
  })

  it("puts Select at the end of the phone's Sort row, not in the footer", () => {
    asPhone()
    const { container } = render(<List />)
    const strip = container.querySelector(
      '[data-slot="table-mobile-controls"]'
    )!
    const toggle = within(strip as HTMLElement).getByRole("button", {
      name: "Select",
    })
    expect(
      container.querySelector('[data-slot="table-foot-select"]')
    ).toBeNull()
    fireEvent.click(toggle)
    expect(
      within(strip as HTMLElement).getByRole("button", {
        name: "Exit select mode",
      })
    ).toHaveAttribute("aria-pressed", "true")
    expect(
      screen.getByRole("checkbox", { name: "Select alert-router" })
    ).toBeInTheDocument()
  })
})
