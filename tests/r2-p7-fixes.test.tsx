import { readFileSync } from "node:fs"
import { join } from "node:path"

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

let mockSearchParams = new URLSearchParams()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/demo/reports/streams/str-001",
  useSearchParams: () => mockSearchParams,
}))

const capturedSeriesProps: Array<Record<string, unknown>> = []
vi.mock("@/components/widgets/series-chart", () => ({
  SeriesChart: (props: Record<string, unknown>) => {
    capturedSeriesProps.push(props)
    return <div data-testid="mock-series-chart" />
  },
}))

import { getNiceTickValues } from "recharts"

import { DayStrip } from "@/app/demo/(ashy)/_components/report-group-screen"
import { ReportStreamScreen } from "@/app/demo/(ashy)/_components/report-stream-screen"
import { getStreamReport, resetFleetStore } from "@/app/demo/_lib/fleet-store"
import { levelColor } from "@/app/demo/_lib/levels"
import { LiveWidgetsExample } from "@/components/examples/live-widgets"
import { TONE_DOT } from "@/components/kit/status-badge"
import { valueAxisWidth } from "@/components/kit/time-series"
import { TooltipProvider } from "@/components/ui/tooltip"
import { CHART_TONE, CHART_TONE_BG } from "@/components/widgets/chart-card"
import { compact, NBSP } from "@/lib/format"
import { textWidth } from "@/lib/text-width"

const ROOT = join(__dirname, "..")

