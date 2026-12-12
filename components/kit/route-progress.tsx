"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const REVEAL_DELAY_MS = 80
const COMPLETE_MS = 160
const SAFETY_TIMEOUT_MS = 8000

const startListeners = new Set<(href: string) => void>()

/**
 * Notify `RouteProgress` that a programmatic navigation to `href` is starting
 * (e.g. `router.push` from `CommandPalette` / `useGuardedPush`).
 */
export function startRouteProgress(href: string) {
  for (const listener of startListeners) listener(href)
}

/**
 * Lightweight 2px top-edge route progress bar for `AppShell`.
 *
 * - Instant / cached navigations (< 80ms) stay completely silent (zero flash).
 * - Slower route hops smoothly reveal an accent hairline along the top of the
 *   workspace, complete to 100% on `pathname` commit, and fade out cleanly.
 * - Ignores external links, modified clicks, same-pathname query/hash updates,
 *   and `defaultPrevented` events.
 */
export function RouteProgress({ className }: { className?: string }) {
  const pathname = usePathname()
  const [phase, setPhase] = useState<"idle" | "loading" | "finishing">("idle")
  const [progress, setProgress] = useState(0)
  const [prevPathname, setPrevPathname] = useState(pathname)
  const pendingRef = useRef(false)
  const timersRef = useRef<{
    reveal: number | null
    trickle: number | null
    finish: number | null
    safety: number | null
  }>({ reveal: null, trickle: null, finish: null, safety: null })

  const clearTimers = () => {
    const t = timersRef.current
    if (t.reveal !== null) {
      window.clearTimeout(t.reveal)
      t.reveal = null
    }
    if (t.trickle !== null) {
      window.clearTimeout(t.trickle)
      t.trickle = null
    }
    if (t.finish !== null) {
      window.clearTimeout(t.finish)
      t.finish = null
    }
    if (t.safety !== null) {
      window.clearTimeout(t.safety)
      t.safety = null
    }
  }

  // Synchronous render-time completion when Next.js commits a new pathname.
  if (pathname !== prevPathname) {
    setPrevPathname(pathname)
    if (phase === "loading") {
      setPhase("finishing")
      setProgress(1)
    } else if (phase === "finishing") {
      setPhase("idle")
      setProgress(0)
    }
  }

  // Clear pending navigation timers whenever pathname commits (< 80ms fast nav,
  // including one started during the previous route's finishing fade).
  useEffect(() => {
    void pathname
    if (pendingRef.current) {
      pendingRef.current = false
      clearTimers()
    }
  }, [pathname])

  useEffect(() => {
    if (phase !== "finishing") return
    const timers = timersRef.current
    pendingRef.current = false
    clearTimers()
    timers.finish = window.setTimeout(() => {
      timers.finish = null
      setPhase("idle")
      setProgress(0)
    }, COMPLETE_MS)
    return () => {
      if (timers.finish !== null) {
        window.clearTimeout(timers.finish)
        timers.finish = null
      }
    }
  }, [phase])

  useEffect(() => {
    const beginForHref = (href: string) => {
      let nextUrl: URL
      try {
        nextUrl = new URL(href, window.location.href)
      } catch {
        return
      }
      if (nextUrl.origin !== window.location.origin) return
      if (nextUrl.pathname === window.location.pathname) return

      clearTimers()
      pendingRef.current = true
      setPhase((current) => (current === "finishing" ? "idle" : current))
      setProgress((current) => (current === 1 ? 0 : current))
      timersRef.current.reveal = window.setTimeout(() => {
        timersRef.current.reveal = null
        if (!pendingRef.current) return
        setPhase("loading")
        setProgress(0.22)
        timersRef.current.trickle = window.setTimeout(() => {
          timersRef.current.trickle = null
          if (!pendingRef.current) return
          setProgress(0.82)
        }, 40)
      }, REVEAL_DELAY_MS)

      timersRef.current.safety = window.setTimeout(() => {
        timersRef.current.safety = null
        pendingRef.current = false
        setPhase("idle")
        setProgress(0)
      }, SAFETY_TIMEOUT_MS)
    }

    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }
      const target = event.target as Element | null
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!anchor) return
      if (anchor.target && anchor.target !== "_self") return
      if (anchor.hasAttribute("download")) return
      if (
        anchor.getAttribute("aria-disabled") === "true" ||
        anchor.closest('[aria-disabled="true"], [inert]')
      ) {
        return
      }

      beginForHref(anchor.href)
    }

    startListeners.add(beginForHref)
    // Capture on documentElement so Next.js <Link>'s bubble-phase preventDefault
    // doesn't hide link clicks, while useLeaveGuard's document capture listener
    // (with stopPropagation) still blocks progress on dirty forms.
    document.documentElement.addEventListener("click", handleClick, {
      capture: true,
    })
    return () => {
      startListeners.delete(beginForHref)
      document.documentElement.removeEventListener("click", handleClick, {
        capture: true,
      })
      clearTimers()
    }
  }, [])

  if (phase === "idle") return null

  return (
    <div
      data-slot="route-progress"
      data-phase={phase}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 z-30 h-0.5 overflow-hidden",
        className
      )}
    >
      <div
        className={cn(
          "h-full w-full origin-left bg-primary-edge motion-reduce:transition-none",
          phase === "loading" &&
            "opacity-100 transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]",
          phase === "finishing" &&
            "opacity-0 transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
        )}
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  )
}
