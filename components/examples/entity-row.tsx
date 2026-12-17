"use client"

import { CappedList } from "@/components/kit/capped-list"
import { StatusBadge, defineStatuses } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { EntityRow } from "@/components/widgets/entity-row"

type AttentionEntry = {
  id: string
  name: string
  category: string
  status: "failed" | "degraded"
  region: string
  detail: string
  updatedAt: string
}

const STATUS = defineStatuses({
  failed: { tone: "danger", label: "Failed" },
  degraded: { tone: "warn", label: "Degraded" },
})

const ATTENTION_PREVIEW: AttentionEntry[] = [
  {
    id: "item-010",
    name: "export-bundler",
    category: "catalog",
    status: "failed",
    region: "EU-WEST",
    detail: "3 retries exhausted",
    updatedAt: "2026-11-18T10:12:00Z",
  },
  {
    id: "item-006",
    name: "order-webhook",
    category: "webhook",
    status: "degraded",
    region: "US-EAST",
    detail: "p95 latency 310 ms",
    updatedAt: "2026-11-18T10:04:00Z",
  },
  {
    id: "item-012",
    name: "audit-archiver",
    category: "sync",
    status: "degraded",
    region: "AP-SOUTH",
    detail: "queue depth 148",
    updatedAt: "2026-11-18T09:51:00Z",
  },
  {
    id: "item-018",
    name: "tax-reconciler",
    category: "billing",
    status: "failed",
    region: "EU-WEST",
    detail: "upstream timeout",
    updatedAt: "2026-11-18T09:38:00Z",
  },
]

/**
 * Preview-link mode: when a dedicated list route exists, pass `moreHref` and
 * `total` (from a pre-sliced payload) so `CappedList` renders one "View all N"
 * LinkButton instead of expanding inline or duplicating a header "View all".
 */
export function EntityRowExample() {
  return (
    <CappedList
      label="Items needing attention"
      items={ATTENTION_PREVIEW}
      cap={4}
      total={12}
      moreHref="/demo/items?attention=1"
      noun="items"
      getKey={(entry) => entry.id}
      renderItem={(entry) => (
        <EntityRow
          href={`/demo/items/${entry.id}`}
          name={entry.name}
          mono
          badges={
            <>
              <StatusBadge look={STATUS[entry.status]} />
              <Tag>{entry.category}</Tag>
            </>
          }
          facts={[entry.region, entry.detail]}
        >
          <Time
            iso={entry.updatedAt}
            className="text-xs text-muted-foreground tabular-nums"
          />
        </EntityRow>
      )}
    />
  )
}
