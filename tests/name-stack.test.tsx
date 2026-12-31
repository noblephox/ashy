import { readFileSync } from "node:fs"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { contentWidth } from "@/components/kit/cell-width"
import { NameStack } from "@/components/kit/name-stack"

describe("NameStack", () => {
  it("puts the note under the name, each cut on its own", () => {
    render(<NameStack note="Primary admin">alice</NameStack>)
    expect(screen.getByText("alice")).toHaveClass("truncate", "font-medium")
    expect(screen.getByText("Primary admin")).toHaveClass("truncate", "text-xs")
  })

  it("is one line without a note", () => {
    const { container } = render(<NameStack note="">alice</NameStack>)
    expect(container.firstElementChild?.children).toHaveLength(1)
  })

  it("is as wide as its wider line", () => {
    const short = contentWidth(<NameStack>al</NameStack>)!
    const long = contentWidth(
      <NameStack note="A much longer note than the name">al</NameStack>
    )!
    expect(long).toBeGreaterThan(short)
  })

  // Cut text in a table gives back 4px above and below what trimming saved it.
  // Lines that stand over each other are not trimmed: they ran into each other.
  it("keeps the table's single-line margins off stacked lines", () => {
    const css = readFileSync("app/kit.css", "utf8")
    expect(css).toContain(
      '.truncate:not([data-slot="entity-chip"] *, [data-slot="name-stack"] *, .grid > *)'
    )
  })
})
