import { describe, expect, it } from "vitest"

import { buttonVariants } from "@/components/ui/button"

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
})
