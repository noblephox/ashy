"use client"

import { useState } from "react"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  TriangleAlertIcon,
} from "lucide-react"

import {
  NotificationsBell,
  type Notification,
} from "@/components/kit/notifications-bell"

const NOW = "2026-11-21T10:00:00Z"

const SAMPLE: Notification[] = [
  {
    id: 1,
    title: "export-bundler failed",
    body: "Batch failed after 3 retries; pending records remain queued.",
    read: false,
    at: "2026-11-21T09:52:00Z",
    icon: CircleAlertIcon,
    href: "/demo/items/item-010",
    hrefLabel: "Open item",
  },
  {
    id: 2,
    title: "order-webhook degraded",
    body: "Delivery latency p95 above 250 ms for 10 minutes.",
    read: false,
    at: "2026-11-21T08:10:00Z",
    icon: TriangleAlertIcon,
    href: "/demo/items/item-006",
    hrefLabel: "Open item",
  },
  {
    id: 3,
    title: "invoice-dispatcher recovered",
    read: true,
    at: "2026-11-20T17:30:00Z",
    icon: CircleCheckIcon,
  },
]

export function NotificationsBellExample() {
  const [items, setItems] = useState(SAMPLE)
  const unread = items.filter((item) => !item.read).length
  return (
    <div className="flex justify-end">
      <NotificationsBell
        label="Workspace alerts"
        items={items}
        unread={unread}
        now={NOW}
        onMarkRead={(item, read) =>
          setItems((all) =>
            all.map((one) => (one.id === item.id ? { ...one, read } : one))
          )
        }
        onMarkAllRead={() =>
          setItems((all) => all.map((one) => ({ ...one, read: true })))
        }
      />
    </div>
  )
}
