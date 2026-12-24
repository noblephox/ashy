import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { buttonVariants } from "@/components/ui/button"
import { SEGMENTED_TRACK } from "@/components/ui/tabs"

const tokens = (cls: string) => cls.split(/\s+/)

/** VISION.md, the owner's review of 2026-12-23: controls are one family. */
describe("control family", () => {
  it("a filled button wears the outline of an outlined one (review 5)", () => {
    const filled = tokens(buttonVariants({ variant: "default" }))
    expect(filled).toContain("border-primary-line")
    expect(filled).toContain(
      "not-disabled:not-aria-disabled:hover:border-primary-line-hover"
    )
    expect(filled).toContain("focus-visible:border-primary-line")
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

  it("small controls are as round as big ones (review 1)", () => {
    const radius = (cls: string) =>
      tokens(cls)
        .filter((c) => /^rounded-/.test(c))
        .at(-1)
    for (const size of [
      "default",
      "sm",
      "lg",
      "icon",
      "icon-sm",
      "icon-lg",
    ] as const)
      expect(radius(buttonVariants({ size })), size).toBe("rounded-lg")
    for (const size of ["xs", "icon-xs"] as const)
      expect(radius(buttonVariants({ size })), size).toBe("rounded-md")
    // Every row of a popup, and the popup round them.
    for (const file of [
      "ui/select",
      "ui/combobox",
      "ui/command",
      "ui/dropdown-menu",
      "ui/context-menu",
      "ui/popover",
      "kit/option-list",
    ]) {
      const strings =
        readFileSync(`components/${file}.tsx`, "utf8").match(/"[^"\n]*"/g) ?? []
      for (const row of strings.filter((c) => /min-h-8 .*rounded-/.test(c)))
        expect(row, file).toContain("rounded-lg")
      for (const popup of strings.filter((c) =>
        c.includes("border-popup-line")
      ))
        expect(popup, file).toContain("rounded-xl")
    }
  })

  it("a control has soft corners, and a popup's corner is its row's plus the 4px between", () => {
    const px =
      16 *
      Number(
        /--radius: ([\d.]+)rem;/.exec(
          readFileSync("app/themes.css", "utf8")
        )?.[1]
      )
    expect(px).toBeLessThanOrEqual(32 / 4)
    const popup = Number(
      /--radius-xl: max\(0px, calc\(var\(--radius\) \* ([\d.]+)\)\)/.exec(
        readFileSync("app/globals.css", "utf8")
      )?.[1]
    )
    expect(px * popup).toBe(px + 4)
  })

  it("bars and footers have one padding on all sides (review 6)", () => {
    const source = (file: string) =>
      readFileSync(`components/${file}.tsx`, "utf8")
    expect(source("kit/bulk-bar")).toMatch(
      /bg-floating-bar bg-clip-border p-2 /
    )
    for (const file of [
      "ui/dialog",
      "ui/alert-dialog",
      "ui/sheet",
      "ui/drawer",
    ]) {
      const footer = source(file).split(/data-slot="[a-z-]+-footer"/)[1]
      expect(footer, file).toMatch(/bg-overlay-band p-\(--overlay-px\) /)
    }
  })
})
