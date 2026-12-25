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
  /** null when the layout could not read them: the bell asks itself. */
  initial: readonly DemoNotification[] | null
}) {
  const [items, setItems] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  // A later render of the layout had them.
  if (items === null && initial !== null) setItems(initial)
  const unknown = items === null

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const next = await demoApi.notifications(signal)
      setItems(next)
      notifyBellChange(next)
    } catch (err) {
      // Said only while there is no list: a failed poll keeps the last one.
      if (!signal?.aborted)
        setError(`Could not load notifications: ${describeError(err)}`)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const first = unknown
      ? window.setTimeout(() => void refresh(controller.signal))
      : undefined
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh(controller.signal)
      }
    }, 30_000)
    return () => {
      controller.abort()
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [refresh, unknown])

  const unread = items?.filter((n) => !n.read).length ?? 0
  // The demo clock (AshyProvider), so a notice reads the same age here as
  // its event does in Activity.
  const now = useNow()

  return (
    <NotificationsBell
      unread={unread}
      now={now}
      error={unknown ? error : null}
      onRetry={() => refresh()}
      items={
        items?.map((n) => ({
          id: n.id,
          title: n.title,
          body: n.detail,
          at: n.at,
          tone: n.tone,
          href: n.href,
          read: n.read,
        })) ?? null
      }
      allHref="/demo/activity"
      allLabel="Open activity"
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
