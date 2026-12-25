import { readFileSync } from "node:fs"
import path, { join } from "node:path"
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

const replace = vi.fn()
vi.mock("next/navigation", () => ({
  usePathname: () => "/demo/login",
  useRouter: () => ({ replace, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams("next=/demo/login/?foo=1"),
}))

import { CHECK_MODE_MAP } from "@/app/demo/_lib/fleet-entities"
import { healthFigure, healthLevel, healthTone } from "@/app/demo/_lib/levels"
import { DemoLoginScreen } from "@/app/demo/login/demo-login-screen"
import { ErrorExample, StaleErrorExample } from "@/components/examples/states"
import { ThemeProvider } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"

afterEach(cleanup)

/**
 * What the docs pages and the demo say or show about parts whose own tests
 * stand in tests/: they go with the showcase, the parts' tests stay.
 */
describe("docs and demo keep to the kit", () => {
  it("DemoLoginScreen falls back when next points back to the current login pathname", async () => {
    render(
      <ThemeProvider initialMode="dark" initialTheme="ash">
        <TooltipProvider>
          <DemoLoginScreen />
        </TooltipProvider>
      </ThemeProvider>
    )
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/demo"))
  })

  it("P1-7: /components/selects docs match live date format, default clearable, and single-month layout", () => {
    const src = readFileSync(
      path.join(process.cwd(), "app/(docs)/components/selects/page.tsx"),
      "utf8"
    )
    expect(src).toContain("18 Nov 2026")
    expect(src).toContain("10–18 Nov")
    expect(src).toContain("05 Dec 2026")
    expect(src).toContain('clearable={"{false}"}')
    expect(src).toContain("single-month")
    expect(src).not.toContain("Nov 18, 2026")
    expect(src).not.toContain("Dec 5, 2026")
    expect(src).not.toContain("two months side-by-side")
  })

  it("tokens.ts resolves card-surface swatches and relative oklch(from ...) edges", async () => {
    const { readTokens } = await import("@/components/docs/tokens")
    const tokens = await readTokens("ash")
    const tableHover = tokens.get("table-hover")
    const dangerEdge = tokens.get("danger-edge")
    expect(tableHover?.light).toMatch(/^#[0-9a-f]{6}$/i)
    expect(tableHover?.pageLight).toMatch(/^#[0-9a-f]{6}$/i)
    // Card-surface --table-hover must resolve off #ffffff card, distinct from page-surface --table-hover.
    expect(tableHover?.light).not.toBe(tableHover?.pageLight)
    // Relative oklch(from ...) status edges must evaluate to hex + opacity rather than raw CSS syntax.
    expect(dangerEdge?.light).toMatch(/^#[0-9a-f]{6} \(\d+%\)$/i)
    expect(dangerEdge?.dark).toMatch(/^#[0-9a-f]{6} \(\d+%\)$/i)
  })

  it("P5-5 & P5-6: feedback and navigation docs match rendered NotificationsBell, Tabs, autoCollapse, BreadcrumbLink, and ThemeToggle behavior", () => {
    const feedbackDoc = readFileSync(
      path.join(process.cwd(), "app/(docs)/components/feedback/page.tsx"),
      "utf8"
    )
    expect(feedbackDoc).not.toContain("numeric badge on the trigger")
    expect(feedbackDoc).not.toContain("an Open button to where the change is")
    expect(feedbackDoc).toContain("unread dot on the trigger")

    const navDoc = readFileSync(
      path.join(process.cwd(), "app/(docs)/components/navigation/page.tsx"),
      "utf8"
    )
    expect(navDoc).not.toContain("between md and lg")
    expect(navDoc).toContain("between md and xl")
    expect(navDoc).not.toContain("ghost-button links (a surface on")
    expect(navDoc).toContain("muted links that brighten on")
    expect(navDoc).not.toContain("compact light/dark")
    expect(navDoc).toContain("Move focus inside horizontal Tabs")
  })

  it("5B: PolicyDetailScreen Effective checks gives Source priority 3 so Warning and Critical stay visible on tablets", () => {
    const src = readFileSync(
      join(
        process.cwd(),
        "app/demo/(ashy)/_components/policy-detail-screen.tsx"
      ),
      "utf8"
    )
    expect(src).toMatch(
      /header:\s*"Source",\s*meta:\s*\{\s*priority:\s*3\b/
    )
    expect(src).toMatch(
      /header:\s*"Warning"[\s\S]*?priority:\s*2\b/
    )
    expect(src).toMatch(
      /header:\s*"Critical"[\s\S]*?priority:\s*2\b/
    )
  })

  it("Shiki docs.css maps syntax tokens onto --syntax-*, never status tokens", () => {
    const docsCss = readFileSync(
      join(process.cwd(), "app/(docs)/docs.css"),
      "utf8"
    )
    expect(docsCss).not.toMatch(
      /--shiki-[^;]*var\(--(ok|warn|info|danger)-fg\)/
    )
    expect(docsCss).toContain("--shiki-token-keyword: var(--syntax-keyword);")
    expect(docsCss).toContain("--shiki-token-string: var(--syntax-string);")
    expect(docsCss).toContain("--shiki-token-constant: var(--syntax-number);")
  })

  describe("the docs' error examples", () => {
    it("the box when nothing loaded, the strip over data still on screen", () => {
      render(<ErrorExample />)
      expect(screen.getByRole("alert")).toHaveAttribute(
        "data-slot",
        "error-state"
      )
      cleanup()
      render(<StaleErrorExample />)
      expect(screen.getByRole("alert")).toHaveAttribute(
        "data-slot",
        "error-strip"
      )
    })
  })

  describe("one rule for health figures and check modes", () => {
    it("health: below 85 critical, below 95 warning, else plain", () => {
      expect(healthLevel(84.9)).toBe("critical")
      expect(healthLevel(92.1)).toBe("warn")
      expect(healthLevel(95)).toBe("ok")
      expect(healthTone(90.4)).toBe("warn")
      expect(healthTone(99)).toBe("default")
      const { container } = render(
        <>
          {healthFigure(80)}
          {healthFigure(99)}
        </>
      )
      const [bad, good] = container.children
      expect(bad).toHaveClass("text-danger-label")
      expect(bad).toHaveTextContent("80.0%, critical")
      expect(good).not.toHaveClass("text-danger-label")
      expect(good.textContent).toBe("99.0%")
    })

    it("check modes are settings: grey for every mode", () => {
      for (const look of Object.values(CHECK_MODE_MAP))
        expect(look.tone).toBe("neutral")
    })
  })
})
