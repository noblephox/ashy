import { Definition, DefinitionList } from "@/components/kit/definition"
import {
  defineStatuses,
  StatusBadge,
  statusOf,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Card, CardContent } from "@/components/ui/card"

const STATES = defineStatuses({ active: { tone: "ok", label: "active" } })

export function DefinitionExample() {
  return (
    <Card>
      <CardContent>
        <DefinitionList columns={3}>
          <Definition label="State">
            <StatusBadge look={statusOf(STATES, "active")} />
          </Definition>
          <Definition label="Plan" hint="Billing plan, changes at the next cycle">
            <Tag>team</Tag>
          </Definition>
          <Definition label="Owner">billing@example.com</Definition>
        </DefinitionList>
      </CardContent>
    </Card>
  )
}
