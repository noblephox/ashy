"use client"

import { useState } from "react"

import { DataTable, type Columns } from "@/components/kit/data-table"
import { FilterBar } from "@/components/kit/filter-bar"
import { SearchInput } from "@/components/kit/search-input"
import { NoMatches } from "@/components/kit/states"
import { StatusBadge, defineStatuses } from "@/components/kit/status-badge"
import { num } from "@/lib/format"

type Item = {
  id: string
  name: string
  category: "billing" | "catalog" | "sync" | "webhook"
  status: "active" | "degraded" | "paused" | "failed"
  throughput: number
}

const STATUS = defineStatuses({
  active: { tone: "ok", label: "active" },
  degraded: { tone: "warn", label: "degraded" },
  paused: { tone: "neutral", label: "paused" },
  failed: { tone: "danger", label: "failed" },
})

const ITEMS: Item[] = [
  { id: "item-001", name: "invoice-dispatcher", category: "billing", status: "active", throughput: 940 },
  { id: "item-002", name: "tax-reconciler", category: "catalog", status: "active", throughput: 612 },
  { id: "item-003", name: "sku-indexer", category: "sync", status: "active", throughput: 1280 },
  { id: "item-004", name: "price-normalizer", category: "webhook", status: "active", throughput: 455 },
  { id: "item-005", name: "inventory-mirror", category: "billing", status: "active", throughput: 810 },
  { id: "item-006", name: "order-webhook", category: "catalog", status: "degraded", throughput: 320 },
  { id: "item-007", name: "refund-ledger", category: "sync", status: "paused", throughput: 0 },
  { id: "item-008", name: "media-transcoder", category: "webhook", status: "active", throughput: 730 },
  { id: "item-009", name: "search-hydrator", category: "billing", status: "active", throughput: 1120 },
  { id: "item-010", name: "export-bundler", category: "catalog", status: "failed", throughput: 95 },
  { id: "item-011", name: "quota-tracker", category: "sync", status: "active", throughput: 540 },
  { id: "item-012", name: "audit-archiver", category: "webhook", status: "degraded", throughput: 265 },
]

const columns: Columns<Item> = [
  {
    accessorKey: "name",
    header: "Item",
    cell: ({ row }) => <span className="font-mono text-xs font-medium">{row.original.name}</span>,
    meta: { hideable: false },
  },
  {
    accessorKey: "status",
    header: "Status",
    enableGlobalFilter: false,
    cell: ({ row }) => <StatusBadge look={STATUS[row.original.status]} />,
  },
  { accessorKey: "category", header: "Category", meta: { className: "hidden sm:table-cell" } },
  {
    accessorKey: "throughput",
    header: "Events / min",
    enableGlobalFilter: false,
    cell: ({ row }) => num(row.original.throughput),
    meta: { align: "end" },
  },
]

export function DataTableExample() {
  const [query, setQuery] = useState("")
  return (
    <DataTable
      label="Workspace items"
      columns={columns}
      data={ITEMS}
      getRowId={(item) => item.id}
      globalFilter={query}
      initialSorting={[{ id: "throughput", desc: true }]}
      pageSize={6}
      rowHref={(item) => `/demo/items/${item.id}`}
      rowLabel={(item) => `Open ${item.name}`}
      filters={<FilterBar search={<SearchInput id="items-table-search" aria-label="Search items" value={query} onChange={setQuery} placeholder="Search items" />} />}
      empty={<NoMatches what="items" />}
    />
  )
}
