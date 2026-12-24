import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

let mockPathname = "/demo/reports/streams/str-001"

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))

import { CHECK_MODE_MAP } from "@/app/demo/_lib/fleet-entities"
import { healthFigure, healthLevel, healthTone } from "@/app/demo/_lib/levels"
import { AshyProvider } from "@/components/kit/ashy-context"
import { AshyBreadcrumb, SetCrumb } from "@/components/kit/crumbs"
import { Facts } from "@/components/kit/facts"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { BigNumber } from "@/components/kit/stat"
import { DonutChart, donutRows } from "@/components/widgets/donut-chart"
import { KpiCard } from "@/components/widgets/kpi-card"
import { compact, isCompacted, share } from "@/lib/format"

describe("big numbers: compact from 1,000,000, exact on hover", () => {
  it("compact keeps full digits below 1M and abbreviates from 1M", () => {
    expect(compact(999_999)).toBe("999,999")
    expect(compact(12_000)).toBe("12,000")
    expect(compact(1_000_000)).toBe("1M")
    expect(compact(1_234_567)).toBe("1.2M")
    expect(compact(143_000_000)).toBe("143M")
    expect(compact(4_500_000_000)).toBe("4.5B")
    expect(compact(-2_500_000)).toBe("−2.5M")
    expect(isCompacted(999_999)).toBe(false)
    expect(isCompacted(1_000_000)).toBe(true)
    expect(isCompacted(undefined)).toBe(false)
  })

  it("BigNumber shows the short form and names the exact one", () => {
    const { container } = render(
      <BigNumber value={4_500_000_000} suffix="/min" />
    )
    const host = container.querySelector('[data-slot="big-number"]')
    expect(host).toHaveAttribute("title", "4,500,000,000/min")
    expect(host?.querySelector("[aria-hidden]")).toHaveTextContent("4.5B/min")
    expect(host?.querySelector(".sr-only")).toHaveTextContent(
      "4,500,000,000/min"
    )
    const small = render(<BigNumber value={999_999} />).container
    expect(small.querySelector("[title]")).toBeNull()
    expect(small).toHaveTextContent("999,999")
  })

  it("KPIs and Facts format a plain number value the same way", () => {
    const { container } = render(
      <>
        <KpiCard label="Total" value={123_456_789} />
        <Facts items={[{ label: "Records", value: 143_000_000 }]} />
      </>
    )
    const titles = [
      ...container.querySelectorAll('[data-slot="big-number"]'),
    ].map((el) => el.getAttribute("title"))
    expect(titles).toEqual(["123,456,789", "143,000,000"])
  })
})

describe("donut: top 4 + Other, tiny shares read <1%", () => {
  const parts = Array.from({ length: 12 }, (_, i) => ({
    key: `c${i}`,
    label: `Cat ${i}`,
    value: i === 3 ? 1 : 1000 - i * 50,
  }))

  it("folds past five parts into Other (n), each colour once", () => {
    const rows = donutRows(parts)
    expect(rows.map((row) => row.key)).toEqual([
      "c0",
      "c1",
      "c2",
      "c4",
      "__other",
    ])
    expect(rows.at(-1)?.label).toBe("Other (8)")
    expect(new Set(rows.map((row) => row.fill)).size).toBe(rows.length)
    expect(donutRows(parts.slice(0, 5))).toHaveLength(5)
  })

  it("the key lists the folded rows and no share reads 0%", () => {
    const { container } = render(
      <DonutChart parts={parts} summary="Items by category." />
    )
    const key = container.querySelector('[data-slot="chart-key"]')
    expect(key?.querySelectorAll(":scope > div")).toHaveLength(5)
    expect(key).toHaveTextContent("Other (8)")
    expect(key?.textContent).not.toMatch(/(^|[^\d<])0%/)
    expect(share(0.001)).toBe("<1%")
    expect(share(0)).toBe("0%")
    expect(share(0.42)).toBe("42%")
  })

  it("exposes folded Other (n) parts via a focusable button and popover", () => {
    const rows = donutRows(parts)
    expect(rows.at(-1)?.foldedParts).toHaveLength(8)
    render(<DonutChart parts={parts} summary="Items by category." />)
    const trigger = screen.getByRole("button", { name: "Other (8)" })
    expect(trigger.closest("dt")).not.toHaveAttribute("title")
    fireEvent.click(trigger)
    const list = document.querySelector('[data-slot="donut-folded-list"]')
    expect(list).not.toBeNull()
    expect(list).toHaveTextContent("Cat 3")
    expect(list).toHaveTextContent("Cat 11")
  })
})

describe("definition values: plain text, mono only for identifiers", () => {
  it("KeyValueGrid sets words and numbers plain and `mono` keys in mono", () => {
    const { container } = render(
      <KeyValueGrid
        values={{ owner: "Ana Ruiz", retries: 3, requestId: "req_8f2a" }}
        mono={["requestId"]}
      />
    )
    const dds = [...container.querySelectorAll("dd")]
    const byText = (text: string) =>
      dds.find((dd) => dd.textContent === text)?.querySelector("span")
    expect(byText("Ana Ruiz")?.className).not.toContain("font-mono")
    expect(byText("3")?.className).not.toContain("font-mono")
    expect(byText("req_8f2a")?.className).toContain("font-mono")
    for (const dd of dds) expect(dd.className).not.toContain("font-mono")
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

describe("breadcrumb parents", () => {
  it("a nested page's parents sit between the section and the page", async () => {
    mockPathname = "/demo/reports/streams/str-001"
    render(
      <AshyProvider>
        <SetCrumb
          segment="str-001"
          label="EU-WEST · ledger_core"
          parents={[
            {
              href: "/demo/reports/groups/grp-eu-payments",
              label: "EU Tier-1 Payments",
            },
          ]}
        />
        <AshyBreadcrumb
          groups={[
            {
              label: "Fleet",
              items: [{ href: "/demo/reports", label: "Reports" }],
            },
          ]}
          home="/demo"
          hidden={["streams"]}
        />
      </AshyProvider>
    )
    const parent = await screen.findByRole("link", {
      name: "EU Tier-1 Payments",
    })
    expect(parent).toHaveAttribute(
      "href",
      "/demo/reports/groups/grp-eu-payments"
    )
    const items = [
      ...document.querySelectorAll('[data-slot="breadcrumb-item"]'),
    ]
      .map((el) => el.textContent?.trim())
      // "More": the tablet ellipsis, not a crumb.
      .filter((text) => text && text !== "More")
    expect(items).toEqual([
      "Fleet",
      "Reports",
      "EU Tier-1 Payments",
      "EU-WEST · ledger_core",
    ])
  })
})
