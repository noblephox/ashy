import { describe, expect, it } from "vitest"

import {
  columnOptionsOf,
  flattenTanStackLeafColumns,
  type Columns,
} from "@/components/kit/data-table"
import {
  SELECT_COLUMN_WIDTH,
  buildTableBudgetCss,
  columnFlexShares,
  columnHeadStyle,
  computeColumnRevealBreakpoints,
  parseLegacyResponsiveVisibility,
  parseWidthClassPx,
  resolveTableColumnBudget,
  type ColumnBudgetItem,
} from "@/components/kit/table-columns"

const MATRIX_COLUMNS: ColumnBudgetItem[] = [
  { id: "name", priority: 1, minWidth: 140, hideable: false },
  { id: "status", priority: 1, width: "w-24" }, // 96 at 16px, 120 at 20px
  { id: "util", priority: 2, width: "w-36" }, // 144
  { id: "endpoint", priority: 3, width: "w-44" }, // 176
  { id: "owner", priority: 4, width: "w-32" }, // 128
  { id: "tags", priority: 4, width: "w-40" }, // 160
  { id: "rps", priority: 2, width: "w-24" }, // 96
  { id: "updatedAt", priority: 3, width: "w-24" }, // 96
  {
    id: "actions",
    priority: 1,
    width: "w-11",
    hideable: false,
    cellKind: "menu",
  }, // 44
]

function visibleIds(
  columns: ColumnBudgetItem[],
  width: number | null,
  extraOrOpts: Parameters<typeof resolveTableColumnBudget>[2] = 0
) {
  const res = resolveTableColumnBudget(columns, width, extraOrOpts)
  return {
    ...res,
    visible: columns.filter((c) => !res.hiddenIds.has(c.id)).map((c) => c.id),
  }
}

describe("parseWidthClassPx", () => {
  it("parses Tailwind scale, arbitrary px, and arbitrary rem widths across root font sizes", () => {
    expect(parseWidthClassPx("w-24")).toBe(96)
    expect(parseWidthClassPx("w-24", 20)).toBe(120)
    expect(parseWidthClassPx("w-11")).toBe(44)
    expect(parseWidthClassPx("w-[140px]", 20)).toBe(140)
    expect(parseWidthClassPx("w-[10rem]", 16)).toBe(160)
    expect(parseWidthClassPx("w-[10rem]", 20)).toBe(200)
    expect(parseWidthClassPx("hidden md:w-40")).toBeNull()
    expect(parseWidthClassPx("w-24 w-32")).toBe(128)
  })
})

