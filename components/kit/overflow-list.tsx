"use client"

import { Children, isValidElement, useId, useRef, useState } from "react"
import { flushSync } from "react-dom"

import { FadeScroll } from "@/components/kit/capped-list"
import { TAG_CLASS } from "@/components/kit/tag"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { num } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Gap between items (`gap-1`), in px. */
const GAP = 4
/**
 * Below this a squeezed first chip says nothing ("Stre..."): the cell shows one
 * summary button ("50 tags") instead.
 */
const MIN_SQUEEZE = 96
/** Room after a label-shaped fold control for its stack of cards (app/kit.css). */
const STACK_ROOM = "pr-2.5"
/** The measuring copy holds at most this many items per line (DOM size at 100+). */
const PROBE_PER_LINE = 16

/**
 * THE chip / badge list (docs/DESIGN_GUIDELINES.md §7 Lists): items wrap to at most
 * `lines` lines (default 2), then one "+N more" control whose popover lists
 * **all** of them (searchable past `searchAt`, default 20).
 * 100 chips never grow a row or a field past two lines.
 *
 * The control looks like what it folds, so a reader can tell text from
 * actions at a glance. Over labels (Tag, StatusBadge) it is a label: it
 * paints like a tag and opens on hover (and on click, tap or Enter). Over
 * links and buttons (EntityChip) it is an outline button that opens on click.
 * The list works this out from its items; there is nothing to pass.
 *
 * Children are the items (keyed elements; serialisable, so a Server
 * Component can render it). `texts` (same order) feeds the popover search.
 * It measures a hidden copy of the full list, so the visible one never
 * flickers; before hydration it is clipped to `lines` lines (no jump).
 *
 *   <OverflowList noun="tags" texts={tags.map((t) => t.name)}>
 *     {tags.map((t) => (
 *       <Tag key={t.id}>{t.name}</Tag>
 *     ))}
 *   </OverflowList>
 *
 * In a table cell pass `lines={1}` to keep the row one line tall.
 */
