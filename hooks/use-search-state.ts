"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"

import { syncTrailUrl } from "@/lib/nav-trail"

/**
 * Filters, sort and page that belong in the URL, so Back, reload and shared
 * links restore them. Writes with history.replaceState, which Next keeps in
 * sync with useSearchParams without a navigation (no lost keystrokes, no
 * scroll jump, no history entry per change). Defaults are left out of the URL.
 *
 * Next applies the replaced URL to useSearchParams in a transition, which a
 * busy page can hold back for a moment; the values just written are returned
 * at once (until the URL catches up), so chips and selects never lag.
 *
 * The component reading it must sit inside <Suspense>.
 *
 *   const [params, setParams] = useSearchState({ q: "", state: "all" })
 *   setParams({ q: "billing" })
 */
type PendingSearch<K extends string> = {
  targetKey: string
  inFlight: readonly string[]
  values: Partial<Record<K, string>>
}

export function preserveUserHistoryState(state: unknown): unknown {
  if (!state || typeof state !== "object") return state
  // Next.js treats a replaceState payload with its own __NA / _N markers as an
  // internal call and skips syncing useSearchParams(). Strip those markers so
  // Next copies its internal fields fresh and updates useSearchParams(), while
  // keeping user/kit marks such as LeaveGuard's __kitLeaveGuard.
  const copy: Record<string, unknown> = {}
  let hasUserKey = false
  for (const [key, value] of Object.entries(state)) {
    if (key === "__NA" || key === "_N" || key.startsWith("__PRIVATE_NEXTJS_")) {
      continue
    }
    copy[key] = value
    hasUserKey = true
  }
  return hasUserKey ? copy : null
}

function mergePending<K extends string>(
  prev: PendingSearch<K> | null,
  seen: string,
  qs: string,
  written: Partial<Record<K, string>>
): PendingSearch<K> {
  const carry =
    prev !== null && seen !== prev.targetKey && prev.inFlight.includes(seen)
  const base = carry ? prev.inFlight : [seen]
  const inFlight = base.includes(qs) ? base : [...base, qs]
  return {
    targetKey: qs,
    inFlight,
    values: { ...(carry ? prev.values : {}), ...written },
  }
}

export function useSearchState<K extends string>(
  defaults: Record<K, string>,
  options?: {
    /** Optional key prefix for pages with multiple URL-backed tables (e.g. `prefix: "orders"` -> `orders_page`). */
    prefix?: string
  }
): [Record<K, string>, (next: Partial<Record<K, string>>) => void] {
  const cleanPrefix = options?.prefix?.replace(/_+$/, "") ?? ""
  const prefix = cleanPrefix ? `${cleanPrefix}_` : ""
  const search = useSearchParams()
  const pathname = usePathname()
  const latestDefaults = useRef(defaults)
  useEffect(() => {
    latestDefaults.current = defaults
  })

  // Track only this hook's own keys so sibling prefixed useSearchState hooks on
  // the same page never drop each other's optimistic overlay during concurrent updates.
  const ownKeys = Object.keys(defaults) as K[]
  const ownSlice = (source: URLSearchParams) => {
    const out = new URLSearchParams()
    for (const key of ownKeys) {
      const paramKey = `${prefix}${key}`
      const v = source.get(paramKey)
      if (v !== null) out.set(paramKey, v)
    }
    return out.toString()
  }
  const searchKey = ownSlice(search)
  const [pending, setPending] = useState<PendingSearch<K> | null>(null)
  const [prevSearchKey, setPrevSearchKey] = useState(searchKey)
  if (prevSearchKey !== searchKey) {
    setPrevSearchKey(searchKey)
    if (
      pending &&
      (searchKey === pending.targetKey || !pending.inFlight.includes(searchKey))
    ) {
      setPending(null)
    }
  }
  const overlay: Partial<Record<K, string>> =
    pending &&
    searchKey !== pending.targetKey &&
    pending.inFlight.includes(searchKey)
      ? pending.values
      : {}
  const latestSearch = useRef(searchKey)
  useEffect(() => {
    latestSearch.current = searchKey
  })

  const values = Object.fromEntries(
    ownKeys.map((key) => [
      key,
      overlay[key] ?? search.get(`${prefix}${key}`) ?? defaults[key],
    ])
  ) as Record<K, string>

  const set = useCallback(
    (next: Partial<Record<K, string>>) => {
      const prevQs = window.location.search.replace(/^\?/, "")
      const params = new URLSearchParams(window.location.search)
      const seen = latestSearch.current
      const written: Partial<Record<K, string>> = {}
      for (const [key, value] of Object.entries(next) as [K, string][]) {
        const paramKey = `${prefix}${key}`
        if (
          value === undefined ||
          value === "" ||
          value === latestDefaults.current[key]
        ) {
          params.delete(paramKey)
          written[key] = latestDefaults.current[key]
        } else {
          params.set(paramKey, value)
          written[key] = value
        }
      }
      const qs = params.toString()
      if (qs === prevQs) return
      const ownNext = new URLSearchParams()
      for (const key of Object.keys(latestDefaults.current) as K[]) {
        const paramKey = `${prefix}${key}`
        const v = params.get(paramKey)
        if (v !== null) ownNext.set(paramKey, v)
      }
      setPending((p) => mergePending(p, seen, ownNext.toString(), written))
      const hash = window.location.hash
      // Keep user/kit marks (LeaveGuard) without re-sending Next's internal
      // __NA/_N flags, which would cause Next to skip syncing useSearchParams().
      window.history.replaceState(
        preserveUserHistoryState(window.history.state),
        "",
        `${qs ? `${pathname}?${qs}` : pathname}${hash}`
      )
      // "Back to ..." returns with these filters (the trail's top entry).
      syncTrailUrl()
    },
    [pathname, prefix, setPending]
  )

  return [values, set]
}
