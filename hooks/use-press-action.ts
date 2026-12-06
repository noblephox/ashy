"use client"

import * as React from "react"

// Base UI triggers that already open on mousedown via useClick({ event: 'mousedown' }).
const NATIVE_MOUSEDOWN_SLOTS = new Set([
  "dropdown-menu-trigger",
  "select-trigger",
  "combobox-trigger",
  "context-menu-trigger",
])

/**
 * Fires a button or button-styled link on primary mouse press (matching Base UI
 * SelectTrigger's `mousedown` + rAF timing) instead of waiting for mouse
 * release, while keeping input blur, dialog/popover focus, touch scrolling,
 * modifier-clicks, keyboard activation, and fast/synthetic clicks intact.
 */
export function usePressAction<T extends HTMLElement>({
  onPointerDown,
  onClickCapture,
}: {
  onPointerDown?: React.PointerEventHandler<T>
  onClickCapture?: React.MouseEventHandler<T>
}) {
  const pendingRafRef = React.useRef<number>(0)
  const cleanupRef = React.useRef<(() => void) | null>(null)

  React.useEffect(() => {
    return () => {
      if (pendingRafRef.current) {
        window.cancelAnimationFrame(pendingRafRef.current)
        pendingRafRef.current = 0
      }
      cleanupRef.current?.()
    }
  }, [])

  const handlePointerDown: React.PointerEventHandler<T> = (event) => {
    onPointerDown?.(event)
    if (event.defaultPrevented) return
    if (
      event.pointerType !== "mouse" ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }

    const el = event.currentTarget
    if (
      ("disabled" in el && (el as unknown as HTMLButtonElement).disabled) ||
      el.getAttribute("aria-disabled") === "true"
    ) {
      return
    }
    const slot = el.dataset.slot
    if (slot && NATIVE_MOUSEDOWN_SLOTS.has(slot)) return

    if (pendingRafRef.current) {
      window.cancelAnimationFrame(pendingRafRef.current)
      pendingRafRef.current = 0
    }
    cleanupRef.current?.()

    // Wait one animation frame (same timing as Base UI SelectTrigger) so the
    // browser completes mousedown focus/blur before the action runs, while
    // still executing immediately on press rather than waiting for release.
    pendingRafRef.current = window.requestAnimationFrame(() => {
      pendingRafRef.current = 0
      if (!el.isConnected) return
      if (
        ("disabled" in el && (el as unknown as HTMLButtonElement).disabled) ||
        el.getAttribute("aria-disabled") === "true"
      ) {
        return
      }

      el.click()

      // Swallow the paired native release click at window capture phase (before
      // document/React/Base UI handlers) so the action never runs twice.
      let releaseTimer = 0
      const cleanup = () => {
        window.removeEventListener("click", onReleaseClick, true)
        window.removeEventListener("pointerup", onPointerUp, true)
        window.removeEventListener("pointercancel", onPointerUp, true)
        if (releaseTimer) window.clearTimeout(releaseTimer)
        if (cleanupRef.current === cleanup) cleanupRef.current = null
      }
      const onReleaseClick = (clickEvent: MouseEvent) => {
        if (
          clickEvent.target instanceof Node &&
          (clickEvent.target === el || el.contains(clickEvent.target))
        ) {
          clickEvent.preventDefault()
          clickEvent.stopImmediatePropagation()
        }
        cleanup()
      }
      const onPointerUp = () => {
        releaseTimer = window.setTimeout(cleanup, 0)
      }
      cleanupRef.current = cleanup
      window.addEventListener("click", onReleaseClick, {
        capture: true,
        once: true,
      })
      window.addEventListener("pointerup", onPointerUp, {
        capture: true,
        once: true,
      })
      window.addEventListener("pointercancel", onPointerUp, {
        capture: true,
        once: true,
      })
    })
  }

  const handleClickCapture: React.MouseEventHandler<T> = (event) => {
    // Fast click (release arrived before rAF): cancel the scheduled press click
    // and let this native click execute normally.
    if (pendingRafRef.current) {
      window.cancelAnimationFrame(pendingRafRef.current)
      pendingRafRef.current = 0
    }
    onClickCapture?.(event)
  }

  return {
    onPointerDown: handlePointerDown,
    onClickCapture: handleClickCapture,
  }
}
