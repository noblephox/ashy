"use client"

import { isValidElement, useRef, useState } from "react"
import { ChevronDownIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { num } from "@/lib/format"
import { cn } from "@/lib/utils"

/*
 * Scale rules (docs/DESIGN_GUIDELINES.md §5 Scale): no list or panel grows unbounded.
 * Pick one per list:
 *   - a server-paged table: `ListTable` + `Pager`;
 *   - a short list on a detail page or card: `CappedList` (first `cap`
 *     rows, then an outline "Show all N <noun>" Button);
 *   - a list inside a fixed frame (popover, aside, sheet, card body):
 *     `FadeScroll` (bounded height, edge fades while more is hidden).
 */

/**
 * The first `cap` items, then "Show all N <noun>" (never for one hidden
 * item: with cap+1 items all show). The button toggles to "Show fewer".
 *
 *   const capped = useCapped(rows, 10)
 *   capped.shown.map(...); <ShowAllButton capped={capped} noun="fires" />
 */
export function useCapped<T>(items: readonly T[], cap: number) {
  const [expanded, setExpanded] = useState(false)
  const folds = items.length > cap + 1
  const shown = folds && !expanded ? items.slice(0, cap) : items
  return {
    shown,
    total: items.length,
    hidden: items.length - shown.length,
    folds,
    expanded,
    toggle: () => setExpanded((v) => !v),
  }
}

export type Capped = ReturnType<typeof useCapped>

/** The "Show all N <noun>" / "Show fewer" Button for `useCapped`. */
export function ShowAllButton({
  capped,
  noun,
  controls,
  className,
}: {
  capped: Pick<Capped, "folds" | "expanded" | "total" | "toggle">
  noun: string
  /** The id of the list it expands. */
  controls?: string
  className?: string
}) {
  if (!capped.folds) return null
  return (
    <Button
      variant="outline"
      size="default"
      data-disclosure-toggle=""
      aria-expanded={capped.expanded}
      aria-controls={controls}
      onClick={capped.toggle}
      className={cn("w-fit pointer-coarse:h-10", className)}
    >
      <ChevronDownIcon
        data-icon="inline-start"
        aria-hidden
        className={cn(
          "transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          capped.expanded && "rotate-180"
        )}
      />
      {capped.expanded ? "Show fewer" : `Show all ${num(capped.total)} ${noun}`}
    </Button>
  )
}

const SELF_PADDED_CLASS_RE = /(?:^|[\s:])(?:p|px|py|pt|pb|pl|pr|ps|pe)-\S+/
const FLUSH_SCROLL_CLASS_RE =
  /(?:^|[\s:])(?:surface|rounded-none|(?:p|px|py|pt|pb|pl|pr|ps|pe)-\S+)/
const FULL_WIDTH_CLASS_RE = /(?:^|[\s:])w-(?:full|screen|dvw|svw|lvw)\b/

/**
 * A list capped at `cap` rows with a "Show all N" Button under it.
 *
 *   <CappedList items={fires} cap={10} noun="fires" getKey={(f) => f.id}
 *     renderItem={(f) => <FireRow fire={f} />} />
 */
export function CappedList<T>({
  items,
  cap = 10,
  noun,
  getKey,
  renderItem,
  id,
  variant = "framed",
  density = "comfortable",
  className,
  itemClassName,
  "aria-label": ariaLabel,
}: {
  items: readonly T[]
  cap?: number
  noun: string
  getKey: (item: T, index: number) => React.Key
  renderItem: (item: T, index: number) => React.ReactNode
  id?: string
  /** `"framed"` (default) wraps the list in a surface with row dividers; `"plain"` renders an unstyled `<ul>`. */
  variant?: "framed" | "plain"
  /** Default row padding for framed items (`"comfortable"` = 16x12px, `"compact"` = 16x10px). Skipped when the rendered row supplies its own padding (`EntityRow`, `Item`, or custom `p-*`). */
  density?: "comfortable" | "compact"
  /** On the `<ul>`. */
  className?: string
  /** On each `<li>`. */
  itemClassName?: string
  "aria-label"?: string
}) {
  const capped = useCapped(items, cap)
  if (items.length === 0) return null
  const defaultRowPad = density === "compact" ? "px-4 py-2.5" : "px-4 py-3"
  return (
    <div
      data-slot="capped-list"
      data-framed={variant === "framed" ? "" : undefined}
      data-density={density}
      className="grid min-w-0 gap-2"
    >
      <ul
        id={id}
        aria-label={ariaLabel}
        className={cn(
          "min-w-0",
          variant === "framed" && "overflow-clip divide-y divide-border surface",
          className
        )}
      >
        {capped.shown.map((item, i) => {
          const node = renderItem(item, i)
          const childHasOwnPadding =
            isValidElement<{ className?: unknown }>(node) &&
            typeof node.props.className === "string" &&
            SELF_PADDED_CLASS_RE.test(node.props.className)
          return (
            <li
              key={getKey(item, i)}
              className={cn(
                variant === "framed" &&
                  !childHasOwnPadding && [
                    defaultRowPad,
                    "has-[>[data-slot=entity-row]]:p-0 has-[>[data-slot=item]]:p-0",
                  ],
                itemClassName
              )}
            >
              {node}
            </li>
          )
        })}
      </ul>
      <ShowAllButton capped={capped} noun={noun} controls={id} />
    </div>
  )
}

/**
 * A bounded scroll area (give it a `max-h-*`): it scrolls inside, and fades
 * the edge where more is hidden (bottom, top, or both), so a cut-off list
 * reads as "more". Focusable and named, so keyboard users can scroll it.
 *
 * It never swallows the wheel (docs/DESIGN_GUIDELINES.md › One scroller per
 * band): no `overscroll-behavior` on the page, so a box that doesn't overflow
 * (its `max-h` not reached) passes the wheel to the page, and one that does
 * hands it on at either end. `contain` (popovers and sheets only) stops the
 * page behind from scrolling, and only while the box really overflows:
 * `overscroll-behavior: contain` on a box with nothing to scroll blocks the
 * page in Gecko and Chromium alike.
 */
export function FadeScroll({
  className,
  label,
  contain = false,
  flush,
  children,
}: {
  /** Must include a `max-h-*` (or a fixed height). */
  className?: string
  /** Names the scroll region for screen readers. */
  label?: string
  /** Inside a portalled popover only: always keep the wheel in (never on a page box). */
  contain?: boolean
  /** Edge-to-edge rows (framed `surface` or `rounded-none` popovers): skip focus-ring bleed padding. */
  flush?: boolean
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [fade, setFade] = useState<"none" | "top" | "bottom" | "both">("none")
  const isFlush =
    flush ??
    (typeof className === "string" && FLUSH_SCROLL_CLASS_RE.test(className))
  const hasExplicitFullWidth =
    typeof className === "string" && FULL_WIDTH_CLASS_RE.test(className)
  useIsomorphicLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const more = el.scrollHeight - el.clientHeight > 1
      const top = more && el.scrollTop > 1
      const bottom =
        more && el.scrollTop + el.clientHeight < el.scrollHeight - 1
      setFade(top && bottom ? "both" : top ? "top" : bottom ? "bottom" : "none")
    }
    update()
    el.addEventListener("scroll", update, { passive: true })
    if (typeof ResizeObserver === "undefined")
      return () => el.removeEventListener("scroll", update)
    let raf = 0
    const schedule = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(el)
    if (contentRef.current) observer.observe(contentRef.current)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener("scroll", update)
      observer.disconnect()
    }
  }, [])
  const scrolls = fade !== "none"
  return (
    <div
      ref={ref}
      data-fade={fade}
      data-slot="fade-scroll"
      role={scrolls && label ? "region" : undefined}
      aria-label={scrolls && label ? label : undefined}
      tabIndex={scrolls ? 0 : undefined}
      className={cn(
        "min-h-0 scroll-py-1 overflow-y-auto rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        !isFlush && (hasExplicitFullWidth ? "-my-1 py-1" : "-m-1 p-1"),
        // Deterministic (it must not flicker as the data arrives):
        // `contain` is only for portalled popovers, where the wheel has no
        // page to chain to anyway, so it always applies there.
        // In a popup the fade alone says "more below": no scrollbar, which a
        // Mac's overlay scrollbars would otherwise flash as the popup opens.
        // Wheel, trackpad and keys still scroll it.
        contain && "no-scrollbar overscroll-contain",
        fade === "bottom" && "scroll-fade-b",
        fade === "top" && "scroll-fade-t",
        fade === "both" && "scroll-fade-y",
        className
      )}
    >
      <div ref={contentRef} className="min-w-0">
        {children}
      </div>
    </div>
  )
}
