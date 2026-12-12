import { cn } from "cn"

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "pointer-events-none inline-flex h-5 w-fit min-w-5 items-center justify-center gap-1 rounded-sm border border-border/80 bg-muted/80 px-1 font-sans text-xs font-medium text-muted-foreground shadow-[0_1px_0_var(--border)] select-none dark:border-foreground/16 dark:bg-foreground/[0.09] dark:shadow-[0_1px_0_oklch(0_0_0/0.35)] in-data-[slot=tooltip-content]:border-background/25 in-data-[slot=tooltip-content]:bg-background/20 in-data-[slot=tooltip-content]:text-background in-data-[slot=tooltip-content]:shadow-none dark:in-data-[slot=tooltip-content]:border-foreground/18 dark:in-data-[slot=tooltip-content]:bg-foreground/12 dark:in-data-[slot=tooltip-content]:text-foreground dark:in-data-[slot=tooltip-content]:shadow-none [&_svg:not([class*='size-'])]:size-3",
        className
      )}
      {...props}
    />
  )
}

function KbdGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn("inline-flex items-center gap-1", className)}
      {...props}
    />
  )
}

export { Kbd, KbdGroup }
