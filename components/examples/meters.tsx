import { Meter, MeterStack } from "@/components/kit/meter"
import { percent, withUnit } from "@/lib/format"

const QUOTAS = [
  { label: "Storage quota", value: 42.6, max: 50, format: (n: number) => withUnit(n, "GB") },
  { label: "API rate limit", value: 4_650, max: 5_000, note: "Resets at top of hour" },
  { label: "Worker slots", value: 18, max: 32 },
]

export function MetersExample() {
  return (
    <div className="surface grid gap-5 p-(--surface-pad) sm:grid-cols-2">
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
      <div className="grid gap-1.5 sm:col-span-2 sm:max-w-xs">
        <span className="text-xs font-medium text-muted-foreground">
          Inline table-cell pair (<code>MeterStack</code>)
        </span>
        <MeterStack>
          <Meter variant="inline" label="CPU" value={64} max={100} warnAt={0.85} />
          <Meter variant="inline" label="Memory" value={91} max={100} warnAt={0.85} />
        </MeterStack>
      </div>
    </div>
  )
}
