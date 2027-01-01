import { globSync, readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { buttonVariants } from "@/components/ui/button"
import {
  SEGMENTED_ITEM,
  SEGMENTED_PILL,
  SEGMENTED_SELECTED,
  SEGMENTED_TRACK,
} from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

const tokens = (cls: string) => cls.split(/\s+/)

/** VISION.md, the owner's review of 2026-12-23: controls are one family. */
describe("control family", () => {
  it("a filled button is painted 1px smaller than its box, an outlined one has its fill under the edge", () => {
    const filled = tokens(cn(buttonVariants({ variant: "default" })))
    for (const token of ["border", "border-transparent", "bg-clip-padding"])
      expect(filled).toContain(token)
    // Beside a clipped fill the ground shows as a dark line in the corners.
    const clipped = globSync("components/**/*.tsx").filter((file) =>
      (readFileSync(file, "utf8").match(/"[^"\n]*"/g) ?? []).some(
        (cls) =>
          /\bbg-clip-padding\b/.test(cls) && !/bg-primary|bg-sidebar/.test(cls)
      )
    )
    expect(clipped).toEqual([])
  })

  it("the chosen part of a switch is a fill without a line, 2px inside its rail", () => {
    const outlined = tokens(buttonVariants({ variant: "outline" }))
    const [track, item, pill] = [
      SEGMENTED_TRACK,
      SEGMENTED_ITEM,
      SEGMENTED_PILL,
    ].map(tokens)
    for (const token of ["h-8", "rounded-lg"])
      for (const part of [outlined, track]) expect(part).toContain(token)
    // 32px less 2px on each side, and a 10px corner less the same 2px.
    expect(track).toContain("p-0.5")
    expect(item).toContain("h-7")
    // Text of its own colour, brighter in Dark, or it would be too faint there.
    expect(tokens(SEGMENTED_SELECTED)).toContain("text-segment-fg")
    for (const part of [item, pill]) {
      expect(part).toContain("rounded-md")
      expect(part).toContain("border-transparent")
      expect(part).not.toContain("border-input")
    }
    expect(track.filter((c) => /^(border|inset-ring|shadow)/.test(c))).toEqual(
      []
    )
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
      // A line and the quiet fill, as a card's foot.
      expect(footer, file).toMatch(
        /border-t (border-border )?bg-subtle p-\(--overlay-px\) /
      )
    }
  })
})
