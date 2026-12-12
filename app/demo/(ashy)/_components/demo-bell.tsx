"use client"

import { useCallback, useEffect, useState } from "react"

import { useNow } from "@/components/kit/ashy-context"
import { NotificationsBell } from "@/components/kit/notifications-bell"
import { toast } from "@/components/ui/toast"
import { describeError } from "@/lib/api"
import { demoApi } from "@/app/demo/_lib/api"
import type { DemoNotification } from "@/app/demo/_lib/store"

export const DEMO_NOTIFICATIONS_EVENT = "ashy:demo-notifications"

function notifyBellChange(next: readonly DemoNotification[]) {
  window.dispatchEvent(
    new CustomEvent<readonly DemoNotification[]>(DEMO_NOTIFICATIONS_EVENT, {
      detail: next,
    })
  )
}

export function DemoBell({
  initial,
}: {
  initial: readonly DemoNotification[]
}) {
  const [items, setItems] = useState<readonly DemoNotification[]>(initial)

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const next = await demoApi.notifications(signal)
      setItems(next)
      notifyBellChange(next)
    } catch {
      // Keep the last known list on transient polling errors.
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh(controller.signal)
      }
    }, 30_000)
    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [refresh])

  const unread = items.filter((n) => !n.read).length
  // The demo clock (AshyProvider), so a notice reads the same age here as
  // its event does in Activity.
  const now = useNow()

  return (
    <NotificationsBell
      unread={unread}
      now={now}
      items={items.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.detail,
        at: n.at,
        tone: n.tone,
        href: n.href,
        read: n.read,
      }))}
      allHref="/demo/activity"
      allLabel="Open Activity"
      onMarkRead={async (item, read) => {
        try {
          const next = await demoApi.markNotificationsRead(
            String(item.id),
            read
          )
          setItems(next)
          notifyBellChange(next)
        } catch (err) {
          toast.add({
            title: "Could not update notification",
            description: describeError(err),
            type: "error",
          })
        }
      }}
      onMarkAllRead={async () => {
        try {
          const next = await demoApi.markNotificationsRead(undefined, true)
          setItems(next)
          notifyBellChange(next)
        } catch (err) {
          toast.add({
            title: "Could not mark notifications read",
            description: describeError(err),
            type: "error",
          })
        }
      }}
    />
  )
}
