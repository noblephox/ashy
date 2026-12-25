import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { BulkBar } from "@/components/kit/bulk-bar"
import { bulkFailed, bulkResult } from "@/components/kit/bulk-result"
import { CappedList } from "@/components/kit/capped-list"
import { CardList } from "@/components/kit/card-list"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { inSentence, listNoun, plural, type Noun } from "@/lib/format"

const POLICY = { one: "policy", other: "policies" }
const SERIES = { one: "series", other: "series" }

/** The noun as a project gives it, and how one, none and many read. */
const NOUNS: [noun: Noun, one: string, none: string, many: string][] = [
  ["rule", "1 rule", "0 rules", "1,000 rules"],
  ["API key", "1 API key", "0 API keys", "1,000 API keys"],
  [POLICY, "1 policy", "0 policies", "1,000 policies"],
  [SERIES, "1 series", "0 series", "1,000 series"],
  [{ one: "match", other: "matches" }, "1 match", "0 matches", "1,000 matches"],
]

describe("a project's noun", () => {
  it.each(NOUNS)("%j is counted alike everywhere", (noun, one, none, many) => {
    const counts = [[1, one], [0, none], [1000, many]] as const
    for (const [n, text] of counts) expect(plural(n, noun)).toBe(text)
    const pause = { did: "Paused", todo: "pause" }
    for (const [n, text] of [counts[0], counts[2]]) {
      expect(bulkResult(pause, noun, { done: n, total: n }).title).toBe(`Paused ${text}`)
      expect(bulkFailed(pause, noun, n)).toBe(`Could not pause ${text}`)
      const { unmount } = render(
        <BulkBar count={n} noun={noun} onClear={() => {}}>
          {null}
        </BulkBar>
      )
      expect(screen.getByRole("status")).toHaveTextContent(`${text} selected`)
      unmount()
    }
    expect(bulkResult(pause, noun, { done: 1, total: 1000 }).title).toBe(`Paused 1 of ${many}`)
  })

  it("is the plural already in a list, or both forms", () => {
    expect([listNoun("tags", 1), listNoun(POLICY, 1), listNoun(POLICY)]).toEqual([
      "tags",
      "policy",
      "policies",
    ])
    render(
      <CappedList items={[1, 2, 3, 4]} cap={2} noun={POLICY} getKey={(n) => n} renderItem={(n) => n} />
    )
    expect(screen.getByRole("button")).toHaveTextContent("Show all 4 policies")
  })

  it("counts cards", () => {
    const { container } = render(
      <CardList
        label="Policies"
        rows={[{ id: "a" }, { id: "b" }]}
        getRowId={(row) => row.id}
        renderCard={(row) => row.id}
        noun={POLICY}
        empty={null}
      />
    )
    expect(container).toHaveTextContent("2 policies")
  })
})

describe("inSentence", () => {
  it.each([
    ["Owner", "owner"],
    ["Dry run", "dry run"],
    ["Rotate API key", "rotate API key"],
    ["Was 1,500 ms", "was 1,500 ms"],
    ["E-mail address", "e-mail address"],
    ["Über uns", "über uns"],
    ["Владелец", "владелец"],
    ["API key", "API key"],
    ["SLA", "SLA"],
    ["ID", "ID"],
    ["IDs", "IDs"],
    ["GitHub token", "GitHub token"],
    ["X-Forwarded-For", "X-Forwarded-For"],
    ["S3 bucket", "S3 bucket"],
    ["iPhone", "iPhone"],
    ["dry_run", "dry_run"],
    ["95th percentile", "95th percentile"],
    ["", ""],
  ])("%j reads %j", (label, text) => {
    expect(inSentence(label)).toBe(text)
  })

  it("keeps the capitals of a key's label in one line of facts", () => {
    const { container } = render(
      <KeyValueGrid
        inline
        values={{ key: "a1", mode: "full" }}
        labels={{ key: "API key", mode: "Mode" }}
      />
    )
    expect(container).toHaveTextContent("API key a1 · mode full")
  })
})
