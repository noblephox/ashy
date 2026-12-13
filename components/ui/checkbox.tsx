"use client"

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox"
import { cn } from "cn"
import { CheckIcon, MinusIcon } from "lucide-react"

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        // Local edit: an unchecked box answers the pointer (edge and fill), like every other pressable.
        "peer group/checkbox relative flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-foreground/46 transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none hover:not-data-disabled:not-data-readonly:data-unchecked:border-foreground/60 hover:not-data-disabled:not-data-readonly:data-unchecked:bg-wash dark:hover:not-data-disabled:not-data-readonly:data-unchecked:border-foreground/65 dark:hover:not-data-disabled:not-data-readonly:data-unchecked:bg-wash group-has-disabled/field:opacity-50 after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 group-has-[:focus-visible]/field-label:focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 aria-invalid:aria-checked:border-primary-edge data-indeterminate:border-primary-edge data-indeterminate:bg-primary data-indeterminate:text-primary-foreground dark:border-foreground/50 dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 dark:data-indeterminate:border-primary-edge dark:data-indeterminate:bg-primary data-checked:border-primary-edge data-checked:bg-primary data-checked:text-primary-foreground group-has-[:focus-visible]/field-label:data-checked:border-primary-edge dark:data-checked:border-primary-edge dark:data-checked:bg-primary",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        keepMounted
        className="pointer-events-none grid place-content-center text-current transition-[scale,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] data-ending-style:scale-50 data-ending-style:opacity-0 data-starting-style:scale-50 data-starting-style:opacity-0 data-unchecked:scale-50 data-unchecked:opacity-0 [&>svg]:size-3.5"
      >
        {/* Local edit: indeterminate (a table's page checkbox) draws a dash. */}
        <CheckIcon className="col-start-1 row-start-1 scale-100 opacity-100 transition-[scale,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-indeterminate/checkbox:scale-50 group-data-indeterminate/checkbox:opacity-0" />
        <MinusIcon className="col-start-1 row-start-1 scale-50 opacity-0 transition-[scale,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-indeterminate/checkbox:scale-100 group-data-indeterminate/checkbox:opacity-100" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
