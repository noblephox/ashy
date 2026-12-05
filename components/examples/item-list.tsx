import { Fragment } from "react"

import { StatusBadge } from "@/components/kit/status-badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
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
    initials: "AO",
    actor: "Amina Okafor",
    summary: "Promoted batch runner to v2.14",
    status: { label: "Ok", tone: "ok" as const },
  },
  {
    id: "2",
    initials: "EV",
    actor: "Elena Vance",
    summary: "Retried 4 stalled webhook deliveries",
    status: { label: "Warn", tone: "warn" as const },
  },
  {
    id: "3",
    initials: "MK",
    actor: "Marcus Kim",
    summary: "Paused nightly backfill window",
    status: { label: "Paused", tone: "neutral" as const },
  },
]

export function ItemListExample() {
  return (
    <div className="surface max-w-lg overflow-clip">
      <ItemGroup className="gap-0">
        {EVENTS.map((ev, index) => (
          <Fragment key={ev.id}>
            {index > 0 ? <ItemSeparator className="my-0" /> : null}
            <Item
              role="listitem"
              size="sm"
              className="rounded-none border-0 px-4 py-3"
            >
              <ItemMedia>
                <Avatar size="sm">
                  <AvatarFallback>{ev.initials}</AvatarFallback>
                </Avatar>
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{ev.summary}</ItemTitle>
                <ItemDescription className="text-xs">
                  by {ev.actor}
                </ItemDescription>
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
