import { Facts } from "@/components/kit/facts"
import { OverflowList } from "@/components/kit/overflow-list"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { money } from "@/lib/format"

const TEAMS = ["Billing", "Platform", "Support"]

export function FactsExample() {
  return (
    <Facts
      items={[
        { label: "Created", value: <Time iso="2026-09-02T08:15:00Z" /> },
        { label: "Seats", value: "18 of 25", hint: "7 free" },
        { label: "Region", value: "EU West" },
        { label: "Last invoice", value: money(1240.5) },
        // What it belongs to: chips stand only in a last, wide fact.
        {
          label: "Teams",
          wide: true,
          value: (
            <OverflowList lines={1} noun="teams" texts={TEAMS}>
              {TEAMS.map((team) => (
                <Tag key={team}>{team}</Tag>
              ))}
            </OverflowList>
          ),
        },
      ]}
    />
  )
}
