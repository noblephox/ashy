"use client"

import { useEffect, useRef } from "react"

import { useSidebar } from "@/components/ui/sidebar"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"

/**
 * Default viewport width below which the expanded sidebar auto-folds to its
 * 48px icon rail (`768px..1279px`), giving narrow desktops (+208px) enough
 * horizontal budget so TabsList, FilterBar, MainAside, and tables never cramp.
 */
export const SIDEBAR_AUTO_COLLAPSE_BELOW = 1280

const writeCookie = (open: boolean) => {
  document.cookie = `sidebar_state=${open}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`
}

/**
 * Folds the sidebar to its icon rail on tablet and narrow-desktop widths
 * (`768px` up to `below - 1`, default `1279px`) and gives it back when the
 * window grows to `below` (`xl`, `1280px`) again. Below `768px` the sidebar
 * renders as an off-canvas `Sheet` popover. The user's saved preference (the
 * `sidebar_state` cookie) is preserved so desktop reloads stay unchanged.
 * Renders nothing; must sit inside AppShell (SidebarProvider).
 */
export function SidebarAutoCollapse({
  below = SIDEBAR_AUTO_COLLAPSE_BELOW,
}: {
  /** Fold to icon rail below this viewport width in px (min 769; default 1280). */
  below?: number
} = {}) {
  const { open, setOpen } = useSidebar()
  const openRef = useRef(open)
  const saved = useRef<boolean | null>(null)

  useEffect(() => {
    openRef.current = open
  }, [open])

  // Layout effect: fold before the first client paint after hydration.
  useIsomorphicLayoutEffect(() => {
    const maxPx = Math.max(768, Math.round(below) - 1)
    const mql = window.matchMedia(`(max-width: ${maxPx}px)`)
    const root = document.documentElement
    const apply = (instant: boolean) => {
      if (mql.matches) {
        if (saved.current === null) {
          saved.current = openRef.current
          if (openRef.current) {
            if (instant) {
              // The server rendered it expanded (the cookie): fold it without
              // the 200ms width transition, so a reload shows no collapse flash.
              root.dataset.sidebarInstant = ""
              requestAnimationFrame(() => {
                delete root.dataset.sidebarAutoFold
                requestAnimationFrame(() => delete root.dataset.sidebarInstant)
              })
            } else {
              delete root.dataset.sidebarAutoFold
            }
            setOpen(false)
            writeCookie(saved.current)
            return
          }
        }
      } else if (saved.current !== null) {
        const restore = saved.current
        saved.current = null
        if (restore !== openRef.current) setOpen(restore)
      }
      delete root.dataset.sidebarAutoFold
    }
    apply(true)
    const onChange = () => apply(false)
    mql.addEventListener("change", onChange)
    return () => mql.removeEventListener("change", onChange)
  }, [setOpen, below])

  return null
}
