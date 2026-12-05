import {
  StatusBadge,
  StatusDot,
  defineStatuses,
} from "@/components/kit/status-badge"

const ITEM_STATUS = defineStatuses({
  active: { tone: "ok", label: "active" },
  degraded: { tone: "warn", label: "degraded" },
  paused: { tone: "neutral", label: "paused" },
  failed: { tone: "danger", label: "failed" },
  syncing: { tone: "info", label: "syncing", busy: true },
})

export function StatusBadgesExample() {
  const looks = Object.values(ITEM_STATUS)
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-2">
        {looks.map((look) => (
          <StatusBadge key={look.label} look={look} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {looks.map((look) => (
          <StatusDot key={look.label} look={look} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        Counts in a summary:
        <StatusBadge look={ITEM_STATUS.failed} title="3 items failed">
          3
        </StatusBadge>
        <StatusBadge look={ITEM_STATUS.degraded} title="5 items degraded">
          5
        </StatusBadge>
        <StatusBadge look={ITEM_STATUS.active} title="36 items active">
          36
        </StatusBadge>
      </div>
    </div>
  )
}
