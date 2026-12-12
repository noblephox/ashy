import { Stat, StatGrid } from "@/components/kit/stat"
import { num, withUnit } from "@/lib/format"

export function StatsExample() {
  return (
    <StatGrid>
      <Stat label="Total items" value={num(48)} hint="4 categories" />
      <Stat label="Active" value={num(36)} hint="75% of workspace" />
      <Stat
        label="Needs attention"
        value={num(8)}
        hint="5 degraded · 3 failed"
      />
      <Stat
        label="Avg latency"
        value={withUnit(84, "ms")}
        hint="p50 over last 24h"
      />
    </StatGrid>
  )
}
