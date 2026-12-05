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

import { ThemeProvider, useColorTheme } from "@/components/theme-provider"
import {
  DEFAULT_THEME,
  THEME_COOKIE,
  THEME_IDS,
  THEME_PREFS_COOKIE,
  THEME_PREFS_STORAGE_KEY,
  THEME_STORAGE_KEY,
  THEMES,
  getThemeMeta,
  isThemeId,
  parseThemePrefs,
  serializeThemePrefs,
} from "@/lib/themes"

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.tint
  delete document.documentElement.dataset.elevation
  delete document.documentElement.dataset.radius
  window.localStorage.clear()
})

describe("theme registry and CSS coverage", () => {
  it("validates all 16 theme ids (8 base + 8 color) and falls back safely", () => {
    expect(THEME_IDS).toHaveLength(16)
    expect(THEMES.filter((t) => t.group === "base")).toHaveLength(8)
    expect(THEMES.filter((t) => t.group === "color")).toHaveLength(8)
    expect(isThemeId("neutral")).toBe(true)
    expect(isThemeId("taupe")).toBe(true)
    expect(isThemeId("mauve")).toBe(true)
    expect(isThemeId("olive")).toBe(true)
    expect(isThemeId("unknown")).toBe(false)
    expect(isThemeId(null)).toBe(false)
    expect(getThemeMeta("violet").label).toBe("Violet")
    expect(THEMES.map((t) => t.id)).toEqual([...THEME_IDS])
  })

  it("defines light, dark, and surface-hue tokens for every registered theme", async () => {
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
      expect(lightBlock).toContain("--theme-c:")
      expect(lightBlock).toContain("--primary:")
    }
    for (const tint of ["none", "subtle", "medium", "vivid"]) {
      expect(css).toContain(`[data-tint="${tint}"]`)
    }
    for (const elev of ["flat", "default", "high"]) {
      expect(css).toContain(`[data-elevation="${elev}"]`)
    }
    for (const radius of ["sharp", "default", "round"]) {
      expect(css).toContain(`[data-radius="${radius}"]`)
    }
  })

  it("serializes and parses per-theme control overrides cleanly", () => {
    const encoded = serializeThemePrefs({
      violet: { tint: "none", elevation: "high", radius: "sharp" },
      olive: { tint: "medium" },
      neutral: { tint: "subtle", elevation: "default", radius: "default" },
    })
    expect(encoded).toBe(
      "olive:medium,default,default|violet:none,high,sharp"
    )
    const parsed = parseThemePrefs(encoded)
    expect(parsed.violet).toEqual({
      tint: "none",
      elevation: "high",
      radius: "sharp",
    })
    expect(parsed.olive).toEqual({
      tint: "medium",
      elevation: "default",
      radius: "default",
    })
    expect(parsed.neutral).toBeUndefined()
  })

  it("stores tint, elevation, and radius independently per theme", () => {
    function Probe() {
      const {
        colorTheme,
        setColorTheme,
        controls,
        setThemeControls,
        resetThemeControls,
        isCustomized,
      } = useColorTheme()
      return (
        <div>
          <span data-testid="active">{colorTheme}</span>
          <span data-testid="controls">
            {`${controls.tint}:${controls.elevation}:${controls.radius}`}
          </span>
          <span data-testid="customized">{String(isCustomized)}</span>
          <button type="button" onClick={() => setColorTheme("violet")}>
            Switch violet
          </button>
          <button type="button" onClick={() => setColorTheme("emerald")}>
            Switch emerald
          </button>
          <button
            type="button"
            onClick={() =>
              setThemeControls({ tint: "none", radius: "sharp" })
            }
          >
            Customize
          </button>
          <button type="button" onClick={resetThemeControls}>
            Reset
          </button>
        </div>
      )
    }

    render(
      <ThemeProvider initialTheme={DEFAULT_THEME}>
        <Probe />
      </ThemeProvider>
    )

    expect(screen.getByTestId("active")).toHaveTextContent("neutral")
    expect(screen.getByTestId("controls")).toHaveTextContent(
      "subtle:default:default"
    )

    fireEvent.click(screen.getByRole("button", { name: "Switch violet" }))
    fireEvent.click(screen.getByRole("button", { name: "Customize" }))

    expect(document.documentElement.dataset.theme).toBe("violet")
    expect(document.documentElement.dataset.tint).toBe("none")
    expect(document.documentElement.dataset.radius).toBe("sharp")
    expect(screen.getByTestId("customized")).toHaveTextContent("true")
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("violet")
    expect(window.localStorage.getItem(THEME_PREFS_STORAGE_KEY)).toContain(
      "violet:none,default,sharp"
    )
    expect(document.cookie).toContain(`${THEME_COOKIE}=violet`)
    expect(document.cookie).toContain(`${THEME_PREFS_COOKIE}=`)

    // Switching to emerald uses emerald's defaults without affecting violet
    fireEvent.click(screen.getByRole("button", { name: "Switch emerald" }))
    expect(screen.getByTestId("controls")).toHaveTextContent(
      "subtle:default:default"
    )
    expect(document.documentElement.dataset.tint).toBe("subtle")
    expect(screen.getByTestId("customized")).toHaveTextContent("false")

    // Returning to violet restores violet's saved overrides
    fireEvent.click(screen.getByRole("button", { name: "Switch violet" }))
    expect(screen.getByTestId("controls")).toHaveTextContent(
      "none:default:sharp"
    )
    expect(document.documentElement.dataset.tint).toBe("none")

    // Resetting restores defaults for violet
    fireEvent.click(screen.getByRole("button", { name: "Reset" }))
    expect(screen.getByTestId("controls")).toHaveTextContent(
      "subtle:default:default"
    )
    expect(screen.getByTestId("customized")).toHaveTextContent("false")
  })
})
