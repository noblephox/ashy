import { describe, expect, it } from "vitest"

import { facet, picksOf } from "@/lib/facets"

const ROWS = [
  { id: 1, status: "failed", kind: "sync", tags: ["canary", "audited"] },
  { id: 2, status: "failed", kind: "billing", tags: ["canary"] },
  { id: 3, status: "paused", kind: "sync", tags: ["audited", "nightly"] },
  { id: 4, status: "active", kind: "billing", tags: [] },
]
const run = (
  status: string[] = [],
  kind: string[] = [],
  tags: string[] = [],
  match: "any" | "all" = "any"
) => {
  const out = facet(ROWS, {
    status: { picked: status, of: (r) => r.status },
    kind: { picked: kind, of: (r) => r.kind },
    tags: { picked: tags, of: (r) => r.tags, match },
  })
  return { ids: out.rows.map((r) => r.id), counts: out.counts }
}

describe("facet", () => {
  it("joins picks of one filter with OR, and filters with AND", () => {
    expect(run(["failed", "paused"]).ids).toEqual([1, 2, 3])
    expect(run(["failed", "paused"], ["sync"]).ids).toEqual([1, 3])
  })

  it("counts what picking an option would give: never its own filter", () => {
    const { counts } = run(["failed"], ["sync"])
    expect(counts.status).toEqual({ failed: 1, paused: 1 })
    expect(counts.kind).toEqual({ sync: 1, billing: 1 })
  })

  it("any: rows with at least one pick; the other options keep their counts", () => {
    const { ids, counts } = run([], [], ["canary"])
    expect(ids).toEqual([1, 2])
    expect(counts.tags).toEqual({ canary: 2, audited: 2, nightly: 1 })
  })

  it("all: rows with every pick; counts are within what is picked", () => {
    const { ids, counts } = run([], [], ["canary", "audited"], "all")
    expect(ids).toEqual([1])
    expect(counts.tags).toEqual({ canary: 1, audited: 1 })
    // The other filters count within it too.
    expect(counts.status).toEqual({ failed: 1 })
  })

  it("every count is the number of rows picking that option alone gives", () => {
    const base = run(["failed", "paused"], ["sync"], ["audited"], "all")
    for (const kind of ["sync", "billing"])
      expect(base.counts.kind[kind] ?? 0).toBe(
        run(["failed", "paused"], [kind], ["audited"], "all").ids.length
      )
    for (const tag of ["canary", "nightly"])
      expect(base.counts.tags[tag] ?? 0).toBe(
        run(["failed", "paused"], ["sync"], ["audited", tag], "all").ids.length
      )
  })

  it("reads picks from a comma list", () => {
    expect(picksOf("a,b")).toEqual(["a", "b"])
    expect(picksOf("")).toEqual([])
    expect(picksOf(undefined)).toEqual([])
  })
})
