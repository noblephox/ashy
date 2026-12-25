import { globSync, readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { buttonVariants } from "@/components/ui/button"
import {
  SEGMENTED_ITEM,
  SEGMENTED_PILL,
  SEGMENTED_TRACK,
} from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

const tokens = (cls: string) => cls.split(/\s+/)

/** VISION.md, the owner's review of 2026-12-23: controls are one family. */
describe("control family", () => {
  it("a filled button has a hollow line, an outlined one its fill under the edge (fifth look 1 and 2)", () => {
    const filled = tokens(cn(buttonVariants({ variant: "default" })))
    for (const token of ["fill-ring", "border-(length:--fill-edge)", "bg-clip-padding"])
      expect(filled).toContain(token)
    expect(filled).not.toContain("border")
    // Beside a clipped fill the ground shows as a dark line in the corners.
    const clipped = globSync("components/**/*.tsx").filter((file) =>
      (readFileSync(file, "utf8").match(/"[^"\n]*"/g) ?? []).some(
        (cls) =>
          /\bbg-clip-padding\b/.test(cls) && !/fill-ring|bg-sidebar/.test(cls)
      )
    )
    expect(clipped).toEqual([])
  })

  it("the chosen part of a switch is a filter pill as high as its rail (review 9, fourth look 5)", () => {
    const outlined = tokens(buttonVariants({ variant: "outline" }))
    const [track, item, pill] = [
      SEGMENTED_TRACK,
      SEGMENTED_ITEM,
      SEGMENTED_PILL,
    ].map(tokens)
    for (const token of ["h-8", "rounded-lg"])
      for (const part of [outlined, track, item]) expect(part).toContain(token)
    for (const token of ["rounded-lg", "border", "border-input"])
      expect(pill).toContain(token)
    // The rail has neither an outline nor room round what stands on it.
    expect(
      track.filter((c) => /^(p-|border|inset-ring|shadow)/.test(c))
    ).toEqual([])
  })

  it("a frameless button is lit over its whole size (fourth look 4)", () => {
    for (const variant of ["ghost", "ghost-danger"] as const) {
      const cls = tokens(cn(buttonVariants({ variant, size: "icon-xs" })))
      expect(cls).toContain("bg-clip-border")
      expect(cls).not.toContain("bg-clip-padding")
    }
  })

  it("nothing fades at a scroller's edge (fourth look 2)", () => {
    const files = globSync("{app,components}/**/*.{tsx,css}")
    expect(files.length).toBeGreaterThan(100)
    expect(
      files.filter((file) =>
        /scroll-(area-)?fade-|mask-image|mask-(t|b|x|y|l|r)-/.test(
          readFileSync(file, "utf8")
        )
      )
    ).toEqual([])
  })

  it("a corner follows the height (third look 2 and 3)", () => {
    const radius = (cls: string) =>
      tokens(cls)
        .filter((c) => /^rounded-/.test(c))
        .at(-1)
    for (const size of ["default", "lg", "icon", "icon-lg"] as const)
      expect(radius(buttonVariants({ size })), size).toBe("rounded-lg")
    for (const size of ["xs", "sm", "icon-xs", "icon-sm"] as const)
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
      for (const row of strings.filter(
        // A box of tags is a field, not a row.
        (c) => /min-h-8 .*rounded-/.test(c) && !c.includes("border-input")
      ))
        expect(row, file).toContain("rounded-md")
      for (const popup of strings.filter((c) =>
        c.includes("border-popup-line")
      ))
        expect(popup, file).toContain("rounded-xl")
    }
  })

  it("a button keeps its 10px, and a popup's corner is its row's plus the 4px between", () => {
    const px =
      16 *
      Number(
        /--radius: ([\d.]+)rem;/.exec(
          readFileSync("app/themes.css", "utf8")
        )?.[1]
      )
    expect(px).toBe(10)
    const css = readFileSync("app/globals.css", "utf8")
    const share = (name: string) =>
      Number(
        new RegExp(
          `--radius-${name}: max\\(0px, calc\\(var\\(--radius\\) \\* ([\\d.]+)\\)\\)`
        ).exec(css)?.[1]
      )
    expect(px * share("xl")).toBe(px * share("md") + 4)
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