describe("flattenTanStackLeafColumns & columnOptionsOf", () => {
  type NestedRow = {
    name: string
    status: string
    nested: { detail: string; score: number }
  }

  it("matches TanStack leaf IDs for dotted accessors, header-derived accessorFns, explicit IDs, and column groups", () => {
    const cols: Columns<NestedRow> = [
      {
        accessorFn: (r) => r.name,
        header: "Service",
        meta: { hideable: false, priority: 1, minWidth: 140 },
      },
      {
        accessorKey: "nested.detail",
        header: "Details",
        meta: { priority: 2, width: "w-44" },
      },
      {
        id: "metrics",
        header: "Metrics",
        columns: [
          {
            accessorKey: "nested.score",
            header: "Score",
            meta: { priority: 2, width: "w-24" },
          },
        ],
      },
      {
        id: "explicitStatus",
        accessorFn: (r) => r.status,
        header: "Status",
        meta: { priority: 1, width: "w-28" },
      },
    ]

    expect(flattenTanStackLeafColumns(cols).map((l) => l.id)).toEqual([
      "Service",
      "nested_detail",
      "nested_score",
      "explicitStatus",
    ])
    expect(columnOptionsOf(cols)).toEqual([
      { id: "Service", label: "Service", hideable: false },
      { id: "nested_detail", label: "Details", hideable: true },
      { id: "nested_score", label: "Score", hideable: true },
      { id: "explicitStatus", label: "Status", hideable: true },
    ])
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
    expect(visibleIds(MATRIX_COLUMNS, 599).visible).toEqual([
      "name",
      "status",
      "actions",
    ])
    expect(visibleIds(MATRIX_COLUMNS, 600).visible).toEqual([
      "name",
      "status",
      "util",
      "rps",
      "actions",
    ])
    expect(visibleIds(MATRIX_COLUMNS, 839).visible).toEqual([
      "name",
      "status",
      "util",
      "rps",
      "actions",
    ])
    expect(visibleIds(MATRIX_COLUMNS, 840).visible).toEqual([
      "name",
      "status",
      "util",
      "endpoint",
      "rps",
      "updatedAt",
      "actions",
    ])
  })

  it("sheds rightmost priority-4 column when Select Mode's checkbox would crush primary below 140px (1080px repro)", () => {
    const normal1080 = visibleIds(MATRIX_COLUMNS, 1080, 0)
    expect(normal1080.visible).toEqual(MATRIX_COLUMNS.map((c) => c.id))
    expect(normal1080.overflowFallback).toBe(false)

    const select1080 = visibleIds(MATRIX_COLUMNS, 1080, SELECT_COLUMN_WIDTH)
    expect(select1080.visible).not.toContain("tags")
    expect(select1080.visible).toContain("owner")
    expect(select1080.overflowFallback).toBe(false)

    const select1120 = visibleIds(MATRIX_COLUMNS, 1120, { selectColumn: true })
    expect(select1120.visible).toEqual(MATRIX_COLUMNS.map((c) => c.id))
  })

  it("scales fixed Tailwind widths and Select checkbox with root font size (245px @ 20px repro)", () => {
    const cols: ColumnBudgetItem[] = [
      { id: "name", priority: 1, minWidth: 140, hideable: false },
      { id: "status", priority: 1, width: "w-24" }, // 96px @ 16px, 120px @ 20px
    ]
    // At 16px root: 140 + 96 = 236 <= 245 (fits, no fallback).
    const at16 = visibleIds(cols, 245, { rootFontPx: 16 })
    expect(at16.overflowFallback).toBe(false)

    // At 20px root: 140 + 120 = 260 > 245 (activates fallback at 260px).
    const at20 = visibleIds(cols, 245, { rootFontPx: 20 })
    expect(at20.overflowFallback).toBe(true)
    expect(at20.minTableWidth).toBe(260)

    // Select Mode checkbox scales from 40px (@16px) to 50px (@20px): 140 + 120 + 50 = 310.
    const at20Select = visibleIds(cols, 290, {
      rootFontPx: 20,
      selectColumn: true,
    })
    expect(at20Select.overflowFallback).toBe(true)
    expect(at20Select.minTableWidth).toBe(310)
  })

  it("matches legacy hidden md:table-cell visibility against viewportWidth without false overflow", () => {
    expect(parseLegacyResponsiveVisibility("hidden md:table-cell")).toEqual({
      viewportMinPx: 768,
      containerMinPx: null,
      alwaysHidden: false,
    })
    const legacyCols: ColumnBudgetItem[] = [
      { id: "name", priority: 1, minWidth: 140, hideable: false },
      {
        id: "details",
        width: "w-44",
        className: "hidden md:table-cell",
      },
      { id: "status", priority: 1, width: "w-24" },
    ]
    // Below md (390px viewport): details is CSS-hidden -> contributes 0px and 0 span.
    const belowMd = visibleIds(legacyCols, 300, { viewportWidth: 390 })
    expect(belowMd.visible).toEqual(["name", "status"])
    expect(belowMd.overflowFallback).toBe(false)

    // At 900px viewport with 300px container: details would exceed 300px, so it sheds cleanly.
    const aboveMdNarrow = visibleIds(legacyCols, 300, { viewportWidth: 900 })
    expect(aboveMdNarrow.visible).toEqual(["name", "status"])
    expect(aboveMdNarrow.overflowFallback).toBe(false)

    // At 900px viewport with 450px container: all 3 fit (140 + 176 + 96 = 412 <= 450).
    const aboveMdWide = visibleIds(legacyCols, 450, { viewportWidth: 900 })
    expect(aboveMdWide.visible).toEqual(["name", "details", "status"])
  })

  it("retains a usable data column when all columns are responsive (never renders 0 columns)", () => {
    const allP2: ColumnBudgetItem[] = [
      { id: "name", priority: 2, minWidth: 140 },
      { id: "status", priority: 2, width: "w-28" },
    ]
    const narrow = visibleIds(allP2, 245)
    expect(narrow.visible).toEqual(["name"])
    expect(narrow.overflowFallback).toBe(false)

    const wide = visibleIds(allP2, 620)
    expect(wide.visible).toEqual(["name", "status"])
  })

  it("applies matching head width for widthless cellKind='menu' and minWidth > fixedWidth", () => {
    expect(columnHeadStyle({ cellKind: "menu" }, 16)).toEqual({
      width: "2.75rem",
    })
    expect(columnHeadStyle({ width: "w-24", minWidth: 112 }, 16)).toEqual({
      width: 112,
    })
    // At 20px root, w-24 is 120px >= 112px so no inline override needed.
    expect(columnHeadStyle({ width: "w-24", minWidth: 112 }, 20)).toBeUndefined()
  })

  it("enforces equal-split budget for multiple flexible columns and horizontal fallback when infeasible", () => {
    const tightTwoFlex: ColumnBudgetItem[] = [
      { id: "name", priority: 1, minWidth: 160, hideable: false },
      { id: "notes", priority: 2, minWidth: 120 },
      { id: "status", priority: 1, width: "w-80" }, // 320
    ]
    expect(visibleIds(tightTwoFlex, 600).visible).toEqual(["name", "status"])

    const infeasible: ColumnBudgetItem[] = [
      { id: "name", priority: 1, minWidth: 140, hideable: false },
      { id: "status", priority: 1, width: "w-24" },
      { id: "region", priority: 1, width: "w-32" },
      { id: "cluster", priority: 1, width: "w-36" },
      {
        id: "actions",
        priority: 1,
        width: "w-11",
        hideable: false,
        cellKind: "menu",
      },
    ]
    const res = visibleIds(infeasible, 360)
    expect(res.visible).toEqual([
      "name",
      "status",
      "region",
      "cluster",
      "actions",
    ])
    expect(res.overflowFallback).toBe(true)
    expect(res.minTableWidth).toBe(552)
  })

  it("computes SSR reveal breakpoints matching resolveTableColumnBudget at every width", () => {
    const runsCols: ColumnBudgetItem[] = [
      { id: "level", priority: 1, width: "w-28" },
      { id: "spider", priority: 1, minWidth: 180, hideable: false },
      { id: "triggers", priority: 2, minWidth: 200 },
      { id: "squads", priority: 3, minWidth: 160 },
      { id: "items", priority: 2, width: "w-24" },
      { id: "runtime_s", priority: 3, width: "w-24" },
      { id: "source", priority: 4, width: "w-24" },
      { id: "fired_at", priority: 1, width: "w-32" },
    ]

    const breakpoints = computeColumnRevealBreakpoints(runsCols)
    expect(breakpoints.get("source")).toEqual({
      ownMinPx: 1080,
      revealPx: 1128,
      viewportMinPx: null,
    })

    // Verify 100% parity between SSR reveal breakpoints and live JS budget across
    // every width from 320px to 1600px.
    for (const cols of [MATRIX_COLUMNS, runsCols]) {
      const map = computeColumnRevealBreakpoints(cols)
      for (let w = 320; w <= 1600; w += 17) {
        const jsHidden = resolveTableColumnBudget(cols, w).hiddenIds
        const cssHidden = new Set<string>()
        for (const [id, { revealPx }] of map) {
          if (w < revealPx) cssHidden.add(id)
        }
        expect(cssHidden).toEqual(jsHidden)
      }
    }

    const css = buildTableBudgetCss("tbl-1", runsCols)
    expect(css).toContain(
      '[data-table-budget="tbl-1"] :is(th,td)[data-col-id="source"]{display:none}'
    )
    expect(css).toContain(
      '@container table (min-width:1128px){[data-table-budget="tbl-1"] :is(th,td)[data-col-id="source"]{display:table-cell}}'
    )
  })

  it("wraps legacy viewport reveal rules in @media (min-width:...) so SSR budget never overrides hidden lg:table-cell below lg", () => {
    const legacyCols: ColumnBudgetItem[] = [
      { id: "name", priority: 1, minWidth: 160, hideable: false },
      { id: "details", width: "w-44", className: "hidden lg:table-cell" },
      { id: "status", priority: 1, width: "w-24" },
    ]
    const breakpoints = computeColumnRevealBreakpoints(legacyCols)
    expect(breakpoints.get("details")).toEqual({
      ownMinPx: 0,
      revealPx: 432,
      viewportMinPx: 1024,
    })

    const css = buildTableBudgetCss("tbl-legacy", legacyCols)
    expect(css).toContain(
      '[data-table-budget="tbl-legacy"] :is(th,td)[data-col-id="details"]{display:none}@media (min-width:1024px){@container table (min-width:432px){[data-table-budget="tbl-legacy"] :is(th,td)[data-col-id="details"]{display:table-cell}}}'
    )
  })
})

