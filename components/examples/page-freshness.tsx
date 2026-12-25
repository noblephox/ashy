"use client"

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react"
import { useRouter } from "next/navigation"

import { Freshness } from "@/components/kit/freshness"
import { usePoll } from "@/hooks/use-poll"

/** A refresh that hasn't landed by then counts as failed (it may still land). */
const GIVE_UP_MS = 20_000

/**
 * Freshness for a Server Component page: the page rendered the data, so a
 * refresh is `router.refresh()` (the server renders again, client state
 * stays). Every 30 s, paused in a hidden tab like any usePoll.
 *
 * The age counts from when a refresh *landed*, never from when it was asked
 * for: the refresh runs in a transition and the poll waits for it. One that
 * hasn't landed in 20 s shows "update failed · 2m old". (A server render
 * that throws is the route's error.tsx, which replaces the page.)
 */
export function PageFreshness({ every = 30_000 }: { every?: number }) {
  const router = useRouter()
  const [refreshing, startTransition] = useTransition()
  // The first answer is the render this page arrived with; capture its mount
  // time once on the client (never Date.now() during SSR/hydration).
  const [mountStore] = useState(() => {
    let at: number | null = null
    return {
      subscribe: () => () => {},
      getSnapshot: () => (at ??= Date.now()),
      getServerSnapshot: () => null as number | null,
    }
  })
  const mountedAt = useSyncExternalStore(
    mountStore.subscribe,
    mountStore.getSnapshot,
    mountStore.getServerSnapshot
  )
  const landed = useRef<(() => void) | null>(null)

  // The transition ends when the new render has committed.
  useEffect(() => {
    if (!refreshing && landed.current) {
      landed.current()
      landed.current = null
    }
  }, [refreshing])

  const poll = usePoll(
    async (signal) => {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error("Could not refresh the page.")),
          GIVE_UP_MS
        )
        const onLand = () => {
          clearTimeout(timer)
          resolve()
        }
        signal.addEventListener("abort", () => {
          clearTimeout(timer)
          if (landed.current === onLand) landed.current = null
        })
        landed.current = onLand
        startTransition(() => router.refresh())
      })
    },
    { every, delayFirst: true }
  )
  return (
    <Freshness
      updatedAt={poll.updatedAt ?? mountedAt}
      loading={poll.loading}
      polling={poll.polling}
      error={poll.error}
      onRefresh={poll.reload}
    />
  )
}
