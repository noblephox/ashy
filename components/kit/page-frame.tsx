"use client"

import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

/**
 * Wraps the AppShell page body and keys on `pathname` so `animate-page-in`
 * replays cleanly on App Router client navigations as well as full loads.
 */
export function PageFrame({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  return (
    <div key={pathname} className={cn("min-w-0 animate-page-in", className)}>
      {children}
    </div>
  )
}
