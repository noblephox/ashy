import { StrictMode } from "react"
import { readFileSync } from "node:fs"
import path from "node:path"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const refresh = vi.fn()
const push = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push }),
  usePathname: () => "/",
}))

vi.mock("next/link", () => ({
  default: ({
    href,
    prefetch: _prefetch,
    onClick,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string
    prefetch?: boolean | null
  }) => {
    void _prefetch
    return (
      <a
        // eslint-disable-next-line no-restricted-syntax -- test stand-in for next/link
        href={href}
        {...rest}
        onClick={(event) => {
          onClick?.(event)
          event.preventDefault()
        }}
      />
    )
  },
}))

import { TablesMatrixScreen } from "@/app/(docs)/components/tables/matrix/_components/tables-matrix-screen"
import { DOCS_NAV } from "@/components/docs/nav"
import { PageFreshness } from "@/components/examples/page-freshness"
import { DateField } from "@/components/kit/date-field"
import { NotificationsBell } from "@/components/kit/notifications-bell"
import { paletteFilter } from "@/lib/commands"
import { day as formatDayLabel } from "@/lib/format"

const ROOT = process.cwd()

describe("F1 bug sweep guards", () => {
  beforeEach(() => {
    refresh.mockClear()
    push.mockClear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("F1-1: /start nav item matches Quick start, quick, and checklist", () => {
    const startItem = DOCS_NAV.flatMap((g) =>
      g.items.map((item) => ({ group: g.label ?? "", item }))
    ).find((entry) => entry.item.href === "/start")
    expect(startItem).toBeDefined()
    const kw = [
      startItem!.item.label,
      startItem!.group,
      ...(startItem!.item.keywords ?? []),
    ]
    for (const q of ["Quick start", "quick", "checklist"]) {
      expect(paletteFilter("nav:/start", q, kw)).toBeGreaterThan(0)
    }
  })

  it("F1-2: NotificationsBell footer allHref renders as a link, not role=button", async () => {
    render(
      <NotificationsBell
        items={[{ id: "n-1", title: "Alert", read: false, href: "/demo/items/1" }]}
        unread={1}
        allHref="/demo/activity"
        allLabel="Open Activity"
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
    const footerLink = await screen.findByRole("link", { name: "Open Activity" })
    expect(footerLink).toHaveAttribute("href", "/demo/activity")
    expect(footerLink).not.toHaveAttribute("role", "button")
    expect(
      screen.queryByRole("button", { name: "Open Activity" })
    ).toBeNull()
  })

  it("F1-3: navigation#keyboard documents manual activation for Tabs", () => {
    const src = readFileSync(
      path.join(ROOT, "app/(docs)/components/navigation/page.tsx"),
      "utf8"
    )
    expect(src).not.toContain("Move and select inside Tabs")
    expect(src).toContain("Move focus inside horizontal Tabs")
    expect(src).toContain("↑ / ↓ for vertical Tabs")
    expect(src).toContain("Enter or Space selects")
    expect(src).toContain("Move and select inside Segmented")
  })

  it("F1-4: inputs#keyboard documents Tab leaving CodeEditor and Mod+] indenting", () => {
    const src = readFileSync(
      path.join(ROOT, "app/(docs)/components/inputs/page.tsx"),
      "utf8"
    )
    expect(src).not.toContain("In CodeEditor indents; press")
    expect(src).toContain("Leaves CodeEditor")
    expect(src).toContain("⌘+] / Ctrl+]")
  })

  it("F1-5: selects#when Use RadioGroup link points to /components/inputs#radio-group", () => {
    const selectsSrc = readFileSync(
      path.join(ROOT, "app/(docs)/components/selects/page.tsx"),
      "utf8"
    )
    const inputsSrc = readFileSync(
      path.join(ROOT, "app/(docs)/components/inputs/page.tsx"),
      "utf8"
    )
    expect(selectsSrc).toContain('href: "/components/inputs#radio-group"')
    expect(inputsSrc).toContain('id="radio-group"')
  })

  it("F1-6 / F1b-1: docs layout uses real clock while tables matrix builds varied ages from useNow()", () => {
    const layoutSrc = readFileSync(
      path.join(ROOT, "app/(docs)/layout.tsx"),
      "utf8"
    )
    expect(layoutSrc).not.toContain("AshyProvider")
    expect(layoutSrc).not.toContain("DEMO_NOW")

    const { unmount } = render(<TablesMatrixScreen />)
    const timeEls = Array.from(
      document.querySelectorAll(
        '#matrix-full-list-table td[data-col-id="updatedAt"] time'
      )
    )
    expect(timeEls.map((el) => el.textContent)).toEqual([
      "18m ago",
      "3h ago",
      "1h ago",
      "7h ago",
      "2m ago",
    ])
    for (const el of timeEls) {
      expect(el.getAttribute("dateTime") ?? "").not.toMatch(/^2026-12-05T/)
    }
    unmount()

    render(<DateField aria-label="Real today" />)
    const now = new Date()
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
    expect(
      screen.getByRole("button", { name: new RegExp(formatDayLabel(todayIso)) })
    ).toBeInTheDocument()
  })

  it("F1-7: PageFreshness does not call router.refresh() on mount under StrictMode", () => {
    vi.useFakeTimers()
    render(
      <StrictMode>
        <PageFreshness every={30_000} />
      </StrictMode>
    )
    expect(refresh).not.toHaveBeenCalled()
    expect(screen.getByText(/updated 0s ago/)).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(30_000)
    })
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})
