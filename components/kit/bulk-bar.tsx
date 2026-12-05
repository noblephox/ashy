"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { num } from "@/lib/format"
import { offPageCount } from "@/lib/selection"
import { cn } from "@/lib/utils"

const EXIT_MS = 150
let mountedBulkBars = 0

/**
 * The bulk-action bar (docs/DESIGN_GUIDELINES.md §7 Tables): "N selected", the
 * actions, Clear. DataTable and ListTable render it under the table while
 * rows are selected (`bulkActions`); it is sticky, so it stays at the bottom
 * of the scroller while the selected table is on screen.
 *
 * - It sits above a FormBar (`--form-bar-clearance`) and lifts toasts above
 *   itself (`--bulk-bar-clearance`, kit.css), so the three never overlap.
 * - The count is also said through a live region that is always mounted, so
 *   the first selection is announced, and clearing says so. `notice` is said
 *   there when the bar empties ("Selection cleared: filter changed").
 * - Destructive actions open a ConfirmDialog (type-to-confirm past
 *   `BULK_TYPE_THRESHOLD`, `bulkConfirmPhrase`) and end with `toastUndo`.
 *   A large or partly off-screen non-destructive action confirms too
 *   (`bulkNeedsConfirm`).
 * - `offPage`: how many selected rows are not on screen (a server-paged
 *   table keeps the selection across pages): "3 items selected · 1 on
 *   another page", so it is plain the action reaches rows out of sight.
 * - Actions are `BulkButton`s run through `useBulkRunner`: one at a time,
 *   the running one spins, the others are `aria-disabled` (focus stays put).
 * - When the bar goes away with focus inside it (the action succeeded and
 *   the selection cleared, Esc, Clear), focus moves to the table
 *   (`tableHome`), never to <body>.
 * - On touch screens its buttons are 44px tall; on phones the actions take
 *   their own line under "N selected · Clear".
 */
