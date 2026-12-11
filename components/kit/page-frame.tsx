import { cn } from "@/lib/utils"

/**
 * Wraps the AppShell page body inside `#main`.
 *
 * Resolved pages appear crisply with no opacity-0 blink on warm navigations;
 * slow/cold route transitions (>= 150ms) are handled by `PageSkeleton`'s own
 * delayed CSS reveal (`animate-skeleton-in`).
 *
 * `contained` (the panel column, PAGE_CONTAINER) marks the page as a stack of
 * blocks: on phones every block gap in it (`gap-6`) is 16px, the page's side
 * margin (app/kit.css, `[data-slot="page"]`). Screens just write `gap-6`.
 */
export function PageFrame({
  contained = false,
  className,
  children,
}: {
  contained?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      data-slot={contained ? "page" : undefined}
      className={cn("min-w-0", className)}
    >
      {children}
    </div>
  )
}
