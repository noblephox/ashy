import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  accentFill,
  schemeOf,
  statusTokens,
} from "../scripts/palette/build.mjs"
import { contrast, hex } from "../scripts/palette/color.mjs"
import { ACCENTS, CONTRAST, LEVELS, TINT } from "../scripts/palette/spec.mjs"

/* docs/COLOR.md says how every colour is made. These keep it true: a token
   with no recipe, or a value the generator no longer produces, fails here. */

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8")
const GUIDE = read("docs/COLOR.md")

/** Sizes, fonts and generated steps: not colours with a recipe of their own. */
const NOT_A_COLOUR =
  /^--(color-|tw-|font-|radius|row-|shell-(bar|foot)-h|pill-|tag-|page-area|form-bar|bulk-bar|select-col|shadow-)/
/** Families the guide documents once. */
const FAMILY: [RegExp, string][] = [
  [/^--(ok|warn|info|danger)-fg$/, "--*-fg"],
  [/^--(ok|warn|info|danger)-bg$/, "--*-bg"],
  [/^--(ok|warn|info|danger)-edge$/, "--{status}-edge"],
  [/^--chart-(ok|warn|info|danger)$/, "--chart-ok/warn/info/danger"],
  [/^--chart-[1-6]$/, "--chart-1..6"],
  [/^--heat-\d$/, "--heat-1..4"],
  [/^--on-(card|page)-(ok|warn|info|danger)-label$/, "--*-label"],
  [/^--(ok|warn|info|danger)-label$/, "--*-label"],
  [/^--(ok|warn|info|danger)-icon$/, "--*-icon"],
  [/^--on-card-/, "--on-card-*"],
  [/^--on-page-/, "--on-page-*"],
  [/^--(ok|warn|info|danger)-ink$/, "--{status}-ink"],
  [/^--(ok|warn|info|danger)(-hover|-lit)?-a$/, "--{status}-a"],
  [/-foreground$/, "--*-foreground"],
  [/^--(scrollbar|handle)-(hover|active)$/, "--handle"],
]

describe("the colour guide", () => {
  it("has a recipe for every colour token", () => {
    const tokens = new Set(
      Array.from(
        (read("app/themes.css") + read("app/kit.css")).matchAll(
          /^\s+(--[\w-]+)\s*:/gm
        ),
        (m) => m[1]
      )
    )
    const missing = [...tokens].filter((token) => {
      if (NOT_A_COLOUR.test(token)) return false
      const family = FAMILY.find(([re]) => re.test(token))?.[1]
      return !GUIDE.includes(`\`${token}`) && !(family && GUIDE.includes(family))
    })
    expect(missing).toEqual([])
  })

  it("lists every accent with the colours it has today", () => {
    for (const accent of ACCENTS) {
      if (accent.neutral) continue
      const row = GUIDE.split("\n").find((line) =>
        line.startsWith(`| ${accent.label} |`)
      )
      for (const colour of [
        accentFill("light", accent.id).primary,
        accentFill("light", accent.id).hover,
        accentFill("dark", accent.id).hover,
      ])
        expect(row, accent.label).toContain(hex(colour))
    }
  })

  it("quotes today's status colours and highlight steps", () => {
    for (const mode of ["light", "dark"])
      for (const status of Object.values(statusTokens(mode)) as {
        solid: number[]
        text: number[]
      }[]) {
        expect(GUIDE).toContain(hex(status.solid))
        expect(GUIDE).toContain(hex(status.text))
      }
    // Per level: hovered row, hover and selected in Light and Dark.
    for (const [label, role] of [
      ["hovered row", "row"],
      ["hover", "hover"],
      ["selected", "selected"],
    ] as const) {
      const cells = LEVELS.map(({ id }: { id: string }) =>
        ["light", "dark"]
          .map((mode) => {
            const s = schemeOf(mode, id, "dusk")
            return contrast(s[role], s.card).toFixed(2)
          })
          .join(", ")
      )
      expect(GUIDE).toContain(
        `| ${label}: Light, Dark | ${cells.join(" | ")} |`
      )
    }
    expect(GUIDE).toContain(`| Tint (\`TINT\`) | ${TINT.join(" | ")} |`)
    expect(GUIDE).toContain(
      `| Text on a card | ${CONTRAST.text.join(" | ")} |`
    )
  })
})
