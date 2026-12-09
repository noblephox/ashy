"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// Local edit: the segmented look lives here (the bottom layer); kit/segmented reuses it.
export const SEGMENTED_TRACK =
  "isolate inline-flex h-8 w-fit max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5 text-muted-foreground no-scrollbar pointer-coarse:h-10"

export const SEGMENTED_ITEM =
  "relative inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-100 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50 pointer-coarse:h-9 [&_svg]:size-4 [&_svg]:shrink-0"

export const SEGMENTED_SELECTED =
  "bg-background text-foreground dark:bg-input/40"
export const SEGMENTED_IDLE = "hover:text-foreground"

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
 * `h-8` track with `h-7` items, the active one raised on `bg-background`
 * (the same as `Segmented` next to it). `variant="line"` is kept only so old
 * call sites compile; it renders the same track. The track scrolls sideways
 * without a scrollbar when it can't fit.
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
        className="pointer-events-none absolute top-(--active-tab-top) left-(--active-tab-left) z-0 h-(--active-tab-height) w-(--active-tab-width) rounded-md bg-background transition-[left,top,width,height] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-input/40"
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
        SEGMENTED_IDLE,
        "z-10 group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-disabled:pointer-events-none aria-disabled:opacity-50",
        // Fallback pill on SSR / pre-hydration while Base UI Indicator is [hidden],
        // seamlessly handed off to the gliding indicator once hydrated.
        "data-active:text-foreground group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:bg-background dark:group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:bg-input/40",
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
        "min-w-0 flex-1 rounded-md text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
