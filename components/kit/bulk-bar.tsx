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
 * actions, Clear (plus optional trailing exit action like `Done`).
 *
 * - `variant="inline"` (used inside `ListTable` & `DataTable`'s table-attached
 *   top cap): replaces the table controls row in place with equal `p-3` insets
 *   so there is zero vertical jump and no floating bar covering bottom rows.
 * - `variant="sticky"` (default for standalone usage outside a table): floats
 *   at the bottom of the viewport and lifts toasts via `body[data-has-bulk-bar]`.
 * - Keeps an always-mounted live region (`role="status"`) so selections and
 *   resets are announced, and restores focus to `tableHome` when emptied.
 */
export function BulkBar({
  count,
  noun = { one: "row", other: "rows" },
  onClear,
  offPage = 0,
  busy = false,
  notice = "",
  variant = "sticky",
  trailing,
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
  /** `"inline"` replaces the table-attached controls bar; `"sticky"` floats at bottom. */
  variant?: "sticky" | "inline"
  /** Optional trailing control (e.g. Select Mode `Done` button). */
  trailing?: React.ReactNode
  /** The actions: `BulkButton`s (outline `h-8`), destructive last. */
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

  const isInline = variant === "inline"

  // For sticky mode, keep mounted briefly during exit animation; inline mode
  // swaps synchronously with the table controls bar so there is no overlap.
  const [rendered, setRendered] = useState(open)
  const [snapshot, setSnapshot] = useState({ selected, off })
  if (open && !rendered) setRendered(true)
  if (open && (snapshot.selected !== selected || snapshot.off !== off)) {
    setSnapshot({ selected, off })
  }

  useEffect(() => {
    if (open || isInline) return
    const timer = window.setTimeout(() => setRendered(false), EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [open, isInline])

  // Toggle body[data-has-bulk-bar] only for floating sticky bars.
  useIsomorphicLayoutEffect(() => {
    if (isInline || !rendered) return
    mountedBulkBars += 1
    document.body.dataset.hasBulkBar = "true"
    return () => {
      mountedBulkBars = Math.max(0, mountedBulkBars - 1)
      if (mountedBulkBars === 0) delete document.body.dataset.hasBulkBar
    }
  }, [rendered, isInline])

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
  const shouldRender = isInline ? open : rendered

  return (
    <>
      <span ref={status} className="sr-only" role="status">
        {count ? what : notice}
      </span>
      {shouldRender ? (
        <div
          ref={barRef}
          data-slot="bulk-bar"
          data-variant={variant}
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
            if (
              event.relatedTarget &&
              !event.currentTarget.contains(event.relatedTarget as Node)
            )
              hadFocus.current = false
          }}
          className={cn(
            isInline
              ? "flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-2 border-b bg-muted/60 p-3 text-sm text-foreground"
              : cn(
                  "sticky bottom-3 z-20 flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-popup duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none motion-reduce:transition-none",
                  open
                    ? "animate-in fade-in-0 slide-in-from-bottom-2"
                    : "pointer-events-none animate-out fill-mode-forwards fade-out-0 slide-out-to-bottom-2"
                ),
            // Touch: 44px targets (docs/DESIGN_GUIDELINES.md §12).
            "pointer-coarse:[&_[data-slot=button]]:h-11",
            className
          )}
        >
          <div className="flex items-center gap-2">
            <span className="text-xs tabular-nums">
              <span className="font-medium" aria-hidden>
                {shownSelected}
              </span>
              {shownOff ? (
                <span className="text-muted-foreground" aria-hidden>
                  {` · ${shownOff}`}
                </span>
              ) : null}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="default"
              aria-label="Clear selection"
              onClick={onClear}
              className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <XIcon data-icon="inline-start" aria-hidden />
              Clear
            </Button>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2 max-sm:w-full max-sm:justify-end">
            {children}
            {trailing}
          </div>
        </div>
      ) : null}
    </>
  )
}

/**
 * One bulk action at a time, guarded inside the action (not only on the
 * button), so a ⌘K command or a double click can't send it twice.
 * `run` rethrows, so a ConfirmDialog's `onConfirm` keeps its error.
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
 * A BulkBar action: unified `h-8` outline button. `busy` spins it; `busy` or
 * `blocked` makes it `aria-disabled` so it keeps focus instead of dropping it.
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
      type="button"
      variant="outline"
      className={cn(destructive && "text-danger-fg hover:text-danger-fg")}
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
