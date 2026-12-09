"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import { XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { num } from "@/lib/format"
import { offPageCount } from "@/lib/selection"
import { cn } from "@/lib/utils"

const EXIT_MS = 150
let mountedBulkBars = 0

/** Which bar a BulkButton sits in: it is a ghost button in the inline one. */
const BulkBarVariant = createContext<"sticky" | "inline" | "footer">("sticky")

/**
 * The bulk-action bar (docs/DESIGN_GUIDELINES.md §7 Tables): "N selected", the
 * actions, Clear.
 *
 * - `variant="footer"` (ListTable and DataTable draw it): the shell's footer
 *   band, under the scrolling page (AppShell's `#shell-foot`), the same band
 *   a form's FormBar uses. The table and the controls above it don't move
 *   when it appears, and the actions stay in view however far the page is
 *   scrolled. `active` (Select Mode is on) shows it before anything is
 *   ticked, with the actions waiting. Outside an AppShell, or in a docs
 *   example frame, it floats at the bottom like `sticky`.
 * - `variant="sticky"` (default for standalone usage outside a table): floats
 *   at the bottom of the viewport and lifts toasts via `body[data-has-bulk-bar]`.
 * - `variant="inline"`: a tinted 32px row in the page flow.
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
  active = false,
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
  /** `"footer"`: the shell's footer band; `"sticky"` floats at bottom; `"inline"` sits in the flow. */
  variant?: "sticky" | "inline" | "footer"
  /** Select Mode is on: the bar shows with nothing selected yet. */
  active?: boolean
  /** Optional trailing control (e.g. Select Mode `Done` button). */
  trailing?: React.ReactNode
  /** The actions: `BulkButton`s, destructive last. */
  children: React.ReactNode
  className?: string
}) {
  const status = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const hadFocus = useRef(false)
  const open = count > 0 || active
  const off = offPageCount(Math.min(offPage, count))
  const selected =
    count > 0
      ? `${num(count)} ${count === 1 ? noun.one : noun.other} selected`
      : `Select ${noun.other}`
  const what = off ? `${selected} · ${off}` : selected

  const isInline = variant === "inline"
  const isFooter = variant === "footer"
  // The shell's footer band, once mounted (never inside a docs example).
  const anchor = useRef<HTMLSpanElement>(null)
  const [band, setBand] = useState<HTMLElement | null>(null)
  useIsomorphicLayoutEffect(() => {
    if (!isFooter) return
    const slot = document.getElementById("shell-foot")
    if (!slot || anchor.current?.closest("[data-slot=example]")) return
    setBand(slot)
  }, [isFooter])
  const inBand = isFooter && band !== null

  // For sticky mode, keep mounted briefly during exit animation; inline mode
  // swaps synchronously with the table controls bar so there is no overlap.
  const idle = count === 0
  const [rendered, setRendered] = useState(open)
  const [snapshot, setSnapshot] = useState({ selected, off, idle })
  if (open && !rendered) setRendered(true)
  if (
    open &&
    (snapshot.selected !== selected ||
      snapshot.off !== off ||
      snapshot.idle !== idle)
  ) {
    setSnapshot({ selected, off, idle })
  }

  useEffect(() => {
    if (open || isInline || inBand) return
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const timer = window.setTimeout(
      () => setRendered(false),
      reduced ? 0 : EXIT_MS
    )
    return () => window.clearTimeout(timer)
  }, [open, isInline, inBand])

  // Toggle body[data-has-bulk-bar] for floating sticky bars and footer-band
  // bars alike so toasts lift cleanly above the active action footer.
  useIsomorphicLayoutEffect(() => {
    if (isInline || !(inBand ? open : rendered)) return
    mountedBulkBars += 1
    document.body.dataset.hasBulkBar = "true"
    return () => {
      mountedBulkBars = Math.max(0, mountedBulkBars - 1)
      if (mountedBulkBars === 0) delete document.body.dataset.hasBulkBar
    }
  }, [rendered, open, isInline, inBand])

  // The bar closes with its buttons: if focus was in it, hand it to the
  // table instead of dropping it to <body>.
  useEffect(() => {
    if (open || !hadFocus.current) return
    hadFocus.current = false
    const active = document.activeElement
    const insideOrLost =
      !active ||
      active === document.body ||
      !active.isConnected ||
      Boolean(barRef.current?.contains(active))
    if (insideOrLost) tableHome(status.current)?.focus()
  }, [open, count])

  const shownSelected = open ? selected : snapshot.selected
  const shownOff = open ? off : snapshot.off
  const shownIdle = open ? idle : snapshot.idle
  const shownTitle = shownOff ? `${shownSelected} · ${shownOff}` : shownSelected
  const shouldRender = isInline || inBand ? open : rendered

  const label = (
    <span
      title={shownTitle}
      className="min-w-0 truncate text-sm tabular-nums"
    >
      <span
        className={cn(shownIdle ? "text-muted-foreground" : "font-medium")}
        aria-hidden
      >
        {shownSelected}
      </span>
      {shownOff ? (
        <span className="text-muted-foreground" aria-hidden>
          {` · ${shownOff}`}
        </span>
      ) : null}
    </span>
  )
  // Nothing ticked yet (Select Mode just entered): the actions wait.
  const actions = (
    <div
      inert={shownIdle || undefined}
      className={cn(
        "flex flex-wrap items-center gap-2",
        shownIdle && "opacity-50"
      )}
    >
      {children}
    </div>
  )
  const clear = !shownIdle ? (
    <Button
      type="button"
      variant="ghost"
      aria-label="Clear selection"
      onClick={onClear}
      className="h-8 px-2 font-normal text-muted-foreground hover:text-foreground"
    >
      <XIcon data-icon="inline-start" aria-hidden />
      Clear
    </Button>
  ) : null

  const bar = shouldRender ? (
    <div
      ref={barRef}
      data-slot="bulk-bar"
      data-variant={variant}
      data-state={open ? "open" : "closed"}
      data-badge-size="regular"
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
        inBand
          ? "flex min-h-(--shell-foot-h) flex-col justify-center border-t border-shell-line bg-background py-3 pr-[var(--main-scrollbar-w,0px)] text-sm text-foreground duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none"
          : isInline
            ? "flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted py-0.5 pr-1 pl-3 text-sm text-foreground"
            : cn(
                "sticky bottom-3 z-20 flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-popup duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none motion-reduce:transition-none md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]",
                open
                  ? "animate-in fade-in-0 slide-in-from-bottom-2"
                  : "pointer-events-none animate-out fade-out-0 fill-mode-forwards slide-out-to-bottom-2"
              ),
        // Touch: match FormBar's 40px buttons.
        "pointer-coarse:[&_[data-slot=button]]:h-10",
        className
      )}
    >
      <BulkBarVariant value={variant}>
        {inBand ? (
          // Match PAGE_CONTAINER: left = selected label, middle = actions, right = Clear + Done.
          <div className="mx-auto flex w-full max-w-[96rem] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 sm:px-6 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-8">
            <div className="flex max-w-full min-w-0 items-center max-sm:basis-full md:w-full md:justify-self-start">
              {label}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 md:justify-self-center">
              {actions}
            </div>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2 md:ml-0 md:justify-self-end">
              {clear}
              {trailing}
            </div>
          </div>
        ) : (
          <>
            <div
              className={cn(
                "flex max-w-full min-w-0 items-center gap-2",
                !isInline && "md:w-full md:justify-self-start"
              )}
            >
              {label}
            </div>
            <div
              className={cn(
                "flex flex-wrap items-center justify-center gap-2",
                !isInline && "md:justify-self-center"
              )}
            >
              {actions}
            </div>
            <div
              className={cn(
                "ml-auto flex flex-wrap items-center justify-end gap-2",
                !isInline && "md:ml-0 md:justify-self-end"
              )}
            >
              {clear}
              {trailing}
            </div>
          </>
        )}
      </BulkBarVariant>
    </div>
  ) : null

  return (
    <>
      <span ref={anchor} hidden />
      <span ref={status} className="sr-only" role="status">
        {count ? what : notice}
      </span>
      {inBand && band && bar ? createPortal(bar, band) : bar}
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
 * A BulkBar action: an outline `h-8` button in the floating bar, a ghost
 * `h-7` one in the inline bar above a table. `busy` spins it; `busy` or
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
  const inline = useContext(BulkBarVariant) === "inline"
  return (
    <Button
      type="button"
      variant={inline ? "ghost" : "outline"}
      size={inline ? "sm" : "default"}
      className={cn(
        inline && "hover:bg-foreground/10 dark:hover:bg-foreground/10",
        destructive && "text-danger-fg hover:text-danger-fg"
      )}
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