export function OverflowList({
  children,
  texts,
  noun = "items",
  lines = 2,
  max,
  searchAt = 20,
  itemHeight = 24,
  empty,
  className,
  "aria-label": ariaLabel,
}: {
  /** The items: one keyed element each. */
  children: React.ReactNode
  /** Each item's text, in order, for the popover search. */
  texts?: readonly string[]
  /** Plural noun for the button's name and the popover title ("tags"). */
  noun?: string
  /** Lines before folding (1 in table cells, 2 elsewhere). */
  lines?: number
  /** A hard cap on visible items as well (never folds just one: with max+1 all show). */
  max?: number
  /** The popover gets a search box past this many items. */
  searchAt?: number
  /** One line's height in px (24: a chip; 20: compact badges). */
  itemHeight?: number
  /** Shown when there are no items. */
  empty?: React.ReactNode
  className?: string
  "aria-label"?: string
}) {
  const items = Children.toArray(children)
  // Re-measure when the items change (their keys, and the texts if given).
  const signature =
    items.map((item) => (isValidElement(item) ? item.key : "")).join("|") +
    (texts ? `#${texts.join("|")}` : "")
  const n = items.length
  const cap = max !== undefined && n > max + 1 ? max : n
  const probed = items.slice(0, Math.min(cap, PROBE_PER_LINE * lines))
  const [fit, setFit] = useState(cap)
  // When even one item plus "+N more" can't share the last line, the first
  // item is squeezed (its chip truncates) instead of hiding every item.
  const [squeeze, setSqueeze] = useState<number | null>(null)
  const [measured, setMeasured] = useState(false)
  // Whether the items are things to click (links, buttons) or to read.
  const [clickable, setClickable] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const probe = useRef<HTMLUListElement>(null)

  useIsomorphicLayoutEffect(() => {
    const host = wrap.current
    const list = probe.current
    if (!host || !list) return
    let lastWidth = -1
    const measure = () => {
      // Sub-pixel widths: measure with rects and keep 1px of slack, or a
      // rounded-down width lets "+N more" wrap onto a line of its own.
      const width = host.getBoundingClientRect().width - 1
      if (Math.abs(width - lastWidth) < 1) return
      lastWidth = width
      const children = Array.from(list.children) as HTMLElement[]
      const button = children[children.length - 1]
      const chips = children.slice(0, -1)
      setClickable(
        chips.some((el) => el.querySelector("a[href], button, [role='button']"))
      )
      const w = (el: HTMLElement) => el.getBoundingClientRect().width
      const buttonWidth = w(button)
      const tops: number[] = []
      for (const el of chips)
        if (!tops.includes(el.offsetTop)) tops.push(el.offsetTop)
      tops.sort((a, b) => a - b)
      const lineOf = (el: HTMLElement) => tops.indexOf(el.offsetTop)
      let k = chips.findIndex((el) => lineOf(el) >= lines)
      if (k === -1) k = chips.length
      let next = Math.min(k, cap)
      if (next < n) {
        // Room for "+N more" at the end of the last allowed line.
        const room = (count: number) => {
          if (count === 0) return true
          const last = chips[count - 1]
          // The next item started a new line within the limit: the button
          // can go there instead.
          if (lineOf(last) < lines - 1) return true
          return last.offsetLeft + w(last) + GAP + buttonWidth <= width
        }
        while (next > 0 && !room(next)) next--
      }
      let squeezeTo: number | null = null
      if (next === 0 && n > 0) {
        // Keep the first item and let it shrink so "+N more" fits beside
        // it; when that leaves it unreadable, show one summary button
        // ("50 tags", same popover) instead of a chip reading "Stre...".
        next = 1
        const room = Math.floor(width - GAP - buttonWidth)
        if (n > 1 && w(chips[0]) > room) {
          if (room >= MIN_SQUEEZE) squeezeTo = room
          else next = 0
        }
      }
      setFit(next)
      setSqueeze(squeezeTo)
      setMeasured(true)
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    // Re-fold in the same frame the width changed (ResizeObserver runs after
    // layout, before paint): while a sidebar animates, the list never paints
    // a frame with the old fold at the new width.
    const observer = new ResizeObserver(() => flushSync(measure))
    observer.observe(host)
    return () => observer.disconnect()
  }, [signature, lines, cap, n, clickable])

  if (!n) return empty ? <>{empty}</> : null
  const rest = n - fit
  // "+N more" shares its line's height: 28px items (filter chips) get `sm`.
  const moreSize = itemHeight >= 28 ? "sm" : "xs"
  const kind = clickable ? "button" : "label"
  const clip = lines * itemHeight + (lines - 1) * GAP
  return (
    <div
      ref={wrap}
      data-slot="overflow-wrap"
      className={cn("relative min-w-0", className)}
    >
      {/* The measuring copy: every item plus the widest button, invisible.
          The zero-height clip keeps it out of any ancestor's scroll size
          (an overflow-hidden card could otherwise be scrolled onto it). */}
      <div
        aria-hidden
        className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden"
      >
        <ul ref={probe} inert className="flex flex-wrap items-center gap-1">
          {probed.map((item, i) => (
            <li key={i} className="flex min-w-0">
              {item}
            </li>
          ))}
          <li className={cn("flex", kind === "label" && STACK_ROOM)}>
            <MoreControl kind={kind} count={n} size={moreSize} />
          </li>
        </ul>
      </div>
      <ul
        data-slot="overflow-list"
        data-lines={lines}
        aria-label={ariaLabel ?? noun}
        // One line (a table cell) never wraps once measured: if the cell
        // narrows faster than the fold catches up, the last chip is cut at
        // the edge for that frame; the row never grows.
        className={cn(
          "flex min-w-0 items-center gap-1",
          measured && lines === 1 ? "flex-nowrap" : "flex-wrap"
        )}
        style={
          !measured
            ? { maxHeight: clip, overflow: "clip" }
            : lines === 1
              ? { overflowX: "clip", overflowClipMargin: 3 }
              : undefined
        }
      >
        {items.slice(0, fit).map((item, i) => (
          <li
            key={i}
            className={cn(
              "flex min-w-0",
              measured && lines === 1 && "shrink-0"
            )}
            style={
              i === 0 && squeeze !== null ? { maxWidth: squeeze } : undefined
            }
          >
            {item}
          </li>
        ))}
        {rest > 0 ? (
          <li className={cn("flex shrink-0", kind === "label" && STACK_ROOM)}>
            <AllPopover
              kind={kind}
              size={moreSize}
              items={items}
              texts={texts}
              noun={noun}
              rest={rest}
              summary={fit === 0}
              searchAt={searchAt}
            />
          </li>
        ) : null}
      </ul>
    </div>
  )
}

/**
 * The fold control. `label`: a tag-shaped button (it reads as one more label,
 * yet keyboard and touch still reach it). `button`: an outline button.
 */
function MoreControl({
  kind,
  count,
  size,
  children,
  className,
  ...props
}: {
  kind: "label" | "button"
  count: number
  size: "xs" | "sm"
} & React.ComponentProps<"button">) {
  const text = children ?? `+${num(count)} more`
  if (kind === "label")
    return (
      <button
        type="button"
        data-overflow-more="label"
        className={cn(
          TAG_CLASS,
          "cursor-default bg-label text-label-fg tabular-nums outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-expanded:text-foreground",
          className
        )}
        {...props}
      >
        {text}
      </button>
    )
  return (
    <Button
      variant="outline"
      size={size}
      data-overflow-more="button"
      // The chip's outline, so a fold button and the chips beside it match.
      className={cn(
        "shrink-0 border-action-line bg-transparent tabular-nums hover:bg-wash aria-expanded:bg-wash dark:border-action-line dark:bg-transparent dark:hover:bg-wash dark:aria-expanded:bg-wash",
        className
      )}
      {...props}
    >
      {text}
    </Button>
  )
}

function AllPopover({
  items,
  texts,
  noun,
  rest,
  summary = false,
  searchAt,
  size,
  kind,
}: {
  kind: "label" | "button"
  size: "xs" | "sm"
  items: React.ReactNode[]
  texts?: readonly string[]
  noun: string
  rest: number
  /** No item fits beside the button: it reads "50 tags" instead of "+50 more". */
  summary?: boolean
  searchAt: number
}) {
  const [query, setQuery] = useState("")
  const id = useId()
  const searchable = !!texts && items.length > searchAt
  const q = query.trim().toLowerCase()
  const shown = items
    .map((item, i) => [item, i] as const)
    .filter(
      ([, i]) => !q || !texts || (texts[i] ?? "").toLowerCase().includes(q)
    )
  return (
    <Popover onOpenChange={(open) => (open ? null : setQuery(""))}>
      <PopoverTrigger
        // A label is read, not pressed: pointing at it is enough to see the rest.
        openOnHover={kind === "label"}
        delay={120}
        closeDelay={120}
        render={
          <MoreControl
            kind={kind}
            count={rest}
            size={size}
            aria-label={
              summary
                ? `Show all ${num(items.length)} ${noun}`
                : `Show all ${num(items.length)} ${noun} (${num(rest)} more)`
            }
          >
            {summary ? `${num(items.length)} ${noun}` : undefined}
          </MoreControl>
        }
      />
      <PopoverContent
        align="start"
        // Sized to its chips, capped: two labels make a two-label popup. A
        // searchable one keeps one width so typing doesn't resize it.
        collisionPadding={16}
        className={cn(
          "max-w-[min(24rem,calc(100vw-2rem))] gap-1.5 p-2",
          searchable ? "w-[min(24rem,calc(100vw-2rem))]" : "w-fit"
        )}
      >
        <p
          id={`${id}-title`}
          className="px-0.5 text-[11px] leading-4 text-muted-foreground"
        >
          All {num(items.length)} {noun}
        </p>
        {searchable ? (
          <Input
            // eslint-disable-next-line no-restricted-syntax -- OverflowList internal filter
            type="search"
            autoComplete="off"
            spellCheck={false}
            aria-label={`Search ${noun}`}
            placeholder="Part of a name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-7"
          />
        ) : null}
        <FadeScroll contain className="max-h-72" label={`All ${noun}`}>
          {shown.length ? (
            // One item per row: long names read in full width,
            // no ragged two-per-line wrap.
            <ul
              aria-labelledby={`${id}-title`}
              className="flex flex-col items-start gap-1 p-0.5"
            >
              {shown.map(([item, i]) => (
                <li key={i} className="flex max-w-full min-w-0">
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-2 text-xs text-muted-foreground">
              No {noun} match.
            </p>
          )}
        </FadeScroll>
      </PopoverContent>
    </Popover>
  )
}
