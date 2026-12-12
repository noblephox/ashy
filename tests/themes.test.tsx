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
  DEFAULT_THEME,
  MONO_BASE,
  THEME_COOKIE,
  THEME_IDS,
  THEME_STORAGE_KEY,
  THEMES,
  basesForTheme,
  getBaseMeta,
  getThemeMeta,
  isBaseId,
  isThemeId,
  readBase,
  readContrast,
  resolveBaseForTheme,
} from "@/lib/themes"

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.base
  delete document.documentElement.dataset.contrast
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
          ? ":root {\n  --contrast-light"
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
    expect(screen.getByRole("radio", { name: "Medium" })).toHaveAttribute(
      "aria-checked",
      "true"
    )
    fireEvent.click(screen.getByRole("radio", { name: "Soft" }))

    expect(document.documentElement.dataset.intensity).toBe("soft")
    expect(window.localStorage.getItem("ashy:intensity")).toBe("soft")
    expect(document.cookie).toContain("ashy_intensity=soft")
  })
})
