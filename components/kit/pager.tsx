"use client"

import { useEffect, useId, useRef, useState } from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { num } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * Top-only joined-stepper pagination control (`[‹ | 1–20 of 142 | ›]`) that
 * lives inside the table's attached controls cap above the rows.
 *
 * - Unified `h-8` control height and border styling shared with every control
 *   in the above-table bar.
 * - When `onPageChange` (plus `page` & `totalPages`, or derivable from `total`
 *   and `pageSize`) is passed, clicking the middle range segment opens a
 *   compact "Go to page" popover so operators can jump directly to any page.
 * - Pure cursor-paged tables without random page access render the middle
 *   segment as a matching static readout.
 * - Buttons use `aria-disabled` at the ends (never `disabled`) so keyboard
 *   focus never drops to `<body>` when reaching the first or last page.
 */
export function Pager({
  total,
  offset,
  count,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  page,
  pageSize,
  totalPages: totalPagesProp,
  onPageChange,
  prevLabel = "Previous",
  nextLabel = "Next",
  compact: _compact,
  label = "Pages",
  className,
}: {
  total: number
  /** Rows before this page. */
  offset: number
  /** Rows on this page. */
  count: number
  hasPrev: boolean
  hasNext: boolean
  onPrev: () => void
  onNext: () => void
  /** 1-based current page (enables jump-to-page popover when paired with `onPageChange`). */
  page?: number
  /** Rows per page (used to derive `totalPages` / `page` when omitted). */
  pageSize?: number
  /** Total number of pages (derived from `total` and `pageSize` if omitted). */
  totalPages?: number
  /** Called with a 1-based page number when the user jumps via the popover. */
  onPageChange?: (page: number) => void
  prevLabel?: string
  nextLabel?: string
  /** @deprecated Pager now always renders the unified top joined-stepper style. */
  compact?: boolean
  /** The nav's accessible name. */
  label?: string
  className?: string
}) {
  void _compact
  const inputId = useId()
  const [jumpOpen, setJumpOpen] = useState(false)
  const [draftPage, setDraftPage] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const resolvedTotalPages =
    totalPagesProp ??
    (pageSize && pageSize > 0
      ? Math.max(1, Math.ceil(total / pageSize))
      : count > 0
        ? Math.max(1, Math.ceil(total / count))
        : 1)

  const resolvedPage =
    page ??
    (pageSize && pageSize > 0
      ? Math.floor(offset / pageSize) + 1
      : count > 0
        ? Math.floor(offset / count) + 1
        : 1)

  const canJump = Boolean(onPageChange && resolvedTotalPages > 1)

  useEffect(() => {
    if (!jumpOpen) return
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [jumpOpen])

  if (!hasPrev && !hasNext) return null

  const from = count === 0 ? 0 : offset + 1
  const to = offset + count
  const range = `${num(from)}–${num(to)} of ${num(total)}`

  const submitJump = (event: React.FormEvent) => {
    event.preventDefault()
    if (!onPageChange) return
    const parsed = Number.parseInt(draftPage.trim(), 10)
    if (!Number.isFinite(parsed)) return
    const clamped = Math.min(resolvedTotalPages, Math.max(1, parsed))
    setJumpOpen(false)
    if (clamped !== resolvedPage) {
      onPageChange(clamped)
    }
  }

  return (
    <nav
      aria-label={label}
      data-pager="top"
      data-slot="pager"
      className={cn(
        "inline-flex shrink-0 items-center text-xs text-muted-foreground",
        className
      )}
    >
      <div
        role="group"
        aria-label="Pagination controls"
        className="inline-flex items-center"
      >
        <Button
          type="button"
          variant="outline"
          size="icon"
          data-pager-prev=""
          aria-label={prevLabel}
          aria-disabled={!hasPrev || undefined}
          onClick={() => {
            if (hasPrev) onPrev()
          }}
          className="h-8 w-8 rounded-r-none hover:z-10 focus-visible:z-10"
        >
          <ChevronLeftIcon className="size-4" aria-hidden />
        </Button>

        {canJump ? (
          <Popover
            open={jumpOpen}
            onOpenChange={(next) => {
              if (next) setDraftPage(String(resolvedPage))
              setJumpOpen(next)
            }}
          >
            <PopoverTrigger
              render={
                <button
                  type="button"
                  data-pager-jump=""
                  aria-label={`${range}, page ${resolvedPage} of ${resolvedTotalPages}. Jump to page`}
                  className="-ml-px inline-flex h-8 cursor-pointer items-center justify-center border border-input bg-background px-2.5 text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums transition-colors outline-none hover:z-10 hover:bg-muted hover:text-foreground focus-visible:z-10 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50"
                />
              }
            >
              <span aria-live="polite">{range}</span>
            </PopoverTrigger>
            <PopoverContent
              align="center"
              sideOffset={6}
              data-slot="pager-jump-popover"
              className="w-52 gap-2 p-2.5"
            >
              <form onSubmit={submitJump} className="grid gap-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={inputId}
                    className="font-medium text-foreground"
                  >
                    Go to page
                  </label>
                  <span className="text-muted-foreground tabular-nums">
                    1–{num(resolvedTotalPages)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Input
                    ref={inputRef}
                    id={inputId}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    aria-label="Page number"
                    value={draftPage}
                    onChange={(event) => {
                      const digits = event.target.value.replace(/[^\d]/g, "")
                      setDraftPage(digits)
                    }}
                    className="h-8 min-w-0 flex-1 px-2.5 text-sm tabular-nums"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="default"
                    className="h-8 shrink-0 px-3"
                    disabled={!draftPage.trim()}
                  >
                    Go
                  </Button>
                </div>
              </form>
            </PopoverContent>
          </Popover>
        ) : (
          <span
            aria-live="polite"
            className="-ml-px inline-flex h-8 items-center justify-center border border-input bg-background px-2.5 text-xs whitespace-nowrap text-muted-foreground tabular-nums select-none dark:bg-input/30"
          >
            {range}
          </span>
        )}

        <Button
          type="button"
          variant="outline"
          size="icon"
          data-pager-next=""
          aria-label={nextLabel}
          aria-disabled={!hasNext || undefined}
          onClick={() => {
            if (hasNext) onNext()
          }}
          className="-ml-px h-8 w-8 rounded-l-none hover:z-10 focus-visible:z-10"
        >
          <ChevronRightIcon className="size-4" aria-hidden />
        </Button>
      </div>
    </nav>
  )
}

/**
 * After a page change: scroll the table's top into view when it is above the
 * viewport so the newly loaded rows start cleanly in sight.
 */
export function afterPageChange(root: HTMLElement | null) {
  if (!root) return
  if (root.getBoundingClientRect().top < 0)
    root.scrollIntoView({ block: "start" })
}
