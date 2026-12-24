/**
 * Runs in the page before React: a page that Back or Forward loads anew (from
 * another site, or a sign-in page) is first painted where it was left. The
 * browser brings back only the window, and the shell scrolls #main. Within the
 * app `components/kit/nav-trail.tsx` does this; it also writes the places down,
 * under the browser's key of the history entry.
 *
 * It must stand alone: no imports, no module-level names, nothing but the DOM.
 */
function scrollBeforePaint(storageKey: string) {
  const [load] = performance.getEntriesByType("navigation")
  if ((load as PerformanceNavigationTiming)?.type !== "back_forward") return
  const { navigation } = window as {
    navigation?: { currentEntry: { key: string } | null }
  }
  let top = 0
  try {
    const places = JSON.parse(sessionStorage.getItem(storageKey) ?? "{}")
    top = places[navigation?.currentEntry?.key ?? ""] ?? 0
  } catch {
    // Storage off: the page starts at its top.
  }
  if (!top) return
  // The reader scrolling, pressing or typing meanwhile wins.
  const over = new AbortController()
  const { signal } = over
  let loaded = false
  const pass = () => {
    const main = document.getElementById("main")
    if (signal.aborted || !main) return
    if (main.querySelector('[data-slot="page-skeleton"]')) return
    // A list that got shorter, once all of it is in, ends at its foot.
    if (main.scrollHeight - main.clientHeight < top && !loaded) return
    main.scrollTop = top
    over.abort()
  }
  // Mutation callbacks run before the next paint.
  const watcher = new MutationObserver(pass)
  watcher.observe(document.documentElement, { childList: true, subtree: true })
  signal.addEventListener("abort", () => watcher.disconnect())
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"])
    window.addEventListener(type, () => over.abort(), { signal, passive: true })
  const onLoad = () => {
    loaded = true
    pass()
  }
  window.addEventListener("load", onLoad, { signal })
}

/** The inline script for the root layout (give it the request's CSP nonce). */
export function scrollBeforePaintScript(storageKey: string): string {
  return `(${scrollBeforePaint.toString()})(${JSON.stringify(storageKey)})`
}
