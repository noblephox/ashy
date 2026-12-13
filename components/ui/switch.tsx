"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn } from "cn"

// The ::after is the hit area: 8px either side, 6px over and under; on a
// touch screen 40px tall (same look).
function Switch({
  className,
  size = "default",
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch relative inline-flex shrink-0 items-center align-middle rounded-full border-0 p-0.5 transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none group-has-disabled/field:opacity-50 after:absolute after:-inset-x-2 after:-inset-y-1.5 pointer-coarse:after:inset-y-[calc(50%-20px)] focus-visible:ring-3 focus-visible:ring-ring/50 group-has-[:focus-visible]/field-label:focus-visible:ring-0 aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-[size=default]:h-5 data-[size=default]:w-9 data-[size=sm]:h-4 data-[size=sm]:w-7 dark:aria-invalid:ring-destructive/40 data-checked:bg-primary hover:not-data-disabled:not-data-readonly:data-checked:bg-primary-hover data-checked:inset-ring data-checked:inset-ring-primary-edge data-unchecked:bg-foreground/28 hover:not-data-disabled:not-data-readonly:data-unchecked:bg-foreground/38 dark:data-unchecked:bg-foreground/25 dark:hover:not-data-disabled:not-data-readonly:data-unchecked:bg-foreground/35 data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block rounded-full bg-card ring-0 transition-[translate,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3 group-data-[size=default]/switch:data-checked:translate-x-4 group-data-[size=sm]/switch:data-checked:translate-x-3 data-checked:bg-primary-foreground group-data-[size=default]/switch:data-unchecked:translate-x-0 group-data-[size=sm]/switch:data-unchecked:translate-x-0 dark:data-unchecked:bg-foreground"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
