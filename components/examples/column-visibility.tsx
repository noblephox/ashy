"use client"

import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { NameLine } from "@/components/kit/name-line"
import { NoMatches } from "@/components/kit/states"
import { Time } from "@/components/kit/time"
import { dur, money, num } from "@/lib/format"

type Invoice = {
  id: string
  customer: string
  issued: string
  amount: number
  lines: number
  took: number
}

const INVOICES: Invoice[] = [
  {
    id: "2041",
    customer: "acme",
    issued: "2026-11-18T09:00:00Z",
    amount: 1240.5,
    lines: 12,
    took: 4,
  },
  {
    id: "2040",
    customer: "globex",
    issued: "2026-11-17T15:30:00Z",
    amount: 310,
    lines: 3,
    took: 2,
  },
  {
    id: "2039",
    customer: "initech",
    issued: "2026-11-17T08:10:00Z",
    amount: 8790.25,
    lines: 41,
    took: 11,
  },
]

const columns: ListColumn<Invoice>[] = [
  {
    id: "id",
    header: "Invoice",
    // The row's name: the menu lists it checked and disabled.
    hideable: false,
    priority: 1,
    cell: (invoice) => <NameLine mono>{invoice.id}</NameLine>,
  },
  {
    id: "customer",
    header: "Customer",
    priority: 1,
    cell: (invoice) => invoice.customer,
  },
  {
    id: "issued",
    header: "Issued",
    priority: 2,
    width: "fit",
    cell: (invoice) => <Time iso={invoice.issued} />,
  },
  {
    id: "lines",
    header: "Lines",
    align: "end",
    // Priority 3 yields automatically on narrower containers while staying toggleable.
    priority: 3,
    width: "fit",
    cell: (invoice) => num(invoice.lines),
  },
  {
    id: "took",
    header: "Render time",
    align: "end",
    priority: 3,
    width: "fit",
    cell: (invoice) => dur(invoice.took),
  },
  {
    id: "amount",
    header: "Amount",
    align: "end",
    priority: 1,
    width: "fit",
    cell: (invoice) => money(invoice.amount),
  },
]

/**
 * `columnsKey` enables the header right-click Columns menu and remembers hidden
 * columns in both `localStorage` and the `ashy_cols_<slug>` SSR cookie so
 * reloads never flash hidden columns; "Render time" starts hidden (`defaultHidden`).
 */
export function ColumnVisibilityExample() {
  return (
    <ListTable
      label="Invoices"
      columns={columns}
      rows={INVOICES}
      getRowId={(invoice) => invoice.id}
      rowHref={(invoice) => `#invoice-${invoice.id}`}
      rowLabel={(invoice) => `Open invoice ${invoice.id}`}
      columnsKey="examples:invoices"
      defaultHidden={["took"]}
      empty={<NoMatches what="invoices" />}
      // Phones get two-line rows; the Columns menu hides there.
      mobileRow={(invoice) => (
        <>
          <span className="flex min-w-0 items-center justify-between gap-2">
            <span translate="no" className="truncate font-mono font-medium">
              {invoice.id}
            </span>
            <span className="tabular-nums">{money(invoice.amount)}</span>
          </span>
          <span className="flex justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate">{invoice.customer}</span>
            <Time iso={invoice.issued} />
          </span>
        </>
      )}
    />
  )
}
