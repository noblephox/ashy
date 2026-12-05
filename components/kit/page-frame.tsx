"use client"

import { cn } from "@/lib/utils"

/**
 * Wraps the AppShell page body inside `#main`.
 *
 * Resolved pages appear crisply with no opacity-0 blink on warm navigations;
 * slow/cold route transitions (>= 150ms) are handled by `PageSkeleton`'s own
 * delayed CSS reveal (`animate-skeleton-in`).
 */
export function PageFrame({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return <div className={cn("min-w-0", className)}>{children}</div>
}
