"use client"

import { useState } from "react"

import { type Columns } from "@/components/kit/data-table"
import { FilterBar } from "@/components/kit/filter-bar"
import { SearchInput } from "@/components/kit/search-input"
import { NoMatches } from "@/components/kit/states"
import { StatusBadge, defineStatuses } from "@/components/kit/status-badge"
import { VirtualTable } from "@/components/kit/virtual-table"
import { ago, num, withUnit } from "@/lib/format"

type AuditEvent = {
  id: string
  item: string
  category: "billing" | "catalog" | "sync" | "webhook"
  status: "ok" | "degraded" | "failed"
  durationMs: number
  at: string
}

const NOW = "2026-12-05T12:00:00Z"
const NOW_MS = Date.parse(NOW)

const EVENT_STATUS = defineStatuses({
  ok: { tone: "ok", label: "ok" },
  degraded: { tone: "warn", label: "degraded" },
  failed: { tone: "danger", label: "failed" },
})

const ITEMS = ["invoice-dispatcher", "sku-indexer", "price-normalizer", "order-webhook", "refund-ledger", "audit-archiver"] as const
const CATEGORIES: readonly AuditEvent["category"][] = ["billing", "catalog", "sync", "webhook"]
const STATUSES: readonly AuditEvent["status"][] = ["ok", "ok", "ok", "ok", "ok", "ok", "degraded", "failed"]

const EVENTS: AuditEvent[] = Array.from({ length: 5_000 }, (_, i) => ({
  id: `evt-${String(5_000 - i).padStart(5, "0")}`,
  item: ITEMS[i % ITEMS.length],
  category: CATEGORIES[(i * 3) % CATEGORIES.length],
  status: STATUSES[(i * 7) % STATUSES.length],
  durationMs: 35 + ((i * 29) % 480),
  at: new Date(NOW_MS - (i + 1) * 18_000).toISOString(),
}))

const columns: Columns<AuditEvent> = [
  {
    accessorKey: "id",
    header: "Event",
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.id}</span>,
    meta: { hideable: false, className: "w-32" },
  },
  {
    accessorKey: "item",
    header: "Item",
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.item}</span>,
  },
  {
    accessorKey: "category",
    header: "Category",
    meta: { className: "hidden md:table-cell" },
  },
  {
    accessorKey: "status",
    header: "Status",
    enableGlobalFilter: false,
    cell: ({ row }) => <StatusBadge look={EVENT_STATUS[row.original.status]} />,
  },
  {
    accessorKey: "durationMs",
    header: "Duration",
    enableGlobalFilter: false,
    cell: ({ row }) => withUnit(row.original.durationMs, "ms"),
    meta: { align: "end", className: "hidden sm:table-cell" },
  },
  {
    accessorKey: "at",
    header: "Time",
    enableGlobalFilter: false,
    sortFn: "datetime",
    cell: ({ row }) => (
      <span className="text-muted-foreground">{ago(row.original.at, NOW)}</span>
    ),
    meta: { className: "hidden lg:table-cell" },
  },
]

/** 5,000 rows in one scrolling list; only the rows in view are drawn. */
export function VirtualTableExample() {
  const [query, setQuery] = useState("")
  const needle = query.trim().toLowerCase()
  const matchedCount = needle
    ? EVENTS.filter(
        (e) =>
          e.id.toLowerCase().includes(needle) ||
          e.item.toLowerCase().includes(needle) ||
          e.category.toLowerCase().includes(needle) ||
          e.status.toLowerCase().includes(needle)
      ).length
    : EVENTS.length
  return (
    <VirtualTable
      label="Workspace events"
      columns={columns}
      data={EVENTS}
      getRowId={(event) => event.id}
      globalFilter={query}
      initialSorting={[{ id: "id", desc: true }]}
      rowHref={(event) => `#${event.id}`}
      rowLabel={(event) => `Open event ${event.id}`}
      height={440}
      columnsKey="examples:events"
      summary={`${num(matchedCount)} events`}
      filters={
        <FilterBar
          search={
            <SearchInput
              id="events-search"
              aria-label="Search events"
              value={query}
              onChange={setQuery}
              placeholder="Search events"
            />
          }
        />
      }
      empty={<NoMatches what="events" />}
    />
  )
}
