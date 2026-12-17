import { CardGrid } from "@/components/kit/layout"
import { LinkCard } from "@/components/kit/link-card"
import { StatusBadge, defineStatuses } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"

const GROUP_STATUS = defineStatuses({
  active: { tone: "ok", label: "Active" },
  degraded: { tone: "warn", label: "Degraded" },
  paused: { tone: "neutral", label: "Paused" },
})

const GROUPS = [
  {
    id: "eu-payments",
    name: "EU Payments",
    status: "active" as const,
    region: "EU-WEST",
    policy: "EU Payments SLA",
    health: "99.4%",
    streams: "12",
    incidents: "0",
  },
  {
    id: "us-checkout",
    name: "US Checkout",
    status: "degraded" as const,
    region: "US-EAST",
    policy: "US Checkout SLA",
    health: "94.2%",
    streams: "18",
    incidents: "2",
  },
  {
    id: "ap-backfill",
    name: "AP Backfill",
    status: "paused" as const,
    region: "AP-SOUTH",
    policy: "Batch Relaxed",
    health: "100%",
    streams: "6",
    incidents: "0",
  },
]

/**
 * Entry cards for a small browseable collection (~6-24 entities) that reads
 * better side by side than in a table. Arrow keys move between cards.
 */
export function LinkCardExample() {
  return (
    <CardGrid density="entries">
      {GROUPS.map((group) => (
        <LinkCard
          key={group.id}
          href="/demo/groups"
          title={group.name}
          badge={<StatusBadge look={GROUP_STATUS[group.status]} />}
          tags={<Tag>{group.region}</Tag>}
          note={`Policy: ${group.policy}`}
          facts={[
            { label: "Health", value: group.health },
            { label: "Streams", value: group.streams },
            { label: "Open alerts", value: group.incidents },
          ]}
        />
      ))}
    </CardGrid>
  )
}