describe("column grow (weighted flexible columns)", () => {
  const WEIGHTED: ColumnBudgetItem[] = [
    { id: "service", priority: 1, minWidth: 180, grow: 2, hideable: false },
    { id: "level", priority: 1, width: "w-28" }, // 112
    { id: "checks", priority: 2, minWidth: 160 },
    { id: "groups", priority: 2, minWidth: 160 },
    { id: "fired", priority: 1, width: "w-36" }, // 144
  ]

  it("gives each flexible column its share of what the fixed columns leave", () => {
    const shares = columnFlexShares(WEIGHTED)
    expect([...shares.keys()]).toEqual(["service", "checks", "groups"])
    expect(shares.get("service")).toEqual({
      grow: 2,
      width: "calc((100cqw - 256px) * 2 / 4)",
    })
    expect(shares.get("checks")?.width).toBe("calc((100cqw - 256px) * 1 / 4)")
  })

  it("counts the select column and leaves hidden columns out", () => {
    const shares = columnFlexShares(WEIGHTED, {
      selectColumn: true,
      hiddenIds: new Set(["groups", "level"]),
    })
    // 144 (fired) + 40 (select); service 2 + checks 1.
    expect(shares.get("service")?.width).toBe("calc((100cqw - 184px) * 2 / 3)")
    expect(shares.has("groups")).toBe(false)
  })

  it("is empty when no flexible column is weighted, so unweighted tables are untouched", () => {
    expect(columnFlexShares(MATRIX_COLUMNS).size).toBe(0)
    expect(
      columnFlexShares(WEIGHTED.map((c) => ({ ...c, grow: undefined }))).size
    ).toBe(0)
    // Equal weights are an equal split too.
    expect(
      columnFlexShares(
        WEIGHTED.map((c) => (c.width ? c : { ...c, grow: 3 }))
      ).size
    ).toBe(0)
    // Weighted column left alone once the others are hidden.
    expect(
      columnFlexShares(WEIGHTED, { hiddenIds: new Set(["checks", "groups"]) })
        .size
    ).toBe(0)
  })

  it("ignores grow that is not a positive number", () => {
    const shares = columnFlexShares([
      { id: "a", grow: 0 },
      { id: "b", grow: Number.NaN },
      { id: "c", grow: 2 },
    ])
    expect(shares.get("a")?.grow).toBe(1)
    expect(shares.get("b")?.grow).toBe(1)
    expect(shares.get("c")?.grow).toBe(2)
  })

  it("keeps every weighted column at or above its floor, or sheds a column", () => {
    // service floor 180 at 2 shares, checks/groups floor 160 at 1 share:
    // one share must be >= 160, so the flexible columns need 4 * 160 = 640.
    const fits = resolveTableColumnBudget(WEIGHTED, 256 + 640)
    expect(fits.hiddenIds.size).toBe(0)
    expect(fits.overflowFallback).toBe(false)

    const tight = resolveTableColumnBudget(WEIGHTED, 256 + 639)
    expect([...tight.hiddenIds]).toEqual(["groups"])
    // With groups gone: 3 shares, one share >= 160 -> 480 needed, 895 - 256 fits.
    expect(tight.overflowFallback).toBe(false)
  })

  it("matches the unweighted budget when every grow is 1", () => {
    const plain = WEIGHTED.map((c) => ({ ...c, grow: undefined }))
    const ones = WEIGHTED.map((c) => (c.width ? c : { ...c, grow: 1 }))
    for (const width of [500, 700, 736, 737, 900, 1200]) {
      expect([...resolveTableColumnBudget(ones, width).hiddenIds]).toEqual([
        ...resolveTableColumnBudget(plain, width).hiddenIds,
      ])
    }
  })

  it("puts the share on the head cell, never on a fixed or menu column", () => {
    const share = "calc((100cqw - 256px) * 2 / 4)"
    expect(columnHeadStyle({}, 16, share)).toEqual({ width: share })
    expect(columnHeadStyle({ width: "w-28" }, 16, share)).toBeUndefined()
    expect(columnHeadStyle({ cellKind: "menu" }, 16, share)).toEqual({
      width: "2.75rem",
    })
  })
})
