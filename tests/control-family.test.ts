import { describe, expect, it } from "vitest"

import { buttonVariants } from "@/components/ui/button"
import { SEGMENTED_TRACK } from "@/components/ui/tabs"

const tokens = (cls: string) => cls.split(/\s+/)

/** VISION.md, the owner's review of 2026-12-23: controls are one family. */
describe("control family", () => {
  it("a filled button wears the outline of an outlined one (review 5)", () => {
    const filled = tokens(buttonVariants({ variant: "default" }))
    expect(filled).toContain("border-input")
    expect(filled).toContain("focus-visible:border-input")
    expect(filled).not.toContain("bg-clip-border")
    expect(tokens(buttonVariants({ variant: "outline" }))).toContain(
      "border-input"
    )
  })

  it("tabs and segmented switches have a button's height, edge, radius and type (review 9)", () => {
    const outlined = tokens(buttonVariants({ variant: "outline" }))
    const track = tokens(SEGMENTED_TRACK)
    for (const token of ["h-8", "rounded-lg", "shadow-control"]) {
      expect(outlined).toContain(token)
      expect(track).toContain(token)
    }
    // The same line; an inner ring, since a border would cut the 40px touch area.
    expect(outlined).toContain("border-input")
    expect(track).toContain("inset-ring-input")
  })
})
