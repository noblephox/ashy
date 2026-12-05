"use client"

import { useCallback, useEffect, useState } from "react"

import { NotificationsBell } from "@/components/kit/notifications-bell"
import { demoApi } from "@/lib/demo-api"
import { DEMO_NOW, type DemoNotification } from "@/lib/demo-store"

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

  return (
    <NotificationsBell
      unread={unread}
      now={DEMO_NOW}
      items={items.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.detail,
        at: n.at,
        href: n.href,
        read: n.read,
      }))}
      allHref="/demo/items?attention=1"
      allLabel="Open attention items"
      onMarkRead={async (item, read) => {
        const next = await demoApi.markRead(String(item.id), read)
        setItems(next)
      }}
      onMarkAllRead={async () => {
        const next = await demoApi.markRead(undefined, true)
        setItems(next)
      }}
    />
  )
}
