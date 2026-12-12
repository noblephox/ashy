import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

import { TOUCH_FIELD } from "@/lib/touch-field"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-lg border border-input bg-card px-2.5 py-1 text-sm transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none file:mr-2 file:inline-flex file:h-6 file:cursor-pointer file:items-center file:rounded-md file:border file:border-border file:bg-muted file:px-2 file:text-xs file:font-medium file:text-foreground hover:file:bg-accent placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 read-only:bg-muted/65 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:disabled:bg-background/45 dark:read-only:border-border dark:read-only:bg-background/55 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        TOUCH_FIELD, // Local edit: 40px / 16px in a Field on touch.
        className
      )}
      {...props}
    />
  )
}

export { Input }
