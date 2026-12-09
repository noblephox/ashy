"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { ChevronLeftIcon } from "lucide-react"

import { toastsOnPageChange } from "@/components/ui/toast"
import {
  getServerTrailSnapshot,
  getTrailSnapshot,
  recordTrailVisit,
  retitleTrail,
  subscribeTrail,
  syncTrailUrl,
  trailLabel,
  type TrailEntry,
} from "@/lib/nav-trail"
import { ashyStorageKey } from "@/lib/utils"

export { syncTrailUrl, trailLabel, type TrailEntry }

/*
 * Scroll memory: the page scroller is #main, not the window, so
 * Next's own scroll restoration does nothing and every return to a long list
 * landed at the top. Each URL's #main.scrollTop is kept (sessionStorage);
 * coming back to it (browser Back / Forward, or BackButton) restores it once
 * the list has rendered tall enough, and focuses the row link of the page
 * you left. Any other navigation starts at the top (ShellScrollReset).
 */
const SCROLL_KEY = ashyStorageKey("scroll")
const SCROLL_SAVE_DEBOUNCE_MS = 150
let positions: Record<string, number> = {}
let positionsLoaded = false
/** When popstate or a BackButton click asked the next arrival to restore. */
let restoreAt = 0
const askRestore = () => {
  restoreAt = Date.now()
}

function loadPositions() {
  if (positionsLoaded || typeof window === "undefined") return
  positionsLoaded = true
  try {
    const raw = window.sessionStorage.getItem(SCROLL_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (parsed && typeof parsed === "object")
      positions = parsed as Record<string, number>
  } catch {
    positions = {}
  }
}

function savePositions() {
  try {
    const keys = Object.keys(positions)
    // Keep it small: the last 60 URLs.
    if (keys.length > 60)
      for (const k of keys.slice(0, keys.length - 60)) delete positions[k]
    window.sessionStorage.setItem(SCROLL_KEY, JSON.stringify(positions))
  } catch {
    // storage off: memory for this page load only
  }
}

const currentUrl = () => window.location.pathname + window.location.search

function useScrollMemory(url: string, pathname: string) {
  const left = useRef<string | null>(null)
  // Record #main's position for the current URL (debounced writes to storage).
  useEffect(() => {
    loadPositions()
    let frame = 0
    let saveTimer = 0
    let dirty = false
    const flush = () => {
      if (saveTimer) {
        window.clearTimeout(saveTimer)
        saveTimer = 0
      }
      if (!dirty) return
      dirty = false
      savePositions()
    }
    const scheduleSave = () => {
      dirty = true
      if (saveTimer) window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(() => {
        saveTimer = 0
        if (!dirty) return
        dirty = false
        savePositions()
      }, SCROLL_SAVE_DEBOUNCE_MS)
    }
    // Captured on the document: #main may not exist yet when the recorder
    // mounts (it streams in with the shell) and scroll events don't bubble.
    const onScroll = (event: Event) => {
      const main = event.target
      if (!(main instanceof HTMLElement) || main.id !== "main" || frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        positions[currentUrl()] = main.scrollTop
        scheduleSave()
      })
    }
    const onPop = askRestore
    document.addEventListener("scroll", onScroll, {
      passive: true,
      capture: true,
    })
    window.addEventListener("popstate", onPop)
    window.addEventListener("pagehide", flush)
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true })
      window.removeEventListener("popstate", onPop)
      window.removeEventListener("pagehide", flush)
      window.cancelAnimationFrame(frame)
      flush()
    }
  }, [])
  // Arriving: restore when this is a way back.
  useEffect(() => {
    const from = left.current
    left.current = pathname
    // Only an arrival right after the way back was taken (a hash-only
    // popstate must not make a later link click restore).
    // 10s, not less: a slow backend can take seconds to render the list, and
    // the reader scrolling, touching or typing stops the restore anyway.
    if (Date.now() - restoreAt > 10_000) return
    restoreAt = 0
    loadPositions()
    const target = positions[url] ?? 0
    const main = document.getElementById("main")
    if (!main) return
    let finished = false
    let scrolled = false
    let observer: MutationObserver | null = null
    let resizeObserver: ResizeObserver | null = null
    let deadline = 0
    let missingRowTimer = 0

    function finish() {
      if (finished) return
      finished = true
      observer?.disconnect()
      resizeObserver?.disconnect()
      window.clearTimeout(deadline)
      window.clearTimeout(missingRowTimer)
      main?.removeEventListener("wheel", stop)
      main?.removeEventListener("touchstart", stop)
      window.removeEventListener("keydown", stop)
    }

    const stop = () => {
      finish()
    }
    // The reader scrolling meanwhile wins.
    main.addEventListener("wheel", stop, { passive: true, once: true })
    main.addEventListener("touchstart", stop, { passive: true, once: true })
    window.addEventListener("keydown", stop, { once: true })

    // Back on the list: the row you left gets focus (keyboard users carry
    // on there). The list may still be its loading skeleton when the
    // position is reached (a 0 scroll is reached at once), so keep looking
    // for the row until the page has rows, and only then give up.
    const rowLeft = () =>
      Array.from(
        main.querySelectorAll<HTMLAnchorElement>("a[data-row-link]")
      ).find(
        (a) =>
          new URL(a.href, window.location.href).pathname === from &&
          // A list may draw a row twice (table and phone cards): the shown one.
          a.getClientRects().length > 0
      )
    const hasRows = () => !!main.querySelector("a[data-row-link]")

    const attempt = () => {
      if (finished) return
      if (!scrolled) {
        if (main.scrollHeight - main.clientHeight + 1 < target) return
        main.scrollTo({ top: target })
        scrolled = true
      }
      if (!from) {
        finish()
        return
      }
      const row = rowLeft()
      if (row) {
        // The shell put focus on the h1 meanwhile; the row wins, unless
        // the reader has moved it somewhere else.
        const active = document.activeElement
        if (
          !active ||
          active === document.body ||
          active === main ||
          active.tagName === "H1"
        )
          row.focus({ preventScroll: true })
        finish()
        return
      }
      // Rows are there but not this one (another page of the list): allow a
      // brief moment for responsive layout, then give up.
      if (hasRows() && !missingRowTimer) {
        missingRowTimer = window.setTimeout(finish, 200)
      }
    }

    if (typeof MutationObserver !== "undefined") {
      observer = new MutationObserver(attempt)
      observer.observe(main, { childList: true, subtree: true })
    }
    let resizeRaf = 0
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        cancelAnimationFrame(resizeRaf)
        resizeRaf = requestAnimationFrame(attempt)
      })
      resizeObserver.observe(main)
    }
    deadline = window.setTimeout(finish, 10_000)
    attempt()

    return () => {
      cancelAnimationFrame(resizeRaf)
      finish()
    }
  }, [url, pathname])
}

