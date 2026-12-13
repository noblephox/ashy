"use client"

import * as React from "react"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// Local edit: the segmented look lives here (the bottom layer); kit/segmented reuses it.
// Where the track scrolls, the edge with more behind it fades (from the first
// paint, and only in browsers that can tell there is more).
export const SEGMENTED_TRACK =
  "isolate supports-[animation-timeline:scroll()]:scroll-fade-x [--scroll-fade-reveal:--spacing(6)] inline-flex h-8 w-fit max-w-full shrink-0 scroll-px-[3px] items-center gap-0.5 overflow-x-auto rounded-lg bg-segment-track p-[3px] text-muted-foreground no-scrollbar pointer-coarse:h-10 in-data-[slot=field]:max-sm:h-10 in-data-[slot=field]:max-sm:text-base in-data-[slot=field]:pointer-coarse:text-base"

// Touch: a 36px item gets a 40px hit area (`touch-hit`), as tall as the track.
export const SEGMENTED_ITEM =
  "touch-hit relative inline-flex h-6.5 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors duration-100 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 pointer-coarse:h-9 in-data-[slot=field]:max-sm:h-9 in-data-[slot=field]:max-sm:text-base in-data-[slot=field]:pointer-coarse:text-base [&_svg]:size-4 [&_svg]:shrink-0"

/** The raised pill of the selected item: matches stock shadcn TabsTrigger active state. */
export const SEGMENTED_PILL =
  "rounded-md border border-transparent bg-segment-pill shadow-sm dark:border-input"
export const SEGMENTED_SELECTED = `${SEGMENTED_PILL} text-foreground`
/** Not selected: hover is a hint, never as bright as the selected item. */
export const SEGMENTED_IDLE =
  "not-disabled:not-aria-disabled:hover:bg-foreground/4 not-disabled:not-aria-disabled:hover:text-foreground/70 dark:not-disabled:not-aria-disabled:hover:bg-foreground/4 dark:not-disabled:not-aria-disabled:hover:text-foreground/80"

/*
 * The strip belongs to what it switches: it stands 8px above it, the gap a
 * filter row has to its table, and filters of the views go between the two
 * (children of Tabs), in the same tight group. Don't widen the gap on a screen.
 * Tabs that switch a whole page stand beside its title instead
 * (`PageHeader views`), and the Tabs around the page take the page's gap.
 */
function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        "group/tabs flex min-w-0 gap-2 data-horizontal:flex-col",
        className
      )}
      {...props}
    />
  )
}

/*
 * ONE tab style app-wide (docs/DESIGN_GUIDELINES.md §7 Shell and navigation): the segmented look, a muted
 * `h-8` track with `h-6.5` items, the active one a raised pill
 * (the same as `Segmented` next to it). `variant="line"` is kept only so old
 * call sites compile; it renders the same track. The track scrolls sideways
 * without a scrollbar when it can't fit, and fades at the edge with more.
 */
const tabsListVariants = cva(
  [
    "group/tabs-list",
    SEGMENTED_TRACK,
    "group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col",
  ].join(" "),
  {
    variants: {
      variant: {
        default: "",
        /** @deprecated Same as default: one tab style. */
        line: "",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  children,
  ref,
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  const listRef = React.useRef<HTMLDivElement | null>(null)
  const setRefs = React.useCallback(
    (node: HTMLDivElement | null) => {
      listRef.current = node
      if (typeof ref === "function") {
        ref(node)
      } else if (ref && "current" in ref) {
        ref.current = node
      }
    },
    [ref]
  )

  React.useEffect(() => {
    const el = listRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    let raf = 0
    const prevSizes = new WeakMap<Element, string>()
    const observer = new ResizeObserver((entries) => {
      let resized = false
      for (const entry of entries) {
        const size = `${Math.round(entry.contentRect.width * 10)}x${Math.round(entry.contentRect.height * 10)}`
        const prev = prevSizes.get(entry.target)
        prevSizes.set(entry.target, size)
        if (prev !== undefined && prev !== size) {
          resized = true
        }
      }
      if (!resized) return
      el.dataset.resizing = "true"
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          delete el.dataset.resizing
        })
      })
    })
    const observeAll = () => {
      observer.disconnect()
      observer.observe(el)
      for (const tab of Array.from(
        el.querySelectorAll<HTMLElement>('[role="tab"]')
      )) {
        observer.observe(tab)
      }
    }
    observeAll()
    const mutations =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(observeAll)
    mutations?.observe(el, { childList: true })
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      mutations?.disconnect()
      delete el.dataset.resizing
    }
  }, [])

  return (
    <TabsPrimitive.List
      ref={setRefs}
      data-slot="tabs-list"
      data-variant={variant}
      className={cn("relative", tabsListVariants({ variant }), className)}
      {...props}
    >
      {children}
      {/* Local edit: Base UI sliding indicator pill synced to active tab geometry. */}
      <TabsPrimitive.Indicator
        data-slot="tabs-indicator"
        className={cn(
          SEGMENTED_PILL,
          "pointer-events-none absolute top-0 left-0 z-0 h-(--active-tab-height) w-(--active-tab-width) translate-x-(--active-tab-left) translate-y-(--active-tab-top) not-data-[activation-direction=none]:transition-[translate,transform,width,height] not-data-[activation-direction=none]:duration-150 not-data-[activation-direction=none]:ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[resizing=true]/tabs-list:transition-none!"
        )}
      />
    </TabsPrimitive.List>
  )
}

function TabsTrigger({
  className,
  onFocus,
  onClick,
  ...props
}: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      onFocus={(event) => {
        onFocus?.(event)
        event.currentTarget.scrollIntoView?.({
          inline: "nearest",
          block: "nearest",
        })
      }}
      onClick={(event) => {
        onClick?.(event)
        event.currentTarget.scrollIntoView?.({
          inline: "nearest",
          block: "nearest",
        })
      }}
      className={cn(
        SEGMENTED_ITEM,
        "not-data-active:not-disabled:not-aria-disabled:hover:bg-foreground/4 not-data-active:not-disabled:not-aria-disabled:hover:text-foreground/70 dark:not-data-active:not-disabled:not-aria-disabled:hover:bg-foreground/4 dark:not-data-active:not-disabled:not-aria-disabled:hover:text-foreground/80",
        "z-10 group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5",
        // Fallback pill on SSR / pre-hydration while Base UI Indicator is [hidden],
        // seamlessly handed off to the gliding indicator once hydrated.
        // Matches SEGMENTED_PILL (rounded-md border border-transparent bg-segment-pill shadow-sm dark:border-input).
        "data-active:text-foreground group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:border group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:border-transparent group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:bg-segment-pill group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:shadow-sm dark:group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:border-input",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn(
        "min-w-0 flex-1 rounded-md text-sm transition-opacity duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-starting-style:opacity-0 data-ending-style:hidden",
        className
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
