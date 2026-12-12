import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content max-h-72 min-h-16 w-full overflow-y-auto rounded-lg border border-input bg-card px-2.5 py-2 text-sm transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 read-only:bg-muted/65 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:disabled:bg-background/45 dark:read-only:border-border dark:read-only:bg-background/55 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        // Local edit: 16px text in a Field on phones and touch, like the Input's.
        "in-data-[slot=field]:max-sm:text-base in-data-[slot=field]:pointer-coarse:text-base",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
