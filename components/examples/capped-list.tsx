"use client"

import { CappedList, FadeScroll } from "@/components/kit/capped-list"
import { CardGrid } from "@/components/kit/layout"
import {
  CARD_BLEED,
  CARD_INSET,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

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

const PREVIEW_ITEMS = [
  "export-bundler failed: upstream timeout",
  "order-webhook degraded: latency 310\u00a0ms",
  "audit-archiver degraded: queue backlog",
  "tax-reconciler failed: worker stopped",
]

const RECORDS = Array.from(
  { length: 24 },
  (_, i) => `record-${String(i + 1).padStart(3, "0")}`
)

/**
 * Bounded list modes:
 * 1. Inline expand (`CappedList`, up to `maxExpand = 30`) for a short detail
 *    list with no separate list route.
 * 2. Route-link preview (`CappedList` with `moreHref` + `total`) when a full
 *    list route exists: one "View all N" link, never paired with inline expand.
 * 3. Fixed-frame scroll (`FadeScroll` inside a Card body, popover, or Drawer).
 */
export function CappedListExample() {
  return (
    <div className="grid gap-6">
      <CardGrid cols={2}>
        <div className="grid content-start gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            Inline expand (no dedicated list route)
          </p>
          <CappedList
            id="open-alerts"
            label="Open alerts"
            items={ALERTS}
            cap={4}
            maxExpand={30}
            noun="alerts"
            density="compact"
            getKey={(alert) => alert}
            itemClassName="text-sm"
            renderItem={(alert) => alert}
          />
        </div>
        <div className="grid content-start gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            Route-link preview (backed by a full list page)
          </p>
          <CappedList
            id="attention-preview"
            label="Attention preview"
            items={PREVIEW_ITEMS}
            cap={4}
            total={18}
            moreHref="/demo/items?attention=1"
            noun="items"
            density="compact"
            getKey={(item) => item}
            itemClassName="text-sm"
            renderItem={(item) => item}
          />
        </div>
      </CardGrid>

      <Card>
        <CardHeader>
          <CardTitle as="h3">Recent records (FadeScroll in a fixed frame)</CardTitle>
          <CardDescription>
            FadeScroll lives only inside a fixed-frame container (card body,
            popover, Drawer, or sticky aside), defaulting to max-h-72.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FadeScroll
            label="Recent records"
            flush
            className={cn("rounded-none border-t border-(--divider)", CARD_BLEED)}
          >
            <ul className="divide-y">
              {RECORDS.map((record) => (
                <li
                  key={record}
                  translate="no"
                  className={cn(
                    "py-2.5 font-mono text-xs leading-5",
                    CARD_INSET
                  )}
                >
                  {record}
                </li>
              ))}
            </ul>
          </FadeScroll>
        </CardContent>
      </Card>
    </div>
  )
}
