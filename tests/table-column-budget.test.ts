import { describe, expect, it } from "vitest"

import {
  SELECT_COLUMN_WIDTH,
  parseWidthClassPx,
  resolveTableColumnBudget,
  type ColumnBudgetItem,
} from "@/components/kit/table-columns"

const MATRIX_COLUMNS: ColumnBudgetItem[] = [
  { id: "name", priority: 1, minWidth: 140, hideable: false },
  { id: "status", priority: 1, width: "w-24" }, // 96
  { id: "util", priority: 2, width: "w-36" }, // 144
  { id: "endpoint", priority: 3, width: "w-44" }, // 176
  { id: "owner", priority: 4, width: "w-32" }, // 128
  { id: "tags", priority: 4, width: "w-40" }, // 160
  { id: "rps", priority: 2, width: "w-24" }, // 96
  { id: "updatedAt", priority: 3, width: "w-24" }, // 96
  { id: "actions", priority: 1, width: "w-11", hideable: false, cellKind: "menu" }, // 44
]

function visibleIds(
  columns: ColumnBudgetItem[],
  width: number | null,
  extra = 0
) {
  const res = resolveTableColumnBudget(columns, width, extra)
  return {
    ...res,
    visible: columns.filter((c) => !res.hiddenIds.has(c.id)).map((c) => c.id),
  }
}

describe("parseWidthClassPx", () => {
  it("parses Tailwind scale, arbitrary px, and arbitrary rem widths", () => {
    expect(parseWidthClassPx("w-24")).toBe(96)
    expect(parseWidthClassPx("w-11")).toBe(44)
    expect(parseWidthClassPx("w-[140px]")).toBe(140)
    expect(parseWidthClassPx("w-[10rem]")).toBe(160)
    expect(parseWidthClassPx("hidden md:w-40")).toBeNull()
    expect(parseWidthClassPx("w-24 w-32")).toBe(128)
  })
})

describe("resolveTableColumnBudget", () => {
  it("stays unmeasured when container width is null or 0 (SSR / hidden)", () => {
    const ssr = visibleIds(MATRIX_COLUMNS, null)
    expect(ssr.measured).toBe(false)
    expect(ssr.hiddenIds.size).toBe(0)
    expect(ssr.overflowFallback).toBe(false)

    const hidden = visibleIds(MATRIX_COLUMNS, 0)
    expect(hidden.measured).toBe(false)
  })

  it("applies exact priority thresholds at 599/600 and 839/840", () => {
    // 599px: only priority 1 columns (name 140 + status 96 + actions 44 = 280)
    const at599 = visibleIds(MATRIX_COLUMNS, 599)
    expect(at599.visible).toEqual(["name", "status", "actions"])
    expect(at599.overflowFallback).toBe(false)

    // 600px: priority 1 + 2 fit (280 + util 144 + rps 96 = 520 <= 600)
    const at600 = visibleIds(MATRIX_COLUMNS, 600)
    expect(at600.visible).toEqual(["name", "status", "util", "rps", "actions"])
    expect(at600.overflowFallback).toBe(false)

    // 839px: still priority 1 + 2 (< 840)
    const at839 = visibleIds(MATRIX_COLUMNS, 839)
    expect(at839.visible).toEqual(["name", "status", "util", "rps", "actions"])

    // 840px: priority 1 + 2 + 3 fit (520 + endpoint 176 + updatedAt 96 = 792 <= 840)
    const at840 = visibleIds(MATRIX_COLUMNS, 840)
    expect(at840.visible).toEqual([
      "name",
      "status",
      "util",
      "endpoint",
      "rps",
      "updatedAt",
      "actions",
    ])
  })

  it("sheds rightmost priority-4 column when Select Mode's 40px checkbox would crush primary below 140px (1080px repro)", () => {
    // Total fixed of all 9 cols = 96+144+176+128+160+96+96+44 = 940px.
    // At 1080px normal: 940 + 140 = 1080 -> all 9 fit with Service = 140px.
    const normal1080 = visibleIds(MATRIX_COLUMNS, 1080, 0)
    expect(normal1080.visible).toEqual(MATRIX_COLUMNS.map((c) => c.id))
    expect(normal1080.overflowFallback).toBe(false)

    // At 1080px with Select Mode (+40px): 940 + 40 + 140 = 1120 > 1080.
    // Rightmost priority-4 column ("tags", 160px) is shed -> remaining fixed 820px -> Service gets 260px >= 140px.
    const select1080 = visibleIds(MATRIX_COLUMNS, 1080, SELECT_COLUMN_WIDTH)
    expect(select1080.visible).not.toContain("tags")
    expect(select1080.visible).toContain("owner")
    expect(select1080.overflowFallback).toBe(false)

    // At 1120px with Select Mode: all 9 fit again (940 + 40 + 140 = 1120).
    const select1120 = visibleIds(MATRIX_COLUMNS, 1120, SELECT_COLUMN_WIDTH)
    expect(select1120.visible).toEqual(MATRIX_COLUMNS.map((c) => c.id))
  })

  it("enforces equal-split budget when multiple flexible columns share remaining width", () => {
    const twoFlex: ColumnBudgetItem[] = [
      { id: "name", priority: 1, minWidth: 160, hideable: false },
      { id: "notes", priority: 2, minWidth: 120 },
      { id: "status", priority: 1, width: "w-24" }, // 96
    ]
    // Under table-fixed, 2 flex cols split (container - 96) equally.
    // Need remaining >= 2 * 160 = 320 -> total >= 416.
    // At 600px: fits both flex cols (each gets 252px >= 160px).
    expect(visibleIds(twoFlex, 600).visible).toEqual(["name", "notes", "status"])
    // Even if notes were priority 1? Wait: if status is w-72 (288px) at 600px:
    const tightTwoFlex: ColumnBudgetItem[] = [
      { id: "name", priority: 1, minWidth: 160, hideable: false },
      { id: "notes", priority: 2, minWidth: 120 },
      { id: "status", priority: 1, width: "w-80" }, // 320
    ]
    // At 600px: remaining = 280 -> 2 flex cols would each get 140 < 160 -> shed "notes".
    expect(visibleIds(tightTwoFlex, 600).visible).toEqual(["name", "status"])
  })

  it("applies horizontal-scroll overflowFallback when priority-1 columns alone exceed containerWidth", () => {
    const infeasible: ColumnBudgetItem[] = [
      { id: "name", priority: 1, minWidth: 140, hideable: false },
      { id: "status", priority: 1, width: "w-24" }, // 96
      { id: "region", priority: 1, width: "w-32" }, // 128
      { id: "cluster", priority: 1, width: "w-36" }, // 144
      { id: "actions", priority: 1, width: "w-11", hideable: false, cellKind: "menu" }, // 44
    ]
    // Total priority-1 minimum = 140 + 96 + 128 + 144 + 44 = 552px.
    const res = visibleIds(infeasible, 360)
    expect(res.visible).toEqual(["name", "status", "region", "cluster", "actions"])
    expect(res.overflowFallback).toBe(true)
    expect(res.minTableWidth).toBe(552)
  })
})
