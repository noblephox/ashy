"use client"

import { CappedList, FadeScroll } from "@/components/kit/capped-list"
import { CardGrid } from "@/components/kit/layout"

const ALERTS = [
  "invoice-dispatcher failed: 3 retries exhausted",
  "sku-indexer degraded: latency 310\u00a0ms",
  "webhook-signer-01 key expires in 4 days",
  "catalog-diff failed: upstream timeout",
  "price-normalizer degraded: latency 280\u00a0ms",
  "billing-export-02 token expires in 6 days",
  "tax-reconciler failed: worker stopped",
  "audit-archiver degraded: queue backlog",
]

const RECORDS = Array.from(
  { length: 24 },
  (_, i) => `record-${String(i + 1).padStart(3, "0")}`
)

/**
 * Two bounded lists. On a page: the first few rows, then "Show all N".
 * Inside a fixed frame (an aside, a popover): a FadeScroll with a max height.
 */
export function CappedListExample() {
  return (
    <CardGrid cols={2}>
      <CappedList
        id="open-alerts"
        aria-label="Open alerts"
        items={ALERTS}
        cap={4}
        noun="alerts"
        density="compact"
        getKey={(alert) => alert}
        itemClassName="text-sm"
        renderItem={(alert) => alert}
      />
      <FadeScroll label="Recent records" className="max-h-48 surface">
        <ul className="divide-y">
          {RECORDS.map((record) => (
            <li key={record} className="px-4 py-2.5 font-mono text-xs">
              {record}
            </li>
          ))}
        </ul>
      </FadeScroll>
    </CardGrid>
  )
}
