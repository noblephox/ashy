"use client"

import { CardList } from "@/components/kit/card-list"
import { LinkCard } from "@/components/kit/link-card"
import { StatusBadge, defineStatuses } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"

const GROUP_STATUS = defineStatuses({
  active: { tone: "ok", label: "Active" },
  degraded: { tone: "warn", label: "Degraded" },
  paused: { tone: "neutral", label: "Paused" },
})

type Group = {
  name: string
  status: keyof typeof GROUP_STATUS
  region: string
  health: number
  streams: number
}

const GROUPS: Group[] = [
  ["EU Payments", "active", "EU-WEST", 99.4, 12],
  ["US Checkout", "degraded", "US-EAST", 94.2, 18],
  ["AP Backfill", "paused", "AP-SOUTH", 100, 6],
  ["EU Search", "active", "EU-WEST", 98.1, 9],
  ["US Ingest", "active", "US-EAST", 97.6, 24],
  ["AP Edge", "degraded", "AP-SOUTH", 92.8, 4],
  ["EU Exports", "active", "EU-WEST", 99.9, 3],
  ["US Webhooks", "active", "US-EAST", 98.7, 15],
].map(([name, status, region, health, streams]) => ({
  name,
  status,
  region,
  health,
  streams,
})) as Group[]

/** Entry cards: a table drawn as cards. Arrow keys move between cards. */
export function LinkCardExample() {
  return (
    <CardList
      label="Alert groups"
      rows={GROUPS}
      getRowId={(group) => group.name}
      pageSize={6}
      pageSizeOptions={[6, 12, 24]}
      sorts={[
        { id: "name", label: "Name", value: (group) => group.name },
        { id: "health", label: "Health", value: (group) => group.health },
      ]}
      empty="No groups yet"
      renderCard={(group) => (
        <LinkCard
          href="/demo/groups"
          title={group.name}
          badge={<StatusBadge look={GROUP_STATUS[group.status]} />}
          tags={<Tag>{group.region}</Tag>}
          facts={[
            { label: "Health", value: `${group.health}%` },
            { label: "Streams", value: group.streams },
          ]}
        />
      )}
    />
  )
}