function mockReducedMotion(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? matches : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

describe("r2 P7 fixes (charts and widgets)", () => {
  beforeEach(() => {
    resetFleetStore()
    mockSearchParams = new URLSearchParams()
    capturedSeriesProps.length = 0
  })

  afterEach(() => {
    cleanup()
    mockReducedMotion(false)
    vi.restoreAllMocks()
  })

  it("P7-1: CHART_TONE and levelColor map every status tone to its softer chart token in the TONE_DOT hues", () => {
    expect(CHART_TONE).toEqual({
      ok: "var(--chart-ok)",
      warn: "var(--chart-warn)",
      danger: "var(--chart-danger)",
      info: "var(--chart-info)",
    })
    expect(levelColor("ok")).toBe("var(--chart-ok)")
    expect(levelColor("info")).toBe("var(--chart-info)")
    expect(levelColor("warn")).toBe("var(--chart-warn)")
    expect(levelColor("critical")).toBe("var(--chart-danger)")
    expect(levelColor("danger")).toBe("var(--chart-danger)")
    expect(TONE_DOT).toMatchObject({
      ok: "bg-ok",
      warn: "bg-warn",
      danger: "bg-danger",
      info: "bg-info",
    })
  })

  it("P7-2: DayStrip uses the chart tones (CHART_TONE_BG), not the status dots, with no per-screen status maps", () => {
    const { container } = render(
      <TooltipProvider>
        <DayStrip
          days={[
            { date: "2026-12-03", status: "ok", total: 10, warn: 0, critical: 0 },
            { date: "2026-12-04", status: "warn", total: 10, warn: 2, critical: 0 },
            { date: "2026-12-05", status: "danger", total: 10, warn: 1, critical: 1 },
          ]}
        />
      </TooltipProvider>
    )

    const okBtn = container.querySelector('button[data-day="2026-12-03"]')!
    const warnBtn = container.querySelector('button[data-day="2026-12-04"]')!
    const dangerBtn = container.querySelector('button[data-day="2026-12-05"]')!

    expect(okBtn.className).toContain(CHART_TONE_BG.ok)
    expect(okBtn.className).not.toContain("bg-muted-foreground")
    expect(warnBtn.className).toContain(CHART_TONE_BG.warn)
    expect(dangerBtn.className).toContain(CHART_TONE_BG.danger)
    expect(okBtn.className).not.toContain(TONE_DOT.ok)
    // Not by colour alone: the badge's icon in the cell and in the key; none when all is well.
    expect(okBtn.querySelector("svg")).toBeNull()
    expect(warnBtn.querySelector("svg.lucide-triangle-alert")).not.toBeNull()
    expect(dangerBtn.querySelector("svg.lucide-octagon-x")).not.toBeNull()
    expect(container.querySelectorAll("svg.lucide-octagon-x")).toHaveLength(2)
    expect(dangerBtn).toHaveAccessibleName(/Critical, 10 executions, 1 critical/)

    // Guard single source of truth across demo screens and LiveDot.
    const reportGroupSrc = readFileSync(
      join(ROOT, "app/demo/(ashy)/_components/report-group-screen.tsx"),
      "utf8"
    )
    expect(reportGroupSrc).toContain("CHART_TONE_BG.ok")
    expect(reportGroupSrc).not.toContain("bg-muted-foreground/70")

    const itemDetailSrc = readFileSync(
      join(ROOT, "app/demo/(ashy)/_components/item-detail-screen.tsx"),
      "utf8"
    )
    // An event's level is read from the shared table, never from a map of the screen's own.
    expect(itemDetailSrc).toContain("LEVELS[event.kind]")
    expect(itemDetailSrc).not.toMatch(/const LEVELS\b/)
    expect(itemDetailSrc).not.toMatch(/bg-(ok|warn|danger|info)\b|EVENT_DOT/)
  })

  it("P7-3: LiveWidgetsExample shows Paused LiveDot when prefers-reduced-motion halts updates", () => {
    mockReducedMotion(true)
    const { container, unmount } = render(<LiveWidgetsExample />)
    const reducedDot = container.querySelector('[data-slot="live-dot"]')!
    expect(reducedDot).toHaveTextContent("Paused")
    expect(reducedDot.querySelector(".animate-ping")).toBeNull()
    unmount()

    mockReducedMotion(false)
    const active = render(<LiveWidgetsExample />)
    const liveDot = active.container.querySelector('[data-slot="live-dot"]')!
    expect(liveDot).toHaveTextContent("Live")
    expect(liveDot.querySelector(".animate-ping")).not.toBeNull()
  })

  it("P7-4: ReportStreamScreen passes visible ms axis unit for Latency matching Error rate % suffix", () => {
    const stream = getStreamReport("str-001")!

    mockSearchParams = new URLSearchParams("metric=latencyMs")
    render(
      <TooltipProvider>
        <ReportStreamScreen initial={stream} />
      </TooltipProvider>
    )
    expect(screen.getByTestId("mock-series-chart")).toBeInTheDocument()
    expect(capturedSeriesProps.at(-1)?.unit).toEqual({ suffix: `${NBSP}ms` })

    cleanup()
    capturedSeriesProps.length = 0
    mockSearchParams = new URLSearchParams("metric=errorRate")
    render(
      <TooltipProvider>
        <ReportStreamScreen initial={stream} />
      </TooltipProvider>
    )
    expect(capturedSeriesProps.at(-1)?.unit).toEqual({ suffix: "%" })
  })

  it("P7-5: valueAxisWidth reserves room for the widest formatted tick plus Recharts tick inset across units and streams", () => {
    // Recharts left YAxis puts right-aligned tick text at x = width - 8
    // (tickSize 6 + tickMargin 2) even with tickLine={false}.
    const RECHARTS_TICK_OFFSET = 8
    const assertFitsAllTicks = (
      rows: readonly Record<string, unknown>[],
      keys: readonly string[],
      print: (value: number) => string,
      opts?: { stacked?: boolean; min?: number }
    ) => {
      const width = valueAxisWidth(rows, keys, print, opts)
      let low = 0
      let high = 0
      for (const row of rows) {
        if (opts?.stacked) {
          let pos = 0
          let neg = 0
          for (const key of keys) {
            const v = Number(row[key])
            if (!Number.isFinite(v)) continue
            if (v >= 0) pos += v
            else neg += v
          }
          if (pos > high) high = pos
          if (neg < low) low = neg
        } else {
          for (const key of keys) {
            const v = Number(row[key])
            if (!Number.isFinite(v)) continue
            if (v > high) high = v
            if (v < low) low = v
          }
        }
      }
      const ticks = getNiceTickValues([low, high], 5, true, "adaptive")
      for (const tick of ticks) {
        const label = print(tick).replaceAll(NBSP, " ")
        expect(width - RECHARTS_TICK_OFFSET).toBeGreaterThanOrEqual(
          Math.ceil(textWidth(label, { size: 12 }))
        )
      }
      return width
    }

    // Regression case: str-001 Latency ("280 ms") previously got width=48 (x=40),
    // clipping the leading '2' of "280 ms" (42.55px wide).
    const str001 = getStreamReport("str-001")!
    const latencyWidth = assertFitsAllTicks(
      str001.trend as unknown as Record<string, unknown>[],
      ["latencyMs"],
      (v) => `${compact(v)}${NBSP}ms`,
      { min: 44 }
    )
    expect(latencyWidth).toBeGreaterThanOrEqual(54)

    // Every fleet stream across all three trend metrics (records, errorRate %, latencyMs ms).
    for (let i = 1; i <= 24; i++) {
      const stream = getStreamReport(`str-${String(i).padStart(3, "0")}`)
      if (!stream) continue
      const rows = stream.trend as unknown as Record<string, unknown>[]
      assertFitsAllTicks(rows, ["records"], (v) => compact(v), { min: 44 })
      assertFitsAllTicks(
        rows,
        ["errorRate", "threshold"],
        (v) => `${compact(v)}%`,
        { min: 44 }
      )
      assertFitsAllTicks(
        rows,
        ["latencyMs"],
        (v) => `${compact(v)}${NBSP}ms`,
        { min: 44 }
      )
    }

    // Currency prefix ($0..$1,000), small decimal percentages (0..0.75%),
    // 1M compact cliff (750,000 wider than 1M), negative values, wide units, and stacked sums.
    assertFitsAllTicks(
      [{ expense: 830, income: 620 }],
      ["expense", "income"],
      (v) => `$${compact(v)}`,
      { min: 44 }
    )
    assertFitsAllTicks([{ rate: 0.8 }], ["rate"], (v) => `${compact(v)}%`, {
      min: 44,
    })
    assertFitsAllTicks(
      [{ count: 900_000 }],
      ["count"],
      (v) => compact(v),
      { min: 44 }
    )
    assertFitsAllTicks(
      [{ delta: -280 }, { delta: 120 }],
      ["delta"],
      (v) => `${compact(v)}${NBSP}ms`,
      { min: 44 }
    )
    assertFitsAllTicks(
      [{ bw: 100 }],
      ["bw"],
      (v) => `${compact(v)}${NBSP}Mbit/s`,
      { min: 44 }
    )
    assertFitsAllTicks(
      [{ a: 212, b: 18, c: 9 }],
      ["a", "b", "c"],
      (v) => compact(v),
      { stacked: true, min: 44 }
    )
  })
})
