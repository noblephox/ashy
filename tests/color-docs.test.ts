import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  accentFill,
  accentTokens,
  schemeOf,
  standsAs,
  statusTokens,
} from "../scripts/palette/build.mjs"
import { contrast, hex } from "../scripts/palette/color.mjs"
import {
  ACCENTS,
  ACCENT_HOVER_STEP,
  CONTRAST,
  DANGER_BUTTON_EDGE,
  LADDER,
  LEVELS,
  STATUS_HUES,
  STATUS_LABEL,
  STATUS_LINE_STEP,
  STATUS_STEP,
  STATUS_TEXT,
  STATUS_WASH,
  TINT,
} from "../scripts/palette/spec.mjs"

/* docs/COLOR.md says how every colour is made. These keep it true: a token
   with no recipe, or a value the generator no longer produces, fails here. */

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8")
const GUIDE = read("docs/COLOR.md")

/** Sizes, fonts and layout vars: not colours with a recipe of their own. */
const NOT_A_COLOUR =
  /^--(edge-t$|color-|tw-|font-|radius|row-(h|line|pad-)|shell-(bar|foot)-h$|pill-(h|px|text|leading|icon)$|tag-(h|px|text|icon)$|page-area|page-px$|card-gap$|card-spacing$|strip-(p[xy]|[34])$|surface-pad$|card-(title|note)|kpi-figure|transition-duration-|ease-|overlay-px$|popover-pad$|table-row-pad|field-w$|form-bar|bulk-bar|select-col|card-row-lift$|shadow-(surface|control|popup|tooltip|toast|kbd)|_?scroll-fade-)/
