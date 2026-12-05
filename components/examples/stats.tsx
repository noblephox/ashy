import { Stat, StatGrid } from "@/components/kit/stat"
import { num, withUnit } from "@/lib/format"

export function StatsExample() {
  return (
    <StatGrid>
      <Stat
        label="Total items"
        value={num(48)}
        hint="4 categories"
        href="/demo/items"
      />
      <Stat
        label="Active"
        value={num(36)}
        hint="75% of workspace"
        href="/demo/items?status=active"
      />
      <Stat
        label="Needs attention"
        value={num(8)}
        hint="5 degraded · 3 failed"
        href="/demo/items?status=degraded"
      />
      <Stat
        label="Avg latency"
        value={withUnit(84, "ms")}
        hint="p50 over last 24h"
        href="/demo/items"
      />
    </StatGrid>
  )
}
