"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ChevronLeftIcon } from "lucide-react"

import { toastsOnPageChange } from "@/components/ui/toast"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { onApiWrite } from "@/lib/api"
import {
  documentCameBy,
  getServerTrailSnapshot,
  getTrailSnapshot,
  recordTrailVisit,
  retitleTrail,
  subscribeTrail,
  syncTrailUrl,
  trailLabel,
  type TrailEntry,
} from "@/lib/nav-trail"
import { onPageOpening } from "@/lib/page-opening"
import {
  ashyStorageKey,
  detectBasePath,
  normalizePath,
  stripBasePath,
} from "@/lib/utils"

export { syncTrailUrl, trailLabel, type TrailEntry }

/*
 * Scroll memory. The page scroller is #main, not the window, so neither the
 * browser nor Next brings a page back to where it was left. Its scrollTop is
 * kept (sessionStorage) under two names: the browser's key of the history entry,
 * which Back and Forward read, so two visits to one list keep two places; and
 * the URL, where it was left last, which BackButton reads (it opens the address
 * anew). Coming back restores the place once the page is tall enough and
 * focuses the row link of the page you left. Any other navigation starts at the
 * top (ShellScrollReset) and writes that down.
 */
const SCROLL_KEY = ashyStorageKey("scroll")
const SCROLL_SAVE_DEBOUNCE_MS = 150
let positions: Record<string, number> = {}
let positionsLoaded = false
let knownBasePath = ""
let scrollSaveTimer = 0
let scrollDirty = false
/** The page on screen. The address is ahead of it while another one loads. */
let here: { url: string; path: string; key: string; hash: string } | null = null
/** What holds the rows of a list: a table's, or its cards on a phone. */
const ROWS = ["list-table", "data-table", "card-list"]
  .map((slot) => `#main [data-slot="${slot}"] :is(tbody, ul)`)
  .join()
/** When #main was last scrolled by anything but this file and the pager. */
let movedAt = -1000
/** A place is being restored: what #main does meanwhile is not the reader's. */
let restoring = false
/**
 * The way back last taken (Back, Forward, a BackButton click): the page it leads
 * to and where that page was left. Kept per page, so one that never arrives
 * can't scroll some other page opened afterwards.
 */
let asked: { url: string; top: number; at: number } | null = null

/**
 * Clears in-memory and sessionStorage scroll positions and cancels any
 * pending debounced write so unmounting after lock/reset cannot repopulate
 * `sessionStorage` with stale URLs.
 */
export function clearScrollMemory(): void {
  positions = {}
  positionsLoaded = false
  asked = null
  scrollDirty = false
  if (typeof window !== "undefined") {
    if (scrollSaveTimer) {
      window.clearTimeout(scrollSaveTimer)
      scrollSaveTimer = 0
    }
    try {
      window.sessionStorage.removeItem(SCROLL_KEY)
    } catch {
      // Ignore storage restrictions.
    }
  }
}
const askRestore = (href: string) => {
  loadPositions()
  const url = pageUrl(href)
  asked = { url, top: positions[url] ?? 0, at: Date.now() }
}

/**
 * Whether a Back/Forward scroll restoration is pending for `pathname`.
 * `ShellScrollReset` checks this so it skips resetting `scrollTop = 0` on
 * the frame before `NavTrailRecorder` restores the saved offset.
 */
