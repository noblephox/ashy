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
  DEFAULT_GRAY,
  DEFAULT_THEME,
  GRAY_COOKIE,
  GRAY_IDS,
  GRAY_STORAGE_KEY,
  GRAYS,
  isGrayId,
  resolveDefaultGray,
  THEME_COOKIE,
  THEME_IDS,
  THEME_STORAGE_KEY,
  THEMES,
  getThemeMeta,
  isThemeId,
  resolveDefaultTheme,
} from "@/lib/themes"

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.gray
  window.localStorage.clear()
})

describe("theme registry and CSS coverage", () => {
  it("validates all 6 accents and falls back safely", () => {
    expect(THEME_IDS).toHaveLength(6)
    expect(THEMES).toHaveLength(6)
    expect(isThemeId("ash")).toBe(true)
    expect(isThemeId("gold")).toBe(true)
    expect(isThemeId("blue")).toBe(true)
    expect(isThemeId("teal")).toBe(true)
    expect(isThemeId("violet")).toBe(true)
    expect(isThemeId("rose")).toBe(true)
    expect(isThemeId("unknown")).toBe(false)
    expect(isThemeId(null)).toBe(false)
    expect(getThemeMeta("gold").label).toBe("Gold")
    expect(THEMES.map((t) => t.id)).toEqual([...THEME_IDS])
    expect(resolveDefaultTheme(ashyMeta)).toBe(DEFAULT_THEME)
    expect(resolveDefaultTheme({ defaultTheme: "gold" })).toBe("gold")
    expect(resolveDefaultTheme({ defaultTheme: "bogus" })).toBe(DEFAULT_THEME)
  })

  it("defines light and dark CSS rules for every accent", async () => {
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
      expect(lightBlock).toContain("--primary:")
      expect(lightBlock).toContain("--primary-foreground:")
      expect(lightBlock).toContain("--ring:")
      expect(lightBlock).toContain("--chart-1:")
    }
  })

  it("validates the 6 neutral scales, defaults to gray, and styles each in CSS", async () => {
    expect(GRAY_IDS).toEqual([
      "gray",
      "slate",
      "mauve",
      "sage",
      "olive",
      "sand",
    ])
    expect(GRAYS.map((s) => s.id)).toEqual([...GRAY_IDS])
    expect(DEFAULT_GRAY).toBe("gray")
    expect(isGrayId("sand")).toBe(true)
    expect(isGrayId("graphite")).toBe(false)
    expect(resolveDefaultGray(ashyMeta)).toBe("gray")
    expect(resolveDefaultGray({ defaultGray: "sand" })).toBe("sand")
    expect(resolveDefaultGray({ defaultGray: "bogus" })).toBe("gray")
    const css = await readFile(
      path.join(process.cwd(), "app/themes.css"),
      "utf8"
    )
    // Twelve steps per scale, in light and dark.
    for (const id of GRAY_IDS) {
      expect(css).toContain(`[data-gray="${id}"]`)
      expect(css).toContain(`.dark[data-gray="${id}"]`)
    }
    expect(css.match(/--n-12:/g)).toHaveLength(GRAY_IDS.length * 2)
  })

  it("configures valid defaultTheme and defaultGray in ashyMeta", () => {
    expect(isThemeId(ashyMeta.defaultTheme)).toBe(true)
    expect(isGrayId(ashyMeta.defaultGray)).toBe(true)
  })

  it("updates data-gray, cookie, and localStorage through useColorTheme", () => {
    function Probe() {
      const { colorGray, setColorGray } = useColorTheme()
      return (
        <div>
          <span data-testid="active-gray">{colorGray}</span>
          <button type="button" onClick={() => setColorGray("sand")}>
            Switch to sand
          </button>
        </div>
      )
    }

    render(
      <ThemeProvider initialTheme={DEFAULT_THEME}>
        <Probe />
      </ThemeProvider>
    )

    expect(screen.getByTestId("active-gray")).toHaveTextContent("gray")
    expect(document.documentElement.dataset.gray).toBe("gray")

    fireEvent.click(screen.getByRole("button", { name: "Switch to sand" }))
    expect(screen.getByTestId("active-gray")).toHaveTextContent("sand")
    expect(document.documentElement.dataset.gray).toBe("sand")
    expect(window.localStorage.getItem(GRAY_STORAGE_KEY)).toBe("sand")
    expect(document.cookie).toContain(`${GRAY_COOKIE}=sand`)
  })

  it("updates data-theme, cookie, and localStorage through useColorTheme", () => {
    function Probe() {
      const { colorTheme, setColorTheme } = useColorTheme()
      return (
        <div>
          <span data-testid="active-theme">{colorTheme}</span>
          <button type="button" onClick={() => setColorTheme("gold")}>
            Switch to gold
          </button>
        </div>
      )
    }

    render(
      <ThemeProvider initialTheme={DEFAULT_THEME}>
        <Probe />
      </ThemeProvider>
    )

    expect(screen.getByTestId("active-theme")).toHaveTextContent("ash")

    fireEvent.click(screen.getByRole("button", { name: "Switch to gold" }))
    expect(screen.getByTestId("active-theme")).toHaveTextContent("gold")
    expect(document.documentElement.dataset.theme).toBe("gold")
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("gold")
    expect(document.cookie).toContain(`${THEME_COOKIE}=gold`)
  })

  it("switches Mode, Neutral, and Accent through ThemeSwitcher with roving keyboard navigation", () => {
    render(
      <ThemeProvider initialTheme={DEFAULT_THEME}>
        <TooltipProvider>
          <ThemeSwitcher />
        </TooltipProvider>
      </ThemeProvider>
    )

    const trigger = screen.getByRole("button", { name: /^Appearance/ })
    expect(trigger).toHaveAccessibleName("Appearance (Ash, Device)")
    fireEvent.click(trigger)

    expect(screen.getByRole("radio", { name: "Device" })).toBeInTheDocument()

    const modeRadios = Array.from(
      screen
        .getByRole("radiogroup", { name: "Color mode" })
        .querySelectorAll<HTMLButtonElement>('[role="radio"]')
    )
    expect(modeRadios.filter((r) => r.tabIndex === 0)).toHaveLength(1)

    const neutrals = Array.from(
      screen
        .getByRole("radiogroup", { name: "Neutral" })
        .querySelectorAll<HTMLButtonElement>('[role="radio"]')
    )
    expect(neutrals.map((r) => r.getAttribute("aria-label"))).toEqual(
      GRAYS.map((g) => g.label)
    )
    expect(neutrals[0]).toHaveAttribute("aria-checked", "true")
    neutrals[0].focus()
    fireEvent.keyDown(neutrals[0], { key: "ArrowRight" })
    expect(document.activeElement).toBe(neutrals[1])
    expect(document.documentElement.dataset.gray).toBe("slate")
    expect(document.cookie).toContain(`${GRAY_COOKIE}=slate`)

    const accents = Array.from(
      screen
        .getByRole("radiogroup", { name: "Color theme" })
        .querySelectorAll<HTMLButtonElement>('[role="radio"]')
    )
    expect(accents).toHaveLength(THEMES.length)
    expect(accents.filter((r) => r.tabIndex === 0)).toHaveLength(1)

    accents[0].focus()
    fireEvent.keyDown(accents[0], { key: "ArrowRight" })
    expect(document.activeElement).toBe(accents[1])
    expect(document.documentElement.dataset.theme).toBe("gold")
    expect(document.cookie).toContain(`${THEME_COOKIE}=gold`)

    fireEvent.keyDown(accents[1], { key: "End" })
    expect(document.activeElement).toBe(accents[THEMES.length - 1])
    expect(document.documentElement.dataset.theme).toBe(
      THEMES[THEMES.length - 1].id
    )
  })
})
