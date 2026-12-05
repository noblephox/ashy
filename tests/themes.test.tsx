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
  THEME_STORAGE_KEY,
  THEMES,
  getThemeMeta,
  isThemeId,
} from "@/lib/themes"

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.theme
  window.localStorage.clear()
})

describe("theme registry and CSS coverage", () => {
  it("validates theme ids and falls back safely", () => {
    expect(isThemeId("neutral")).toBe(true)
    expect(isThemeId("slate")).toBe(true)
    expect(isThemeId("unknown")).toBe(false)
    expect(isThemeId(null)).toBe(false)
    expect(getThemeMeta("violet").label).toBe("Violet")
    expect(THEMES.map((t) => t.id)).toEqual([...THEME_IDS])
  })

  it("defines both light and dark CSS selectors for every registered theme", async () => {
    const css = await readFile(
      path.join(process.cwd(), "app/themes.css"),
      "utf8"
    )
    for (const id of THEME_IDS) {
      expect(css).toContain(`[data-theme="${id}"]`)
      expect(css).toContain(`.dark[data-theme="${id}"]`)
      // Every theme defines full surface tokens (background, card, sidebar) in both modes
      const lightBlock = css.slice(
        css.indexOf(`[data-theme="${id}"]`),
        css.indexOf(`.dark[data-theme="${id}"]`)
      )
      expect(lightBlock).toContain("--background:")
      expect(lightBlock).toContain("--card:")
      expect(lightBlock).toContain("--sidebar:")
    }
  })

  it("updates data-theme, cookie, and localStorage through useColorTheme", () => {
    function Probe() {
      const { colorTheme, setColorTheme } = useColorTheme()
      return (
        <div>
          <span data-testid="active">{colorTheme}</span>
          <button type="button" onClick={() => setColorTheme("emerald")}>
            Switch to emerald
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
    fireEvent.click(screen.getByRole("button", { name: "Switch to emerald" }))

    expect(screen.getByTestId("active")).toHaveTextContent("emerald")
    expect(document.documentElement.dataset.theme).toBe("emerald")
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("emerald")
    expect(document.cookie).toContain(`${THEME_COOKIE}=emerald`)
  })
})
