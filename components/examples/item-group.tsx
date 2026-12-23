import { Fragment } from "react"
import { PauseIcon, RocketIcon, RotateCwIcon } from "lucide-react"

import { StatusBadge } from "@/components/kit/status-badge"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item"

const EVENTS = [
  {
    id: "1",
    icon: RocketIcon,
    actor: "Amina Okafor",
    summary: "Promoted batch runner to v2.14",
    status: { label: "Ok", tone: "ok" as const },
  },
  {
    id: "2",
    icon: RotateCwIcon,
    actor: "Elena Vance",
    summary: "Retried 4 stalled webhook deliveries",
    status: { label: "Warn", tone: "warn" as const },
  },
  {
    id: "3",
    icon: PauseIcon,
    actor: "Marcus Kim",
    summary: "Paused nightly backfill window",
    status: { label: "Paused", tone: "neutral" as const },
  },
]

export function ItemGroupExample() {
  return (
    <div className="surface max-w-lg overflow-clip">
      <ItemGroup className="gap-0">
        {EVENTS.map((ev, index) => (
          <Fragment key={ev.id}>
            {index > 0 ? <ItemSeparator className="my-0" /> : null}
            <Item variant="row" size="sm">
              <ItemMedia variant="icon">
                <ev.icon aria-hidden />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{ev.summary}</ItemTitle>
                <ItemDescription>by {ev.actor}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <StatusBadge look={ev.status} />
              </ItemActions>
            </Item>
          </Fragment>
        ))}
      </ItemGroup>
    </div>
  )
}
