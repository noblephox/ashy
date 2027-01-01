import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { MultiSelect } from "@/components/kit/multi-select"
import { StatusBadge } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel, FieldTitle } from "@/components/ui/field"

import { schemeOf, standsAs, statusTokens } from "../scripts/palette/build.mjs"
import { contrast, overlay } from "../scripts/palette/color.mjs"
import { FIELDS, LEVELS, STEPS, badgeStep } from "../scripts/palette/spec.mjs"

/* docs/COLOR.md "Three grounds, three steps", where the parts wear it. The
   numbers themselves are R24 in scripts/palette/rules.mjs. */

const sources = (dir: string): string[] =>
  readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? sources(join(dir, e.name))
      : e.name.endsWith(".tsx")
        ? [join(dir, e.name)]
        : []
  )

describe("lines and fills", () => {
  it("a field on a card has no fill, on the page less than a button's", () => {
    for (const { id } of LEVELS) {
      const s = schemeOf("dark", id, "graphite")
      expect(
        contrast(standsAs("--field", "dark", s, s.card), s.card)
      ).toBeCloseTo(1, 2)
      expect(
        contrast(standsAs("--field", "dark", s, s.popover), s.popover)
      ).toBeCloseTo(1, 2)
      const off = (token: string) =>
        contrast(standsAs(token, "dark", s, s.page), s.page)
      expect(off("--field")).toBeGreaterThan(1.07)
      expect(off("--field")).toBeLessThan(off("--control") - 0.05)
    }
    // The first look at the palette solves it.
  }, 20_000)

  it("a neutral badge stands off its card halfway between quiet and clear", () => {
    for (const mode of ["light", "dark"] as const)
      for (const [i, { id }] of LEVELS.entries()) {
        const s = schemeOf(mode, id, "graphite")
        const off = contrast(standsAs("--pill-bg", mode, s, s.card), s.card)
        expect(Math.abs(off - badgeStep(mode, i))).toBeLessThan(0.02)
        expect(off).toBeGreaterThan(STEPS[mode].quiet[i])
        expect(off).toBeLessThan(STEPS[mode].clear[i])
      }
  }, 20_000)

  it("a neutral badge in a status box takes the clear step", () => {
    for (const mode of ["light", "dark"] as const) {
      const s = schemeOf(mode, "balanced", "graphite")
      for (const [name, t] of Object.entries(statusTokens(mode)) as [
        string,
        { pigment: number[]; boxPillAlpha: number },
      ][]) {
        const box = standsAs(`--${name}-bg`, mode, s, s.card)
        const off = contrast(overlay(box, t.pigment, t.boxPillAlpha), box)
        expect(
          Math.abs(off - STEPS[mode].clear[1]),
          `${name} ${mode}`
        ).toBeLessThan(0.03)
      }
    }
  }, 20_000)

  it("every part that is a field is one the kit has, and the sheet knows it", () => {
    const code = sources("components")
      .map((file) => readFileSync(file, "utf8"))
      .join("\n")
    const slots = [...FIELDS.matchAll(/data-slot="([a-z-]+)"/g)].map(
      (m) => m[1]
    )
    expect(slots.length).toBeGreaterThan(10)
    for (const slot of slots) expect(code, slot).toContain(`"${slot}"`)
    expect(readFileSync("app/themes.css", "utf8")).toContain(
      `:where(${FIELDS}) {\n  --control: var(--field);`
    )
  })

  it("what is only read has no outline: a field, code, a phrase to type", () => {
    for (const file of ["ui/code-block", "kit/confirm-dialog", "ui/input"]) {
      const source = readFileSync(`components/${file}.tsx`, "utf8")
      const line = source
        .split("\n")
        .find((l) => l.includes("bg-control-readonly"))
      expect(line, file).toContain("border-transparent")
      expect(source, file).not.toMatch(
        // Not the file button's own line (`file:border-border`).
        /(?<!:)border-border[^"]*bg-control-readonly/
      )
    }
  })

  it("a wrapped code block breaks a key that has no spaces", () => {
    expect(readFileSync("components/ui/code-block.tsx", "utf8")).toContain(
      "data-wrap:wrap-anywhere"
    )
  })

  it("every search over a list is the one frameless head", () => {
    const own = sources("components/kit").filter((file) =>
      /data-slot="select-header"/.test(readFileSync(file, "utf8"))
    )
    expect(own.map((file) => file.split("/").pop())).toEqual([
      "option-list.tsx",
    ])
  })

  it("an option that is off is a faint box on every ground", () => {
    expect(readFileSync("app/themes.css", "utf8")).toMatch(
      /field-label"\]:has\(> \[data-slot="field"\]\)\) \{\s+--control: color-mix\(in oklab, var\(--muted\) 45%, transparent\);\s+--control-hover: color-mix\(in oklab, var\(--muted\) 72%, transparent\);/
    )
  })

  it("every neutral badge has the one soft line", () => {
    const wrong = [...sources("components"), ...sources("app")].filter((file) =>
      /border-transparent bg-pill\b/.test(readFileSync(file, "utf8"))
    )
    expect(wrong).toEqual([])
  })

  it("a badge's line is well under the outline of a button", () => {
    for (const mode of ["light", "dark"] as const)
      for (const { id } of LEVELS) {
        const s = schemeOf(mode, id, "graphite")
        const fill = standsAs("--pill-bg", mode, s, s.card)
        const line = standsAs("--pill-line", mode, s, fill)
        // Seen, and quieter than what can be pressed.
        expect(contrast(line, fill), `${mode} ${id}`).toBeGreaterThan(1.08)
        expect(contrast(line, s.card), `${mode} ${id}`).toBeLessThan(
          contrast(s.control, s.card) * 0.95
        )
      }
  }, 20_000)

  it("a badge has a fill and a soft line, whatever it says", () => {
    render(
      <>
        <Tag>ops</Tag>
        <StatusBadge look={{ tone: "ok", label: "Enabled" }} />
        <StatusBadge look={{ tone: "neutral", label: "Disabled" }} />
      </>
    )
    for (const word of ["ops", "Enabled", "Disabled"]) {
      const badge = screen
        .getByText(word)
        .closest('[data-slot="tag"], [data-slot="badge"]')!
      expect(badge.className).toContain("bg-pill")
      expect(badge.className).toContain("border-pill-line")
    }
  })

  it("a field names its values as text, never as badges", () => {
    const options = ["a", "b", "c", "d", "e", "f", "g", "h"].map((value) => ({
      value,
      label: value,
    }))
    const { container, rerender } = render(
      <MultiSelect
        aria-label="Groups"
        options={options}
        value={["a", "b"]}
        onChange={() => {}}
      />
    )
    const trigger = () =>
      container.querySelector('[data-slot="select-trigger"]')!
    expect(trigger().textContent).toBe("a, b")
    expect(trigger().querySelector('[data-slot="tag"]')).toBeNull()
    rerender(
      <MultiSelect
        aria-label="Groups"
        options={options}
        value={options.map((o) => o.value)}
        onChange={() => {}}
      />
    )
    expect(trigger().textContent).toBe("a, b, c, d, e, f +2")
  })

  it("an option is a fill without a line, off or on", () => {
    const { container } = render(
      <FieldLabel>
        <Field orientation="horizontal">
          <Checkbox defaultChecked aria-label="SSO" />
          <FieldTitle>SSO</FieldTitle>
        </Field>
      </FieldLabel>
    )
    const card = container.querySelector('[data-slot="field-label"]')!
    expect(card.className).toContain("has-data-checked:bg-subtle")
    // One step up under the pointer, off or on.
    expect(card.className).toContain(":hover:bg-control-hover")
    expect(card.className).toContain(
      ":has-data-checked:hover:bg-secondary-hover"
    )
    // No line, off or on: nothing appears or goes with a tick.
    expect(card.className).toContain(
      "has-[>[data-slot=field]]:border-transparent"
    )
    expect(card.className).not.toMatch(/border-(border|primary-edge)/)
  })
})
