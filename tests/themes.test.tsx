import { readFile } from "node:fs/promises"
import path from "node:path"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  })
})

import { ThemeSwitcher } from "@/components/kit/theme-switcher"
import { ThemeProvider, useColorTheme } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ashyMeta } from "@/lib/ashy-meta"
import {
  BASE_COOKIE,
  BASE_FAMILIES,
  BASE_IDS,
  BASE_STORAGE_KEY,
  BASE_TINTS,
  BASES,
  DEFAULT_BASE,
  CONTRASTS,
  CONTRAST_CANVAS,
  DEFAULT_CONTRAST,
  DEFAULT_INTENSITY,
  DEFAULT_THEME,
  LOOKS,
  MONO_BASE,
  THEME_COOKIE,
  THEME_IDS,
  THEME_STORAGE_KEY,
  THEMES,
  basesForTheme,
  findLook,
  getBaseMeta,
  getThemeMeta,
  isBaseId,
  isContrast,
  isIntensity,
  isThemeId,
  modeText,
  readBase,
  readContrast,
  resolveBaseForTheme,
  resolveDefaults,
} from "@/lib/themes"

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.base
  delete document.documentElement.dataset.contrast
  delete document.documentElement.dataset.intensity
  window.localStorage.clear()
})

describe("theme and base registry and CSS coverage", () => {
  it("validates all 12 accents and 28 bases and falls back safely", () => {
    expect(THEME_IDS).toHaveLength(12)
    expect(BASE_IDS).toHaveLength(28)
    expect(BASES).toHaveLength(28)
    expect(isThemeId("ash")).toBe(true)
    expect(isThemeId("saffron")).toBe(true)
    expect(isThemeId("lagoon")).toBe(true)
    expect(isThemeId("ultraviolet")).toBe(true)
    expect(isThemeId("unknown")).toBe(false)
    expect(isThemeId(null)).toBe(false)
    expect(isBaseId("mono")).toBe(true)
    expect(isBaseId("flint")).toBe(false)
    expect(isBaseId("nord-haze")).toBe(true)
    expect(isBaseId("rosewood-deep")).toBe(true)
    expect(isBaseId("unknown")).toBe(false)
    expect(getThemeMeta("saffron").label).toBe("Saffron")
    expect(getBaseMeta("nord-haze").label).toBe("Nord Haze")
    expect(THEMES.map((t) => t.id)).toEqual([...THEME_IDS])
    for (const id of THEME_IDS) {
      const offered = basesForTheme(id)
      expect([...offered].sort()).toEqual([...BASE_IDS].sort())
      // The accent's suggested families come straight after Monochrome.
      expect(offered[0]).toBe(MONO_BASE)
      expect(offered.slice(1, 10)).toEqual(
        getThemeMeta(id).families.flatMap((family) => [
          `${family}-mist`,
          `${family}-haze`,
          `${family}-deep`,
        ])
      )
    }
    expect(resolveBaseForTheme("saffron", "nord-haze")).toBe("nord-haze")
    expect(resolveBaseForTheme("lagoon", "nord-haze")).toBe("nord-haze")
    expect(resolveBaseForTheme("lagoon", "mono")).toBe("mono")
  })

  it("reads legacy neutral base ids as Monochrome at a contrast", () => {
    expect(readBase("smoke")).toEqual({ base: "mono", contrast: "3" })
    expect(readBase("flint")).toEqual({ base: "mono", contrast: "5" })
    expect(readBase("carbon")).toEqual({ base: "mono", contrast: "7" })
    expect(readBase("nord-haze")).toEqual({ base: "nord-haze" })
    expect(readBase("mono")).toEqual({ base: "mono" })
    expect(readBase("unknown")).toBeNull()
    expect(readBase(undefined)).toBeNull()
  })

  it("reads the three-level contrast names as steps 3, 5 and 7", () => {
    expect(readContrast("low")).toBe("3")
    expect(readContrast("standard")).toBe("5")
    expect(readContrast("high")).toBe("7")
    expect(readContrast("4")).toBe("4")
    expect(readContrast("8")).toBeNull()
  })

  it("steps the canvas evenly from contrast 1 to 7", () => {
    for (const mode of ["light", "dark"] as const) {
      const steps = CONTRASTS.map((level) => CONTRAST_CANVAS[level][mode])
      const gaps = steps.slice(1).map((l, i) => l - steps[i])
      // Even within rounding; light rises, dark falls.
      for (const gap of gaps)
        expect(Math.abs(gap - gaps[0])).toBeLessThan(0.0045)
      expect(Math.sign(gaps[0])).toBe(mode === "light" ? 1 : -1)
    }
  })

  it("app/themes.css sets the same canvas per contrast as CONTRAST_CANVAS", async () => {
    const css = await readFile(
      path.join(process.cwd(), "app/themes.css"),
      "utf8"
    )
    for (const level of CONTRASTS) {
      const selector =
        level === DEFAULT_CONTRAST
          ? ':root,\n[data-contrast="5"] {\n  --contrast-light'
          : `[data-contrast="${level}"] {`
      const block = css.slice(
        css.indexOf(selector),
        css.indexOf("}", css.indexOf(selector))
      )
      expect(block, level).toContain(
        `--contrast-light: ${CONTRAST_CANVAS[level].light};`
      )
      expect(block, level).toContain(
        `--contrast-dark: ${CONTRAST_CANVAS[level].dark};`
      )
    }
  })

  it("defines light and dark CSS rules for every accent and base", async () => {
    const css = await readFile(
      path.join(process.cwd(), "app/themes.css"),
      "utf8"
    )
    for (const id of THEME_IDS) {
      expect(css).toContain(`[data-theme="${id}"]`)
      expect(css).toContain(`.dark[data-theme="${id}"]`)
      const lightBlock = css.slice(
        css.indexOf(`[data-theme="${id}"]`),
        css.indexOf(`.dark[data-theme="${id}"]`)
      )
      expect(lightBlock).toContain("--theme-primary:")
      expect(lightBlock).toContain("--theme-chart-1:")
    }
    expect(css).toContain(`[data-base="${MONO_BASE}"]`)
    for (const contrast of CONTRASTS.filter((c) => c !== DEFAULT_CONTRAST))
      expect(css).toContain(`[data-contrast="${contrast}"]`)
    // A base never sets the canvas lightness: only contrast does.
    for (const block of css.match(/\[data-base[^{]*\{[^}]*\}/g) ?? [])
      expect(block).not.toMatch(/--base-l:\s*[\d.]/)
    for (const family of BASE_FAMILIES) {
      expect(css).toContain(`[data-base^="${family}-"]`)
      expect(css).toContain(`.dark[data-base^="${family}-"]`)
    }
    for (const tint of BASE_TINTS) {
      expect(css).toContain(`[data-base$="-${tint}"]`)
    }
  })

  it("updates data-theme, data-base, cookies, and localStorage through useColorTheme", () => {
    function Probe() {
      const { colorTheme, setColorTheme, colorBase, setColorBase } =
        useColorTheme()
      return (
        <div>
          <span data-testid="active-theme">{colorTheme}</span>
          <span data-testid="active-base">{colorBase}</span>
          <button type="button" onClick={() => setColorBase("nord-haze")}>
            Base nord-haze
          </button>
          <button type="button" onClick={() => setColorTheme("lagoon")}>
            Switch to lagoon
          </button>
        </div>
      )
    }

    render(
      <ThemeProvider initialTheme={DEFAULT_THEME} initialBase={DEFAULT_BASE}>
        <Probe />
      </ThemeProvider>
    )

    expect(screen.getByTestId("active-theme")).toHaveTextContent("ash")
    expect(screen.getByTestId("active-base")).toHaveTextContent("mono")

    fireEvent.click(screen.getByRole("button", { name: "Base nord-haze" }))
    expect(screen.getByTestId("active-base")).toHaveTextContent("nord-haze")
    expect(document.documentElement.dataset.base).toBe("nord-haze")
    expect(window.localStorage.getItem(BASE_STORAGE_KEY)).toBe("nord-haze")
    expect(document.cookie).toContain(`${BASE_COOKIE}=nord-haze`)

    // Every accent offers every base, so switching accent keeps the base.
    fireEvent.click(screen.getByRole("button", { name: "Switch to lagoon" }))
    expect(screen.getByTestId("active-theme")).toHaveTextContent("lagoon")
    expect(screen.getByTestId("active-base")).toHaveTextContent("nord-haze")
    expect(document.documentElement.dataset.theme).toBe("lagoon")
    expect(document.documentElement.dataset.base).toBe("nord-haze")
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("lagoon")
    expect(window.localStorage.getItem(BASE_STORAGE_KEY)).toBe("nord-haze")
    expect(document.cookie).toContain(`${THEME_COOKIE}=lagoon`)
    expect(document.cookie).toContain(`${BASE_COOKIE}=nord-haze`)
  })

  it("switches Theme, Base (Monochrome/family), Tint and Contrast through ThemeSwitcher", () => {
    render(
      <ThemeProvider initialTheme={DEFAULT_THEME} initialBase={DEFAULT_BASE}>
        <TooltipProvider>
          <ThemeSwitcher />
        </TooltipProvider>
      </ThemeProvider>
    )

    fireEvent.click(screen.getByRole("button", { name: /^Appearance/ }))
    expect(screen.getByRole("radio", { name: "Device" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /^Customize/ }))
    expect(screen.getByRole("radio", { name: "Monochrome" })).toHaveAttribute(
      "aria-checked",
      "true"
    )
    // Monochrome has no tint.
    expect(screen.getByRole("radio", { name: /Haze/ })).toHaveAttribute(
      "aria-disabled",
      "true"
    )

    fireEvent.click(screen.getByRole("radio", { name: "Saffron" }))
    fireEvent.click(screen.getByRole("radio", { name: "Nord" }))
    fireEvent.click(screen.getByRole("radio", { name: /Deep/ }))

    expect(document.documentElement.dataset.theme).toBe("saffron")
    expect(document.documentElement.dataset.base).toBe("nord-deep")

    // A family keeps the last tint; contrast is its own control.
    fireEvent.click(screen.getByRole("radio", { name: "Monochrome" }))
    expect(document.documentElement.dataset.base).toBe("mono")
    fireEvent.click(screen.getByRole("radio", { name: "Stone" }))
    expect(document.documentElement.dataset.base).toBe("stone-deep")
    fireEvent.click(screen.getByRole("radio", { name: /^Highest contrast/ }))
    expect(document.documentElement.dataset.contrast).toBe("7")
    expect(document.documentElement.dataset.base).toBe("stone-deep")
    expect(document.cookie).toContain("ashy_contrast=7")
  })

  it("switches accent intensity through ThemeSwitcher and persists it", () => {
    render(
      <ThemeProvider initialTheme={DEFAULT_THEME} initialBase={DEFAULT_BASE}>
        <TooltipProvider>
          <ThemeSwitcher />
        </TooltipProvider>
      </ThemeProvider>
    )

    fireEvent.click(screen.getByRole("button", { name: /^Appearance/ }))
    fireEvent.click(screen.getByRole("button", { name: /^Customize/ }))
    expect(screen.getByRole("radio", { name: "Medium" })).toHaveAttribute(
      "aria-checked",
      "true"
    )
    fireEvent.click(screen.getByRole("radio", { name: "Soft" }))

    expect(document.documentElement.dataset.intensity).toBe("soft")
    expect(window.localStorage.getItem("ashy:intensity")).toBe("soft")
    expect(document.cookie).toContain("ashy_intensity=soft")
  })

  it("starts on the default look: Medium, and ashyMeta matches the defaults", () => {
    expect(DEFAULT_INTENSITY).toBe("medium")
    const [first] = LOOKS
    const defaults = {
      theme: DEFAULT_THEME,
      intensity: DEFAULT_INTENSITY,
      base: DEFAULT_BASE,
      contrast: DEFAULT_CONTRAST,
    }
    expect({
      theme: first.theme,
      intensity: first.intensity,
      base: first.base,
      contrast: first.contrast,
    }).toEqual(defaults)
    // Nothing in the shell config silently overrides them.
    expect(resolveDefaults(ashyMeta)).toEqual(defaults)
    expect(findLook(defaults)?.id).toBe(first.id)
  })

  it("offers valid, distinct looks without status-like accents", () => {
    expect(LOOKS.length).toBeGreaterThanOrEqual(2)
    const ids = new Set(LOOKS.map((look) => look.id))
    expect(ids.size).toBe(LOOKS.length)
    const combos = new Set(
      LOOKS.map((l) => [l.theme, l.intensity, l.base, l.contrast].join(" "))
    )
    expect(combos.size).toBe(LOOKS.length)
    for (const look of LOOKS) {
      expect(isThemeId(look.theme), look.id).toBe(true)
      expect(isIntensity(look.intensity), look.id).toBe(true)
      expect(isBaseId(look.base), look.id).toBe(true)
      expect(isContrast(look.contrast), look.id).toBe(true)
      expect([
        "copper",
        "moss",
        "coral",
        "garnet",
        "saffron",
        "marigold",
      ]).not.toContain(look.theme)
      for (const dark of [false, true]) {
        expect(modeText(look.label, dark).length).toBeGreaterThan(0)
        expect(modeText(look.description, dark).length).toBeGreaterThan(0)
      }
    }
  })

  it("applies a named look to all four axes and says Custom after a tweak", () => {
    render(
      <ThemeProvider initialTheme={DEFAULT_THEME} initialBase={DEFAULT_BASE}>
        <TooltipProvider>
          <ThemeSwitcher />
        </TooltipProvider>
      </ThemeProvider>
    )
    const first = modeText(LOOKS[0].label, false)
    const trigger = screen.getByRole("button", { name: /^Appearance/ })
    expect(trigger).toHaveAccessibleName(`Appearance (${first}, system)`)
    fireEvent.click(trigger)
    expect(screen.getByRole("radio", { name: first })).toHaveAttribute(
      "aria-checked",
      "true"
    )

    const target = LOOKS[2]
    fireEvent.click(
      screen.getByRole("radio", { name: modeText(target.label, false) })
    )
    const root = document.documentElement.dataset
    expect(root.theme).toBe(target.theme)
    expect(root.base).toBe(target.base)
    expect(root.intensity).toBe(target.intensity)
    expect(root.contrast).toBe(target.contrast)
    expect(document.cookie).toContain(`ashy_theme=${target.theme}`)
    expect(document.cookie).toContain(`ashy_base=${target.base}`)
    expect(document.cookie).toContain(`ashy_intensity=${target.intensity}`)
    expect(document.cookie).toContain(`ashy_contrast=${target.contrast}`)
    expect(window.localStorage.getItem("ashy:contrast")).toBe(target.contrast)

    fireEvent.click(screen.getByRole("button", { name: /^Customize/ }))
    fireEvent.click(screen.getByRole("radio", { name: "Ultraviolet" }))
    expect(screen.getByText("Custom")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Looks" }))
    for (const radio of screen
      .getByRole("radiogroup", { name: "Look" })
      .querySelectorAll('[role="radio"]'))
      expect(radio).toHaveAttribute("aria-checked", "false")
    expect(
      screen.getByRole("button", { name: /^Appearance \(Custom: Ultraviolet/ })
    ).toBeInTheDocument()
  })

  it("moves across looks with the arrow keys and applies with Enter", () => {
    render(
      <ThemeProvider initialTheme={DEFAULT_THEME} initialBase={DEFAULT_BASE}>
        <TooltipProvider>
          <ThemeSwitcher />
        </TooltipProvider>
      </ThemeProvider>
    )
    fireEvent.click(screen.getByRole("button", { name: /^Appearance/ }))
    const radios = Array.from(
      screen
        .getByRole("radiogroup", { name: "Look" })
        .querySelectorAll<HTMLButtonElement>('[role="radio"]')
    )
    // One tab stop: the chosen look.
    expect(radios.map((r) => r.tabIndex)).toEqual(
      LOOKS.map((_, i) => (i === 0 ? 0 : -1))
    )
    radios[0].focus()
    fireEvent.keyDown(radios[0], { key: "ArrowRight" })
    expect(document.activeElement).toBe(radios[1])
    fireEvent.keyDown(radios[1], { key: "ArrowLeft" })
    expect(document.activeElement).toBe(radios[0])
    fireEvent.keyDown(radios[0], { key: "End" })
    expect(document.activeElement).toBe(radios[LOOKS.length - 1])
    // Arrows only move focus; Enter (a native button click) applies.
    expect(document.documentElement.dataset.contrast).not.toBe(
      LOOKS[LOOKS.length - 1].contrast
    )
    fireEvent.click(radios[LOOKS.length - 1])
    expect(document.documentElement.dataset.contrast).toBe(
      LOOKS[LOOKS.length - 1].contrast
    )
    expect(radios[0]).toHaveAccessibleDescription(
      modeText(LOOKS[0].description, false)
    )
  })

  it("gives all Customize radio groups roving tabindex and arrow-key navigation", () => {
    render(
      <ThemeProvider initialTheme={DEFAULT_THEME} initialBase={DEFAULT_BASE}>
        <TooltipProvider>
          <ThemeSwitcher />
        </TooltipProvider>
      </ThemeProvider>
    )
    fireEvent.click(screen.getByRole("button", { name: /^Appearance/ }))
    fireEvent.click(screen.getByRole("button", { name: /^Customize/ }))

    const groupRadios = (name: string) =>
      Array.from(
        screen
          .getByRole("radiogroup", { name })
          .querySelectorAll<HTMLButtonElement>('[role="radio"]')
      )

    for (const name of [
      "Color mode",
      "Color theme",
      "Accent intensity",
      "Surface base",
      "Contrast",
    ]) {
      const radios = groupRadios(name)
      expect(
        radios.filter((r) => r.tabIndex === 0),
        `${name} has 1 tab stop`
      ).toHaveLength(1)
    }
    // Tint is disabled on Monochrome: 0 tab stops until a color family is chosen.
    expect(
      groupRadios("Tint").filter((r) => r.tabIndex === 0)
    ).toHaveLength(0)

    // Color theme (6-column grid): ArrowRight + ArrowDown
    const accents = groupRadios("Color theme")
    accents[0].focus()
    fireEvent.keyDown(accents[0], { key: "ArrowRight" })
    expect(document.activeElement).toBe(accents[1])
    expect(document.documentElement.dataset.theme).toBe(THEMES[1].id)
    fireEvent.keyDown(accents[1], { key: "ArrowDown" })
    expect(document.activeElement).toBe(accents[7])
    expect(document.documentElement.dataset.theme).toBe(THEMES[7].id)

    // Accent intensity (1D strip)
    const intensities = groupRadios("Accent intensity")
    intensities[1].focus()
    fireEvent.keyDown(intensities[1], { key: "ArrowLeft" })
    expect(document.activeElement).toBe(intensities[0])
    expect(document.documentElement.dataset.intensity).toBe("soft")

    // Surface base (5-column grid) -> enables Tint
    const bases = groupRadios("Surface base")
    bases[0].focus()
    fireEvent.keyDown(bases[0], { key: "ArrowRight" })
    expect(document.activeElement).toBe(bases[1])
    expect(document.documentElement.dataset.base).toBe("stone-haze")

    const tints = groupRadios("Tint")
    expect(tints.filter((r) => r.tabIndex === 0)).toHaveLength(1)
    tints[1].focus()
    fireEvent.keyDown(tints[1], { key: "ArrowRight" })
    expect(document.activeElement).toBe(tints[2])
    expect(document.documentElement.dataset.base).toBe("stone-deep")

    // Contrast (7-step strip)
    const contrasts = groupRadios("Contrast")
    contrasts[4].focus()
    fireEvent.keyDown(contrasts[4], { key: "End" })
    expect(document.activeElement).toBe(contrasts[6])
    expect(document.documentElement.dataset.contrast).toBe("7")
  })
})