export function BulkBar({
  count,
  noun = { one: "row", other: "rows" },
  onClear,
  offPage = 0,
  busy = false,
  notice = "",
  children,
  className,
}: {
  count: number
  /** Selected rows not on the page shown (DataTable / ListTable pass it). */
  offPage?: number
  noun?: { one: string; other: string }
  onClear: () => void
  /** An action is running (`useBulkRunner().busy`): the bar is aria-busy. */
  busy?: boolean
  /** Said in the live region while nothing is selected (why it emptied). */
  notice?: string
  /** The actions: `BulkButton`s (outline `sm`), destructive last. */
  children: React.ReactNode
  className?: string
}) {
  const status = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const hadFocus = useRef(false)
  const open = count > 0
  const off = offPageCount(Math.min(offPage, count))
  const selected = `${num(count)} ${count === 1 ? noun.one : noun.other} selected`
  const what = off ? `${selected} · ${off}` : selected

  // Keep the bar mounted briefly while fading out so clearing never snaps
  // abruptly, freezing the last non-empty count text during exit.
  const [rendered, setRendered] = useState(open)
  const [snapshot, setSnapshot] = useState({ selected, off })
  if (open && !rendered) setRendered(true)
  if (open && (snapshot.selected !== selected || snapshot.off !== off)) {
    setSnapshot({ selected, off })
  }

  useEffect(() => {
    if (open) return
    const timer = window.setTimeout(() => setRendered(false), EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [open])

  // Toggle body[data-has-bulk-bar] directly instead of expensive body:has() selectors.
  useIsomorphicLayoutEffect(() => {
    if (!rendered) return
    mountedBulkBars += 1
    document.body.dataset.hasBulkBar = "true"
    return () => {
      mountedBulkBars = Math.max(0, mountedBulkBars - 1)
      if (mountedBulkBars === 0) delete document.body.dataset.hasBulkBar
    }
  }, [rendered])

  // The bar closes with its buttons: if focus was in it, hand it to the
  // table instead of dropping it to <body>.
  useEffect(() => {
    if (count > 0 || !hadFocus.current) return
    hadFocus.current = false
    const active = document.activeElement
    const insideOrLost =
      !active ||
      active === document.body ||
      !active.isConnected ||
      Boolean(barRef.current?.contains(active))
    if (insideOrLost) tableHome(status.current)?.focus()
  }, [count])

  const shownSelected = open ? selected : snapshot.selected
  const shownOff = open ? off : snapshot.off

  return (
    <>
      <span ref={status} className="sr-only" role="status">
        {count ? what : notice}
      </span>
      {rendered ? (
        <div
          ref={barRef}
          data-slot="bulk-bar"
          data-state={open ? "open" : "closed"}
          role={open ? "region" : undefined}
          aria-label={open ? "Bulk actions" : undefined}
          aria-busy={open && busy ? true : undefined}
          aria-hidden={!open || undefined}
          inert={!open || undefined}
          onFocus={() => {
            if (open) hadFocus.current = true
          }}
          onBlur={(event) => {
            // Focus moved somewhere real (a dialog, the table): not ours to
            // restore. A null target is the bar closing under it.
            if (
              event.relatedTarget &&
              !event.currentTarget.contains(event.relatedTarget as Node)
            )
              hadFocus.current = false
          }}
          className={cn(
            "sticky bottom-3 z-20 flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-popup duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none motion-reduce:transition-none",
            open
              ? "animate-in fade-in-0 slide-in-from-bottom-2"
              : "pointer-events-none animate-out fill-mode-forwards fade-out-0 slide-out-to-bottom-2",
            // Touch: 44px targets (docs/DESIGN_GUIDELINES.md §12).
            "pointer-coarse:[&_[data-slot=button]]:h-11",
            className
          )}
        >
          <span className="tabular-nums max-sm:flex-1">
            <span className="font-medium" aria-hidden>
              {shownSelected}
            </span>
            {shownOff ? (
              <span className="text-muted-foreground" aria-hidden>
                {` · ${shownOff}`}
              </span>
            ) : null}
          </span>
          {/* Phones: the actions get their own line under the count, so
              Clear stays on the count's line. */}
          <div className="flex flex-wrap items-center gap-2 max-sm:order-last max-sm:w-full">
            {children}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            aria-label="Clear selection"
            onClick={onClear}
          >
            <XIcon data-icon="inline-start" aria-hidden />
            Clear
          </Button>
        </div>
      ) : null}
    </>
  )
}

/**
 * One bulk action at a time, guarded inside the action (not only on the
 * button), so a ⌘K command or a double click can't send it twice.
 * `run` rethrows, so a ConfirmDialog's `onConfirm` keeps its error.
 *
 *   const runner = useBulkRunner()
 *   <BulkButton busy={runner.busy === "archive"} blocked={!!runner.busy}
 *     onClick={() => runner.run("archive", () => archive(ids))}>Archive</BulkButton>
 */
export function useBulkRunner() {
  const running = useRef<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const run = useCallback(
    async (name: string, action: () => Promise<unknown> | unknown) => {
      if (running.current) return
      running.current = name
      setBusy(name)
      try {
        await action()
      } finally {
        running.current = null
        setBusy(null)
      }
    },
    []
  )
  return { busy, run }
}

/**
 * A BulkBar action: outline `sm`. `busy` spins it; `busy` or `blocked`
 * (another action runs) makes it `aria-disabled`, so it keeps focus and
 * ignores clicks instead of dropping focus as `disabled` would.
 */
export function BulkButton({
  busy = false,
  blocked = false,
  destructive = false,
  icon,
  onClick,
  children,
}: {
  busy?: boolean
  blocked?: boolean
  destructive?: boolean
  /** A lucide icon element; the spinner takes its place while busy. */
  icon?: React.ReactNode
  onClick: () => void
  children: React.ReactNode
}) {
  const inert = busy || blocked
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn(destructive && "text-danger-fg")}
      aria-disabled={inert || undefined}
      aria-busy={busy || undefined}
      onClick={() => {
        if (!inert) onClick()
      }}
    >
      {busy ? <Spinner data-icon="inline-start" aria-hidden /> : icon}
      {children}
    </Button>
  )
}

/**
 * Where focus goes when a table's own control vanishes (the BulkBar after an
 * action, a ConfirmDialog whose opener is gone): the table of the
 * ListTable / DataTable around `from` (`[data-table-home]`, focusable with
 * tabIndex -1), whichever rendering is on screen (table or phone list).
 * Pass an element inside the table's root, or the root itself.
 */
export function tableHome(from: Element | null): HTMLElement | null {
  const root =
    from?.closest("[data-slot=list-table],[data-slot=data-table]") ??
    (from?.matches("[data-slot=list-table],[data-slot=data-table]")
      ? from
      : null)
  if (!root) return null
  const homes = Array.from(
    root.querySelectorAll<HTMLElement>("[data-table-home]")
  )
  return homes.find((el) => el.getClientRects().length > 0) ?? null
}