/** Families the guide documents once. */
const FAMILY: [RegExp, string][] = [
  [/^--(ok|warn|info|danger)-fg$/, "--*-fg"],
  [/^--(ok|warn|info|danger)-bg$/, "--*-bg"],
  [/^--(ok|warn|info|danger)-edge$/, "--{status}-edge"],
  [/^--chart-(ok|warn|info|danger)$/, "--chart-ok/warn/info/danger"],
  [/^--chart-[1-6]$/, "--chart-1..6"],
  [/^--heat-\d$/, "--heat-1..4"],
  [/^--on-(card|page)-(ok|warn|info|danger)-label$/, "--*-label"],
  [/^--on-quiet-(ok|warn|info|danger)-label$/, "--on-quiet-*-label"],
  [/^--on-quiet-(ok|warn|info|danger)-icon$/, "--on-quiet-*-icon"],
  [/^--(ok|warn|info|danger)-label$/, "--*-label"],
  [/^--(ok|warn|info|danger)-icon$/, "--*-icon"],
  [/^--on-card-/, "--on-card-*"],
  [/^--on-page-/, "--on-page-*"],
  [/^--night-/, "--night-*"],
  [/^--(ok|warn|info|danger)-ink$/, "--{status}-ink"],
  [
    /^--(ok|warn|info|danger)-(box-hover|box-pill|box-ctrl-hover|hover|lit|on)-a$/,
    "--{status}-box-hover-a",
  ],
  [/^--(ok|warn|info|danger)-a$/, "--{status}-a"],
  [/^--(ok|warn|info|danger)-box-input$/, "--{status}-box-input"],
  [/-foreground$/, "--*-foreground"],
  [/^--(scrollbar|handle)-(hover|active)$/, "--handle"],
  [
    /^--(primary|accent-mark)(-(fg|hover|edge|knob))?-night$/,
    "--primary-hover-night",
  ],
  [/^--halo-field$/, "--halo-field"],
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
      return (
        !GUIDE.includes(`\`${token}`) && !(family && GUIDE.includes(family))
      )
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
        label: number[]
        line: number[]
        buttonEdge?: number[]
      }[]) {
        expect(GUIDE).toContain(hex(status.solid))
        expect(GUIDE).toContain(hex(status.text))
        expect(GUIDE).toContain(hex(status.label))
        expect(GUIDE).toContain(hex(status.line))
        if (status.buttonEdge) expect(GUIDE).toContain(hex(status.buttonEdge))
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
      `| Text on a card (Light / Dark) | ${CONTRAST.text.light.map((v: number, i: number) => `${v} / ${CONTRAST.text.dark[i]}`).join(" | ")} |`
    )
    expect(GUIDE).toContain(
      `| Muted text (Light / Dark) | ${CONTRAST.muted.light.map((v: number, i: number) => `${v} / ${CONTRAST.muted.dark[i]}`).join(" | ")} |`
    )
    expect(GUIDE).toContain(
      `| Placeholder | ${CONTRAST.placeholder.join(" | ")} |`
    )
    expect(GUIDE).toContain(
      `| Control outline | ${CONTRAST.control.join(" | ")} |`
    )
    expect(GUIDE).toContain(`| Separator | ${CONTRAST.line.join(" | ")} |`)
    expect(GUIDE).toContain(
      `danger ${STATUS_HUES.danger}, warn ${STATUS_HUES.warn}, ok ${STATUS_HUES.ok}, info ${STATUS_HUES.info}`
    )
    expect(GUIDE).toContain(`\`${STATUS_STEP.light}\` (\`STATUS_STEP.light\`)`)
    expect(GUIDE).toContain(`\`${STATUS_STEP.dark}\` (\`STATUS_STEP.dark\`)`)
    expect(GUIDE).toContain(
      `\`${STATUS_LINE_STEP.light}\` (\`STATUS_LINE_STEP.light\`)`
    )
    expect(GUIDE).toContain(
      `\`${STATUS_LINE_STEP.dark}\` (\`STATUS_LINE_STEP.dark\`)`
    )
    expect(GUIDE).toContain(`**${STATUS_TEXT.light}:1**`)
    expect(GUIDE).toContain(`**${STATUS_TEXT.dark}:1**`)
    expect(GUIDE).toContain(`**${STATUS_LABEL.light.ratio}:1**`)
    expect(GUIDE).toContain(`**${STATUS_LABEL.dark.ratio}:1**`)
    expect(GUIDE).toContain(`warn ${STATUS_LABEL.light.hues.warn}°`)
    expect(GUIDE).toContain(`${DANGER_BUTTON_EDGE.light}:1`)
    expect(GUIDE).toContain(`${DANGER_BUTTON_EDGE.dark}:1`)
    expect(GUIDE).toContain(`| ${STATUS_WASH.light} | ${STATUS_WASH.dark} |`)
    expect(GUIDE).toContain(`\`ACCENT_HOVER_STEP\` (${ACCENT_HOVER_STEP})`)
    expect(GUIDE).toContain(`Light: ${LADDER.light.join(" / ")}`)
    expect(GUIDE).toContain(`Dark: ${LADDER.dark.join(" / ")}`)
    // Dusk / Balanced / Periwinkle worked example stays synced with the generator.
    const duskLight = schemeOf("light", "balanced", "dusk")
    const duskDark = schemeOf("dark", "balanced", "dusk")
    const periwinkleLight = accentTokens("light", "balanced", "periwinkle") as {
      edge: number[]
      knob: number[]
    }
    const periwinkleDark = accentTokens("dark", "balanced", "periwinkle") as {
      edge: number[]
      knob: number[]
    }
    expect(GUIDE).toContain(
      `| ring / edge / knob | \`${hex(duskLight.muted)}\` / \`${hex(periwinkleLight.edge)}\` / \`${hex(periwinkleLight.knob)}\` | \`${hex(duskDark.muted)}\` / \`${hex(periwinkleDark.edge)}\` / \`${hex(periwinkleDark.knob)}\` |`
    )
    for (const colour of [
      duskLight.page,
      duskLight.sidebar.fill,
      duskLight.sidebar.item,
      duskLight.sidebar.actionHover,
      duskLight.border,
      duskLight.control,
      duskLight.set,
      duskLight.box,
      duskLight.text,
      duskLight.muted,
      standsAs("--muted", "light", duskLight, duskLight.card),
      standsAs("--table-hover", "light", duskLight, duskLight.card),
      standsAs("--accent", "light", duskLight, duskLight.card),
      standsAs("--state-selected", "light", duskLight, duskLight.card),
      standsAs("--accent", "light", duskLight, duskLight.page),
      standsAs("--label", "light", duskLight, duskLight.page),
      duskDark.page,
      duskDark.sidebar.fill,
      duskDark.sidebar.item,
      duskDark.sidebar.actionHover,
      duskDark.card,
      duskDark.control,
      duskDark.set,
      duskDark.box,
      duskDark.border,
      duskDark.text,
      duskDark.muted,
      standsAs("--muted", "dark", duskDark, duskDark.card),
      standsAs("--table-hover", "dark", duskDark, duskDark.card),
      standsAs("--accent", "dark", duskDark, duskDark.card),
      standsAs("--state-selected", "dark", duskDark, duskDark.card),
      standsAs("--accent", "dark", duskDark, duskDark.page),
      standsAs("--label", "dark", duskDark, duskDark.page),
    ]) {
      expect(GUIDE).toContain(hex(colour))
    }
  }, 15_000)

  it("tokens.ts resolves card-surface swatches and relative oklch(from ...) edges", async () => {
    const { readTokens } = await import("../components/docs/tokens")
    const tokens = await readTokens("ash")
    const tableHover = tokens.get("table-hover")
    const dangerEdge = tokens.get("danger-edge")
    expect(tableHover?.light).toMatch(/^#[0-9a-f]{6}$/i)
    expect(tableHover?.pageLight).toMatch(/^#[0-9a-f]{6}$/i)
    // Card-surface --table-hover must resolve off #ffffff card, distinct from page-surface --table-hover.
    expect(tableHover?.light).not.toBe(tableHover?.pageLight)
    // Relative oklch(from ...) status edges must evaluate to hex + opacity rather than raw CSS syntax.
    expect(dangerEdge?.light).toMatch(/^#[0-9a-f]{6} \(\d+%\)$/i)
    expect(dangerEdge?.dark).toMatch(/^#[0-9a-f]{6} \(\d+%\)$/i)
  })
})
