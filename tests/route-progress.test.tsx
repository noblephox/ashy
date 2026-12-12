import { createElement } from "react"
import { act, fireEvent, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

let mockPathname = "/demo"

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}))

import {
  RouteProgress,
  startRouteProgress,
} from "@/components/kit/route-progress"

describe("RouteProgress", () => {
  beforeEach(() => {
    mockPathname = "/demo"
    window.history.replaceState({}, "", "/demo")
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("reveals on Next.js Link clicks even when bubble-phase onClick calls preventDefault", () => {
    const { rerender } = render(
      <>
        <RouteProgress />
        {createElement(
          "a",
          {
            href: "/demo/items/new",
            onClick: (event: React.MouseEvent) => {
              event.preventDefault()
            },
          },
          "New item"
        )}
      </>
    )

    const link = document.querySelector('a[href="/demo/items/new"]')!
    fireEvent.click(link)
    expect(document.querySelector('[data-slot="route-progress"]')).toBeNull()

    act(() => {
      vi.advanceTimersByTime(80)
    })
    const bar = document.querySelector('[data-slot="route-progress"]')
    expect(bar).not.toBeNull()
    expect(bar?.getAttribute("data-phase")).toBe("loading")

    mockPathname = "/demo/items/new"
    rerender(
      <>
        <RouteProgress />
        {createElement("a", { href: "/demo/items/new" }, "New item")}
      </>
    )
    expect(
      document
        .querySelector('[data-slot="route-progress"]')
        ?.getAttribute("data-phase")
    ).toBe("finishing")

    act(() => {
      vi.advanceTimersByTime(160)
    })
    expect(document.querySelector('[data-slot="route-progress"]')).toBeNull()
  })

  it("reveals on programmatic startRouteProgress (e.g. CommandPalette router.push)", () => {
    render(<RouteProgress />)
    act(() => {
      startRouteProgress("/demo/items/item-002")
      vi.advanceTimersByTime(80)
    })
    expect(
      document
        .querySelector('[data-slot="route-progress"]')
        ?.getAttribute("data-phase")
    ).toBe("loading")
  })

  it("stays silent when a document capture guard stops propagation (dirty form)", () => {
    const guard = (event: MouseEvent) => {
      event.preventDefault()
      event.stopPropagation()
    }
    document.addEventListener("click", guard, { capture: true })
    try {
      render(
        <>
          <RouteProgress />
          {createElement("a", { href: "/demo/items/new" }, "New item")}
        </>
      )
      const link = document.querySelector('a[href="/demo/items/new"]')!
      fireEvent.click(link)
      act(() => {
        vi.advanceTimersByTime(120)
      })
      expect(document.querySelector('[data-slot="route-progress"]')).toBeNull()
    } finally {
      document.removeEventListener("click", guard, { capture: true })
    }
  })

  it("ignores aria-disabled links", () => {
    render(
      <>
        <RouteProgress />
        {createElement(
          "a",
          {
            href: "/demo/items/new",
            "aria-disabled": "true",
            onClick: (event: React.MouseEvent) => event.preventDefault(),
          },
          "Disabled"
        )}
      </>
    )
    const link = document.querySelector('a[href="/demo/items/new"]')!
    fireEvent.click(link)
    act(() => {
      vi.advanceTimersByTime(120)
    })
    expect(document.querySelector('[data-slot="route-progress"]')).toBeNull()
  })

  it("stays idle when a fast navigation commits during the finishing fade", () => {
    const { rerender } = render(<RouteProgress />)

    // 1. Slow navigation enters loading then commits into finishing.
    act(() => {
      startRouteProgress("/demo/rules")
      vi.advanceTimersByTime(80)
    })
    expect(
      document
        .querySelector('[data-slot="route-progress"]')
        ?.getAttribute("data-phase")
    ).toBe("loading")

    mockPathname = "/demo/rules"
    window.history.replaceState({}, "", "/demo/rules")
    rerender(<RouteProgress />)
    expect(
      document
        .querySelector('[data-slot="route-progress"]')
        ?.getAttribute("data-phase")
    ).toBe("finishing")

    // 2. Second navigation starts during the 160ms finishing fade and commits < 80ms.
    act(() => {
      vi.advanceTimersByTime(20)
      startRouteProgress("/demo/settings")
    })
    act(() => {
      vi.advanceTimersByTime(20)
    })
    mockPathname = "/demo/settings"
    window.history.replaceState({}, "", "/demo/settings")
    rerender(<RouteProgress />)

    // 3. Past the 80ms reveal window and longer, the bar must stay idle.
    for (const step of [100, 300, 1500, 4000]) {
      act(() => {
        vi.advanceTimersByTime(step)
      })
      expect(document.querySelector('[data-slot="route-progress"]')).toBeNull()
    }
  })

  it("still reveals cleanly for a slow navigation started during the finishing fade", () => {
    const { rerender } = render(<RouteProgress />)

    act(() => {
      startRouteProgress("/demo/rules")
      vi.advanceTimersByTime(80)
    })
    mockPathname = "/demo/rules"
    window.history.replaceState({}, "", "/demo/rules")
    rerender(<RouteProgress />)
    expect(
      document
        .querySelector('[data-slot="route-progress"]')
        ?.getAttribute("data-phase")
    ).toBe("finishing")

    act(() => {
      vi.advanceTimersByTime(20)
      startRouteProgress("/demo/settings")
      vi.advanceTimersByTime(80)
    })
    expect(
      document
        .querySelector('[data-slot="route-progress"]')
        ?.getAttribute("data-phase")
    ).toBe("loading")

    mockPathname = "/demo/settings"
    window.history.replaceState({}, "", "/demo/settings")
    rerender(<RouteProgress />)
    expect(
      document
        .querySelector('[data-slot="route-progress"]')
        ?.getAttribute("data-phase")
    ).toBe("finishing")

    act(() => {
      vi.advanceTimersByTime(160)
    })
    expect(document.querySelector('[data-slot="route-progress"]')).toBeNull()
  })
})
