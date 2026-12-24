"use client"

import { useMemo, useState } from "react"
import { PauseIcon, Trash2Icon } from "lucide-react"

import { BulkButton } from "@/components/kit/bulk-bar"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { NameLine } from "@/components/kit/name-line"
import { NoMatches } from "@/components/kit/states"
import { StatusBadge, defineStatuses } from "@/components/kit/status-badge"
import { toastUndo } from "@/components/kit/undo-toast"
import { useRowSelection } from "@/hooks/use-row-selection"
import { num } from "@/lib/format"
import { confirmNames, namesSummary } from "@/lib/selection"

type WorkspaceItem = {
  id: string
  name: string
  category: string
  status: "active" | "paused" | "degraded"
  eventsPerMin: number
}

const STATUS = defineStatuses({
  active: { tone: "ok", label: "active" },
  degraded: { tone: "warn", label: "degraded" },
  paused: { tone: "neutral", label: "paused" },
})

const INITIAL_ITEMS: WorkspaceItem[] = [
  { id: "invoice-dispatcher", name: "invoice-dispatcher", category: "billing", status: "active", eventsPerMin: 940 },
  { id: "sku-indexer", name: "sku-indexer", category: "catalog", status: "active", eventsPerMin: 1280 },
  { id: "order-webhook", name: "order-webhook", category: "webhook", status: "degraded", eventsPerMin: 320 },
  { id: "refund-ledger", name: "refund-ledger", category: "billing", status: "paused", eventsPerMin: 0 },
  { id: "inventory-mirror", name: "inventory-mirror", category: "sync", status: "active", eventsPerMin: 810 },
  { id: "audit-archiver", name: "audit-archiver", category: "sync", status: "degraded", eventsPerMin: 265 },
]

const NOUN = { one: "item", other: "items" }

const columns: ListColumn<WorkspaceItem>[] = [
  {
    id: "name",
    header: "Item",
    hideable: false,
    priority: 1,
    cell: (item) => <NameLine mono>{item.name}</NameLine>,
  },
  {
    id: "status",
    header: "Status",
    priority: 1,
    width: "fit",
    cell: (item) => <StatusBadge look={STATUS[item.status]} />,
  },
  {
    id: "category",
    header: "Category",
    priority: 2,
    width: "fit",
    cell: (item) => item.category,
  },
  {
    id: "events",
    header: "Events / min",
    align: "end",
    priority: 1,
    width: "fit",
    cell: (item) => num(item.eventsPerMin),
  },
]

export function BulkActionsExample() {
  const [items, setItems] = useState(INITIAL_ITEMS)
  const [confirming, setConfirming] = useState<readonly string[] | null>(null)
  const rowIds = useMemo(() => items.map((item) => item.id), [items])
  const selection = useRowSelection({ rowIds })

  function pause(ids: readonly string[]) {
    const previous = items
    const target = new Set(ids)
    setItems((list) => list.map((item) => (target.has(item.id) ? { ...item, status: "paused" } : item)))
    toastUndo({
      title: `Paused ${ids.length} ${ids.length === 1 ? NOUN.one : NOUN.other}`,
      description: namesSummary(ids),
      type: "success",
      onUndo: () => setItems(previous),
    })
  }

  function remove(ids: readonly string[]) {
    const previous = items
    const target = new Set(ids)
    setItems((list) => list.filter((item) => !target.has(item.id)))
    toastUndo({
      title: `Deleted ${ids.length} ${ids.length === 1 ? NOUN.one : NOUN.other}`,
      description: namesSummary(ids),
      onUndo: () => setItems(previous),
    })
  }

  return (
    <>
      <ListTable
        label="Workspace items"
        columns={columns}
        rows={items}
        getRowId={(item) => item.id}
        rowHref={(item) => `#${item.id}`}
        rowLabel={(item) => `Open ${item.name}`}
        selection={selection}
        selectAll={{
          count: items.length,
          ids: () => rowIds,
        }}
        selectionNoun={NOUN}
        selectLabel={(item) => `Select ${item.name}`}
        bulkActions={(ids) => (
          <>
            <BulkButton icon={<PauseIcon data-icon="inline-start" aria-hidden />} onClick={() => pause(ids)}>
              Pause
            </BulkButton>
            <BulkButton destructive icon={<Trash2Icon data-icon="inline-start" aria-hidden />} onClick={() => setConfirming(ids)}>
              Delete
            </BulkButton>
          </>
        )}
        empty={<NoMatches what="items" />}
      />
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null)
        }}
        title={`Delete ${confirming?.length ?? 0} ${confirming?.length === 1 ? NOUN.one : NOUN.other}?`}
        description={
          <span translate="no" className="font-mono text-xs leading-5">
            {confirmNames(confirming ?? [])}
          </span>
        }
        action={`Delete ${confirming?.length === 1 ? NOUN.one : NOUN.other}`}
        onConfirm={() => {
          if (confirming) remove(confirming)
        }}
      />
    </>
  )
}