/** Mount once inside the shell: records every in-app page this tab visits. */
export function NavTrailRecorder() {
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const firstPath = useRef(true)
  useScrollMemory(search ? `${pathname}?${search}` : pathname, pathname)
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false
      return
    }
    toastsOnPageChange()
  }, [pathname])
  useEffect(() => {
    const url = search ? `${pathname}?${search}` : pathname
    recordTrailVisit(pathname, url)
    retitleTrail(pathname)
    // The title lands with the page's metadata, a moment after the URL:
    // watch <title> (and <head> in case Next replaces the <title> element).
    if (typeof MutationObserver === "undefined") return
    let titleObserver: MutationObserver | null = null
    let observedTitle: HTMLTitleElement | null = null
    const attachTitle = () => {
      const el = document.head?.querySelector("title") ?? null
      if (el === observedTitle) return
      titleObserver?.disconnect()
      observedTitle = el
      if (el) {
        titleObserver = new MutationObserver(() => retitleTrail(pathname))
        titleObserver.observe(el, {
          childList: true,
          characterData: true,
          subtree: true,
        })
      }
    }
    attachTitle()
    const headObserver = document.head
      ? new MutationObserver(() => {
          attachTitle()
          retitleTrail(pathname)
        })
      : null
    if (headObserver && document.head) {
      headObserver.observe(document.head, { childList: true })
    }
    return () => {
      titleObserver?.disconnect()
      headObserver?.disconnect()
    }
  }, [pathname, search])
  return null
}

/**
 * "‹ <where you came from>": the previous page of this tab's trail when
 * there is one (with its filters), else `fallback` (the parent list). A
 * quiet link: muted, darker on hover; its name is "Back to ...".
 */
export function BackButton({
  fallback,
}: {
  fallback: { href: string; label: string }
}) {
  const pathname = usePathname()
  const entries = useSyncExternalStore(
    subscribeTrail,
    getTrailSnapshot,
    getServerTrailSnapshot
  )
  // Right after a client navigation the recorder hasn't run yet: the top
  // is still the page we came from.
  // A create form is never a way back: after "Create" the form is gone
  // (the new page replaced it), so skip `/new` pages for the one before.
  const back = entries.filter(
    (e, i) =>
      !(i === entries.length - 1 && e.path === pathname) &&
      !/\/new\/?$/.test(e.path)
  )
  const prev = back[back.length - 1]
  const fallbackPath = fallback.href.split(/[?#]/)[0]
  const target = !prev
    ? fallback
    : prev.path === fallbackPath
      ? { href: prev.url, label: fallback.label }
      : { href: prev.url, label: trailLabel(prev) }
  return (
    // A quiet way back (docs/DESIGN_GUIDELINES.md §7): plain muted text with a chevron, the
    // one text link in the kit; it darkens on hover.
    // eslint-disable-next-line no-restricted-syntax -- the back link is the documented exception to "no clickable text"
    <Link
      href={target.href}
      aria-label={`Back to ${target.label}`}
      title={`Back to ${target.label}`}
      // A way back: the list returns at the place you left it.
      onClick={askRestore}
      className="-ml-1 inline-flex w-fit max-w-full min-w-0 items-center gap-0.5 rounded-md px-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ChevronLeftIcon className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 truncate">{target.label}</span>
    </Link>
  )
}

/**
 * The pages this tab visited, oldest first (`{ path, url, title }`), for
 * the command palette's "Recent". Empty on the server and on a first load.
 */
export function useTrailEntries(): readonly TrailEntry[] {
  return useSyncExternalStore(
    subscribeTrail,
    getTrailSnapshot,
    getServerTrailSnapshot
  )
}
