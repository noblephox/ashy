"use client"

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react"
import { usePathname } from "next/navigation"

type CrumbContextValue = {
  /** Breadcrumb names for path segments, set by pages (SetCrumb). */
  crumbs: Record<string, string>
  setCrumb: (segment: string, label: string | null) => void
}

type AshyContextValue = CrumbContextValue & {
  /**
   * The server's `now` (ISO), fetched once by the panel layout. "Today",
   * relative ages and slot times are measured against it on SSR and initial
   * hydration so both agree; after mount `useNow` advances with the shared
   * minute clock so relative times tick live. null: `useNow` uses the browser
   * clock once hydrated (never during the server render).
   */
  now: string | null
}

// Split NowContext from CrumbContext so <SetCrumb> updates never re-render
// every <Time> leaf on the page.
const NowContext = createContext<string | null>(null)
const CrumbContext = createContext<CrumbContextValue>({
  crumbs: {},
  setCrumb: () => {},
})

/**
 * Mounted once by the panel's layout, around AppShell:
 *
 *   <AshyProvider now={new Date().toISOString()}>
 *     <AppShell breadcrumb={<AshyBreadcrumb groups={nav} home="/" />} ...>
 */
export function AshyProvider({
  now = null,
  children,
}: {
  now?: string | null
  children: React.ReactNode
}) {
  const pathname = usePathname() ?? ""
  const [crumbs, setCrumbs] = useState<Record<string, string>>({})
  const [seenPathname, setSeenPathname] = useState(pathname)
  if (seenPathname !== pathname) {
    setSeenPathname(pathname)
    if (pathname) {
      const segments = new Set(pathname.split("/").filter(Boolean))
      const entries = Object.entries(crumbs)
      const kept = entries.filter(([segment]) => segments.has(segment))
      if (kept.length !== entries.length) {
        setCrumbs(Object.fromEntries(kept))
      }
    }
  }
  // Stable, so a page's SetCrumb effect runs once per label, not per change.
  const setCrumb = useCallback((segment: string, label: string | null) => {
    setCrumbs((current) => {
      if (label === null) {
        if (!(segment in current)) return current
        const next = { ...current }
        delete next[segment]
        return next
      }
      return current[segment] === label
        ? current
        : { ...current, [segment]: label }
    })
  }, [])
  const crumbValue = useMemo<CrumbContextValue>(
    () => ({ crumbs, setCrumb }),
    [crumbs, setCrumb]
  )
  return (
    <NowContext value={now}>
      <CrumbContext value={crumbValue}>{children}</CrumbContext>
    </NowContext>
  )
}

// One shared browser minute clock. Read through useSyncExternalStore, whose
// server snapshot is null so the server render and hydration agree; the client
// subscribes after mount and ticks every minute.
let clientClockMs: number | null = null
const nowAnchors = new Map<string, number>()
const clockListeners = new Set<() => void>()
let clockTimer: ReturnType<typeof setInterval> | null = null
function subscribeClock(listener: () => void) {
  if (!clockListeners.size) {
    clientClockMs = Date.now()
    clockTimer = setInterval(() => {
      clientClockMs = Date.now()
      for (const l of clockListeners) l()
    }, 60_000)
  }
  clockListeners.add(listener)
  return () => {
    clockListeners.delete(listener)
    if (!clockListeners.size && clockTimer) {
      clearInterval(clockTimer)
      clockTimer = null
    }
  }
}
const readClockMs = () => clientClockMs ?? (clientClockMs = Date.now())
const serverClockMs = () => null

/**
 * The panel's `now` as ISO: seeded from the server's `now` (AshyProvider) so
 * SSR and hydration agree, then advancing with the shared minute clock after
 * mount so `<Time mode="ago">` and `<RelativeTime>` tick live. Without a
 * server `now`, returns null during SSR/hydration and the browser clock after.
 */
export function useNow(): string | null {
  const now = useContext(NowContext)
  const clockMs = useSyncExternalStore(
    subscribeClock,
    readClockMs,
    serverClockMs
  )
  if (clockMs === null) return now
  if (now === null) return new Date(clockMs).toISOString()
  const base = Date.parse(now)
  if (!Number.isFinite(base)) return new Date(clockMs).toISOString()
  let anchor = nowAnchors.get(now)
  if (anchor === undefined) {
    anchor = clockMs
    if (nowAnchors.size > 32) nowAnchors.clear()
    nowAnchors.set(now, anchor)
  }
  const elapsed = Math.max(0, clockMs - anchor)
  return new Date(base + elapsed).toISOString()
}

export function useAshy(): AshyContextValue {
  const now = useContext(NowContext)
  const { crumbs, setCrumb } = useContext(CrumbContext)
  return useMemo(() => ({ now, crumbs, setCrumb }), [now, crumbs, setCrumb])
}
