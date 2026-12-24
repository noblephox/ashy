"use client"

import { useRef } from "react"
import { RefreshCwIcon } from "lucide-react"

import { ActionButton } from "@/components/kit/action-button"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { usePendingPhase } from "@/hooks/use-pending-phase"

/**
 * The Retry of an `ErrorState`. A press spins at once; a request that something
 * else started (`retrying`: a filter changed under the error) only past 150ms.
 */
export function RetryButton({
  retrying,
  onRetry,
}: {
  /** The request is running, as the hook says it: the wait is this button's. */
  retrying: boolean
  onRetry: () => Promise<unknown> | void
}) {
  const slow = usePendingPhase(retrying, { delayMs: 150, minVisibleMs: 0 }).show
  return (
    <ActionButton
      variant="outline"
      icon={<RefreshCwIcon />}
      busy={slow}
      onAction={onRetry}
    >
      Retry
    </ActionButton>
  )
}

/** What an error stands in: focus does not leave it for a table elsewhere. */
const PLACE = "[data-slot=card], [role=dialog], [role=alertdialog]"

/** Where the answer is: the table that came or stands beside the error, else the
 *  card or dialog it was in, else the page's title. */
function answerIn(around: readonly HTMLElement[]): HTMLElement | null {
  for (const el of around) {
    if (!el.isConnected) continue
    const table = Array.from(
      el.querySelectorAll<HTMLElement>("[data-table-home]")
    ).find((home) => home.getClientRects().length > 0)
    if (table) return table
    if (el.matches(PLACE)) {
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1")
      return el
    }
  }
  return document.querySelector<HTMLElement>("#main h1")
}

/**
 * The buttons of an `ErrorState`. The error goes when the answer comes, and the
 * pressed button with it: focus that was in it goes on to the answer, as with
 * every control that vanishes, not to the start of the page.
 */
export function ErrorControls(props: React.ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null)
  useIsomorphicLayoutEffect(() => {
    const box = ref.current?.closest<HTMLElement>("[role=alert]")
    if (!box) return
    return () => {
      // Still in the page here: React takes it out after this.
      if (!box.contains(document.activeElement)) return
      const around: HTMLElement[] = []
      for (let el = box.parentElement; el; el = el.parentElement) {
        around.push(el)
        if (el.id === "main") break
      }
      queueMicrotask(() => {
        const active = document.activeElement
        if (active && active !== document.body) return
        answerIn(around)?.focus({ preventScroll: true })
      })
    }
  }, [])
  return <div ref={ref} {...props} />
}