export function hasPendingScrollRestore(pathname: string): boolean {
  if (!asked || Date.now() - asked.at > 10_000) return false
  const askedPath = asked.url.split(/[?#]/)[0]
  return asked.top > 0 && askedPath === normalizePath(pathname)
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
    // Keep it small: the last 60 places, each under its two names.
    if (keys.length > 120)
      for (const k of keys.slice(0, keys.length - 120)) delete positions[k]
    window.sessionStorage.setItem(SCROLL_KEY, JSON.stringify(positions))
  } catch {
    // storage off: memory for this page load only
  }
}

/** Normalized app-relative path and search, the search always encoded the same way. */
function pageUrl(href: string, stripBase = false) {
  const { pathname, searchParams } = new URL(href, window.location.href)
  const cleanPath = normalizePath(
    stripBase ? stripBasePath(pathname, knownBasePath) : pathname
  )
  const search = searchParams.toString()
  return search ? `${cleanPath}?${search}` : cleanPath
}
const currentUrl = () => pageUrl(window.location.href, true)

/** The history entry the tab is on. A browser that doesn't say has one place per URL. */
function entryKey() {
  const { navigation } = window as {
    navigation?: { currentEntry: { key: string } | null }
  }
  return navigation?.currentEntry?.key ?? currentUrl()
}

function flushPositions() {
  window.clearTimeout(scrollSaveTimer)
  scrollSaveTimer = 0
  if (!scrollDirty) return
  scrollDirty = false
  savePositions()
}

/** Writes down where the page on screen stands. For what scrolls #main on
 *  purpose while the rows change (the pager): the page then stays there. */
export function keepPlace(top: number) {
  if (!here) return
  loadPositions()
  // A #hash link or a leave guard's spare entry: a new entry, the same page.
  // One with a place of its own is being gone back to, and Next will say so.
  if (currentUrl() === here.url && !(entryKey() in positions)) {
    here.key = entryKey()
    here.hash = window.location.hash
  }
  for (const name of [here.url, here.key]) {
    // The latest is last: savePositions drops from the front.
    delete positions[name]
    positions[name] = top
  }
  scrollDirty = true
  window.clearTimeout(scrollSaveTimer)
  scrollSaveTimer = window.setTimeout(flushPositions, SCROLL_SAVE_DEBOUNCE_MS)
}

// Next says how a page is opened before it draws it, whichever shell is mounted.
if (typeof window !== "undefined")
  onPageOpening((href, how) => {
    const main = document.getElementById("main")
    if (how !== "traverse") {
      // Filters change the address and not the place: note it under the new one.
      if (main && !restoring) keepPlace(main.scrollTop)
      return
    }
    loadPositions()
    const url = pageUrl(href, true)
    const top = positions[entryKey()] ?? positions[url] ?? 0
    asked = { url, top, at: Date.now() }
    if (url !== here?.url) return
    // The page is here already: only Back over a #hash link moves it.
    asked = null
    const { hash } = window.location
    if (hash === here.hash) return
    here = { ...here, key: entryKey(), hash }
    main?.scrollTo({ top })
    keepPlace(top)
  })

/** Scrolls #main to `target` once the page is tall enough, and focuses the
 *  row link of the page left (`from`). Returns what stops it. */
function restoreScroll(target: number, from: string | null) {
  const main = document.getElementById("main")
  if (!main) return () => {}
  let finished = false
  let placed = false
  restoring = true
  let observer: MutationObserver | null = null
  let resizeObserver: ResizeObserver | null = null
  let deadline = 0
  let missingRowTimer = 0

  function finish() {
    if (finished) return
    finished = true
    restoring = false
    observer?.disconnect()
    resizeObserver?.disconnect()
    window.clearTimeout(deadline)
    window.clearTimeout(missingRowTimer)
    main?.removeEventListener("wheel", stop)
    main?.removeEventListener("touchstart", stop)
    window.removeEventListener("pointerdown", stop)
    window.removeEventListener("keydown", stop)
  }

  const stop = () => {
    finish()
  }
  // The reader scrolling, pressing or typing meanwhile wins.
  main.addEventListener("wheel", stop, { passive: true, once: true })
  main.addEventListener("touchstart", stop, { passive: true, once: true })
  window.addEventListener("pointerdown", stop, { passive: true, once: true })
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
        normalizePath(
          stripBasePath(
            new URL(a.href, window.location.href).pathname,
            knownBasePath
          )
        ) === (from ? normalizePath(from) : null) &&
        // A list may draw a row twice (table and phone cards): the shown one.
        a.getClientRects().length > 0
    )
  const hasRows = () => !!main.querySelector("a[data-row-link]")
  const isLoading = () =>
    !!main.querySelector(
      '[data-slot="page-skeleton"], :is(table, ul)[aria-busy="true"]'
    )

  const attempt = () => {
    if (finished) return
    if (isLoading()) return
    if (!placed) {
      // A list that got shorter ends at its foot; one still growing goes on.
      placed = main.scrollHeight - main.clientHeight + 1 >= target
      main.scrollTo({ top: target })
    }
    if (!from) {
      if (placed) finish()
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
      if (placed) finish()
      return
    }
    // Rows are there but not this one: another page of the list, or the one
    // that was open first and its own page is about to be fetched. Look a
    // moment longer, then give up.
    if (placed && hasRows() && !missingRowTimer) {
      missingRowTimer = window.setTimeout(() => {
        missingRowTimer = 0
        // Loaded, its rows come next and are looked at again.
        if (!isLoading()) finish()
      }, 500)
    }
  }

  if (typeof MutationObserver !== "undefined") {
    observer = new MutationObserver(attempt)
    observer.observe(main, {
      childList: true,
      subtree: true,
      attributeFilter: ["aria-busy"],
    })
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
}

/**
 * The first page of a document that Back or Forward loaded (from another site).
 * lib/scroll-before-paint.ts has put it there already, as far as it was in.
 */
function askOnLoad(url: string, first: boolean): typeof asked {
  if (!first || documentCameBy() !== "back_forward") return null
  loadPositions()
  const top = positions[entryKey()]
  return top ? { url, top, at: Date.now() } : null
}

function useScrollMemory(url: string, pathname: string) {
  // Where #main stands, under the page on screen (debounced writes to storage).
  useEffect(() => {
    // Captured on the document: #main may not exist yet when the recorder
    // mounts (it streams in with the shell) and scroll events don't bubble.
    const onScroll = (event: Event) => {
      const main = event.target
      if (!(main instanceof HTMLElement) || main.id !== "main") return
      const top = main.scrollTop
      if (here && Math.abs(top - positions[here.key]) > 1)
        movedAt = performance.now()
      if (!restoring) keepPlace(top)
    }
    document.addEventListener("scroll", onScroll, {
      passive: true,
      capture: true,
    })
    // New rows in a list: while they are swapped the page is short for a
    // moment. Safari lays it out then (container queries), Chrome when the
    // focused row is among them, and #main loses its place. Put back before the
    // next paint, unless the reader is on the way.
    const rows = new MutationObserver((records) => {
      const main = document.getElementById("main")
      if (!main || !here) return
      if (performance.now() - movedAt < 150) return
      const swapped = records.some(
        ({ target, removedNodes }) =>
          removedNodes.length > 0 &&
          target instanceof Element &&
          target.matches(ROWS)
      )
      const top = positions[here.key]
      if (swapped && main.scrollTop < top) main.scrollTo({ top })
    })
    rows.observe(document.getElementById("main") ?? document.body, {
      childList: true,
      subtree: true,
    })
    window.addEventListener("pagehide", flushPositions)
    return () => {
      rows.disconnect()
      document.removeEventListener("scroll", onScroll, { capture: true })
      window.removeEventListener("pagehide", flushPositions)
      flushPositions()
    }
  }, [])
  // Arriving: restore before first paint when this is a way back.
  useIsomorphicLayoutEffect(() => {
    knownBasePath = detectBasePath(window.location.pathname, pathname)
    const path = normalizePath(pathname)
    const from = here && here.path !== path ? here.path : null
    const arrived = pageUrl(url)
    const first = !here
    // Back pressed again before this page arrived: the next one restores.
    const passing = arrived !== currentUrl()
    here = {
      url: arrived,
      path,
      key: passing ? arrived : entryKey(),
      hash: window.location.hash,
    }
    if (passing) return
    const ask = asked ?? askOnLoad(arrived, first)
    asked = null
    // Only the page the way back leads to, right after it was taken. 10s,
    // not less: a slow backend can take seconds to render the list, and the
    // reader scrolling, touching or typing stops the restore anyway.
    if (ask?.url === arrived && Date.now() - ask.at <= 10_000) {
      keepPlace(ask.top)
      return restoreScroll(ask.top, from)
    }
    keepPlace(document.getElementById("main")?.scrollTop ?? 0)
  }, [url, pathname])
}

/** Mount once inside the shell: records every in-app page this tab visits. */
export function NavTrailRecorder() {
  const pathname = usePathname()
  const router = useRouter()
  const search = useSearchParams().toString()
  const firstPath = useRef(true)
  const routerRef = useRef(router)
  const wroteSinceNav = useRef(false)
  useEffect(() => {
    routerRef.current = router
  }, [router])
  useEffect(
    () =>
      onApiWrite(() => {
        wroteSinceNav.current = true
      }),
    []
  )
  useScrollMemory(search ? `${pathname}?${search}` : pathname, pathname)
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false
      return
    }
    toastsOnPageChange()
    if (wroteSinceNav.current) {
      wroteSinceNav.current = false
      routerRef.current.refresh?.()
    }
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

/** The page a way back leads to, from the pages visited before this one. */
function wayBack(
  before: readonly TrailEntry[],
  fallback: { href: string; label: string }
) {
  // A create form is never a way back: after "Create" the form is gone
  // (the new page replaced it), so skip `/new` pages for the one before.
  const prev = before.findLast((e) => !/\/new\/?$/.test(e.path))
  if (!prev) return fallback
  const isFallback =
    normalizePath(prev.path) === normalizePath(fallback.href.split(/[?#]/)[0])
  return {
    href: prev.url,
    label: isFallback ? fallback.label : trailLabel(prev),
  }
}

/**
 * Where the page's own back link leads (`PageHeader` `back` is `fallback`):
 * the previous page of this tab's trail with its filters, or `fallback`.
 *
 * `leave()` goes there after this page's record was deleted: the list comes
 * back as it was left, and neither the page nor its Edit form stays in the
 * history. Never build that address in a screen.
 *
 *   const LIST = { href: "/invoices", label: "Invoices" }
 *   const back = useWayBack(LIST)
 *   <PageHeader back={LIST} ... />
 *   onConfirm={async () => { await api.remove(id); back.leave() }}
 */
export function useWayBack(fallback: { href: string; label: string }): {
  href: string
  label: string
  leave: () => void
} {
  const pathname = usePathname()
  const router = useRouter()
  const entries = useSyncExternalStore(
    subscribeTrail,
    getTrailSnapshot,
    getServerTrailSnapshot
  )
  const here = normalizePath(pathname)
  // Right after a client navigation the recorder hasn't run yet: the top
  // is still the page we came from.
  const top = entries[entries.length - 1]
  const before =
    top && normalizePath(top.path) === here ? entries.slice(0, -1) : entries
  return {
    ...wayBack(before, fallback),
    leave: () => {
      const { href } = wayBack(
        before.filter((e) => {
          const path = normalizePath(e.path)
          return path !== here && !path.startsWith(`${here}/`)
        }),
        fallback
      )
      askRestore(href)
      router.refresh()
      router.replace(href, { scroll: false })
    },
  }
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
  const target = useWayBack(fallback)
  return (
    // A quiet way back (docs/DESIGN_GUIDELINES.md §7): plain muted text with a chevron, the
    // one text link in the kit; it darkens on hover.
    // eslint-disable-next-line no-restricted-syntax -- the back link is the documented exception to "no clickable text"
    <Link
      href={target.href}
      scroll={false}
      aria-label={`Back to ${target.label}`}
      title={`Back to ${target.label}`}
      // A way back: the list returns at the place you left it.
      onClick={() => askRestore(target.href)}
      className="-ml-1 inline-flex w-fit max-w-full min-w-0 items-center gap-0.5 rounded-md px-1 text-sm text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-halo"
    >
      <ChevronLeftIcon className="-ml-1 size-4 shrink-0" aria-hidden />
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
