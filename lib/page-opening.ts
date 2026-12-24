/**
 * Tells the shell that a page is being opened: by a link, `router.push` or
 * `replace`, Back or Forward.
 *
 * next.config.ts names this file in `instrumentationClientInject`, so Next calls
 * `onRouterTransitionStart` for every one of them, inside the transition that
 * opens the page. `PageOpening` in the shell listens and draws the sign.
 */
type Listener = (href: string) => void

const listeners = new Set<Listener>()

export function onPageOpening(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Next's hook: the name is Next's. */
export function onRouterTransitionStart(href: string): void {
  for (const listener of listeners) listener(href)
}
