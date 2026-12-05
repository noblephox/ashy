import { Meter } from "@/components/kit/meter"
import { percent, withUnit } from "@/lib/format"

const QUOTAS = [
  { label: "Storage quota", value: 42.6, max: 50, format: (n: number) => withUnit(n, "GB") },
  { label: "API rate limit", value: 4_650, max: 5_000, note: "Resets at top of hour" },
  { label: "Worker slots", value: 18, max: 32 },
]

export function MetersExample() {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {QUOTAS.map((quota) => (
        <Meter
          key={quota.label}
          label={quota.label}
          value={quota.value}
          max={quota.max}
          warnAt={0.85}
          format={quota.format}
          note={quota.note}
        />
      ))}
      <Meter
        label="Sync success rate"
        value={0.94}
        max={1}
        format={(n) => percent(n, 0)}
        note="Share of the last 100 scheduled syncs that succeeded"
      />
    </div>
  )
}
