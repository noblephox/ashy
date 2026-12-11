"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// Local edit: the segmented look lives here (the bottom layer); kit/segmented reuses it.
// Where the track scrolls, the edge with more behind it fades (from the first
// paint, and only in browsers that can tell there is more).
export const SEGMENTED_TRACK =
  "isolate supports-[animation-timeline:scroll()]:scroll-fade-x [--scroll-fade-reveal:--spacing(6)] inline-flex h-8 w-fit max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-[3px] text-muted-foreground no-scrollbar pointer-coarse:h-10 in-data-[slot=field]:max-sm:h-10 in-data-[slot=field]:max-sm:text-base in-data-[slot=field]:pointer-coarse:text-base"

export const SEGMENTED_ITEM =
  "relative inline-flex h-6.5 shrink-0 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors duration-100 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50 pointer-coarse:h-9 in-data-[slot=field]:max-sm:h-9 in-data-[slot=field]:max-sm:text-base in-data-[slot=field]:pointer-coarse:text-base [&_svg]:size-4 [&_svg]:shrink-0"

/** The raised pill of the selected item: a plain fill, one step brighter than
 *  a hovered item's, no edge. */
export const SEGMENTED_PILL =
  "rounded-md bg-background dark:bg-foreground/10"
export const SEGMENTED_SELECTED = `${SEGMENTED_PILL} text-foreground`
/** Not selected: hover is a hint, never as bright as the selected item. */
export const SEGMENTED_IDLE =
  "hover:bg-foreground/4 hover:text-foreground/70 dark:hover:bg-foreground/5 dark:hover:text-foreground/80"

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
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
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
          "pointer-events-none absolute top-0 left-0 z-0 h-(--active-tab-height) w-(--active-tab-width) translate-x-(--active-tab-left) translate-y-(--active-tab-top) not-data-[activation-direction=none]:transition-[translate,transform,width,height] not-data-[activation-direction=none]:duration-150 not-data-[activation-direction=none]:ease-[cubic-bezier(0.22,1,0.36,1)]"
        )}
      />
    </TabsPrimitive.List>
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        SEGMENTED_ITEM,
        "not-data-active:hover:bg-foreground/4 not-data-active:hover:text-foreground/70 dark:not-data-active:hover:bg-foreground/5 dark:not-data-active:hover:text-foreground/80",
        "z-10 group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-disabled:pointer-events-none aria-disabled:opacity-50",
        // Fallback pill on SSR / pre-hydration while Base UI Indicator is [hidden],
        // seamlessly handed off to the gliding indicator once hydrated.
        "data-active:text-foreground group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:bg-background dark:group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:bg-foreground/10",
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
        "min-w-0 flex-1 rounded-md text-sm transition-opacity duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-starting-style:opacity-0",
        className
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
