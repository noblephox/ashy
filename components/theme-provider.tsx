"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"

import { isTypingTarget } from "@/lib/shortcuts"
import {
  DEFAULT_THEME,
  THEME_COOKIE,
  THEME_STORAGE_KEY,
  THEMES,
  isThemeId,
  type ThemeId,
  type ThemeMeta,
} from "@/lib/themes"

type ColorThemeContextValue = {
  colorTheme: ThemeId
  setColorTheme: (theme: ThemeId) => void
  themes: readonly ThemeMeta[]
}

const ColorThemeContext = React.createContext<ColorThemeContextValue>({
  colorTheme: DEFAULT_THEME,
  setColorTheme: () => {},
  themes: THEMES,
})

function writeThemeCookie(theme: ThemeId) {
  try {
    document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; SameSite=Lax`
  } catch {
    // Ignore cookie errors in restricted contexts.
  }
}

let switchFrame1 = 0
let switchFrame2 = 0

/**
 * Applies a theme or color-mode change atomically on one frame: suppresses all
 * CSS transitions (`[data-theme-switching]`), runs `apply`, forces a style
 * flush while transitions are disabled, and lifts suppression after two rAFs.
 */
function withInstantThemeSwitch(apply: () => void) {
  if (typeof document === "undefined") {
    apply()
    return
  }
  const root = document.documentElement
  window.cancelAnimationFrame(switchFrame1)
  window.cancelAnimationFrame(switchFrame2)
  root.dataset.themeSwitching = ""
  apply()
  // Flush styles while transitions are suppressed to avoid partial-frame flashes.
  void window.getComputedStyle(root).opacity
  switchFrame1 = window.requestAnimationFrame(() => {
    switchFrame2 = window.requestAnimationFrame(() => {
      delete root.dataset.themeSwitching
    })
  })
}

function applyThemeAttribute(theme: ThemeId) {
  withInstantThemeSwitch(() => {
    document.documentElement.dataset.theme = theme
  })
}

function syncBrowserThemeColor() {
  if (typeof document === "undefined") return
  const bg = window.getComputedStyle(document.body).backgroundColor
  if (!bg) return
  let meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"][data-dynamic-theme-color]'
  )
  if (!meta) {
    meta = document.createElement("meta")
    meta.name = "theme-color"
    meta.setAttribute("data-dynamic-theme-color", "")
    document.head.appendChild(meta)
  }
  meta.content = bg
}

export type ThemeProviderProps = React.ComponentProps<
  typeof NextThemesProvider
> & {
  initialTheme?: ThemeId
}

function ThemeProvider({
  children,
  initialTheme = DEFAULT_THEME,
  ...props
}: ThemeProviderProps) {
  const [colorTheme, setColorThemeState] = React.useState<ThemeId>(initialTheme)

  const setColorTheme = React.useCallback((next: ThemeId) => {
    setColorThemeState(next)
    applyThemeAttribute(next)
    writeThemeCookie(next)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, [])

  // Keep DOM attribute synced on mount / state changes; ThemeEffects handles
  // browser chrome theme-color in a single rAF pass.
  React.useEffect(() => {
    if (document.documentElement.dataset.theme !== colorTheme) {
      document.documentElement.dataset.theme = colorTheme
    }
  }, [colorTheme])

  React.useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key !== THEME_STORAGE_KEY) return
      if (isThemeId(event.newValue)) {
        setColorThemeState(event.newValue)
        applyThemeAttribute(event.newValue)
        writeThemeCookie(event.newValue)
      }
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  const contextValue = React.useMemo<ColorThemeContextValue>(
    () => ({ colorTheme, setColorTheme, themes: THEMES }),
    [colorTheme, setColorTheme]
  )

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange={false}
      {...props}
    >
      <ColorThemeContext.Provider value={contextValue}>
        <ThemeEffects colorTheme={colorTheme} />
        {children}
      </ColorThemeContext.Provider>
    </NextThemesProvider>
  )
}

function ThemeEffects({ colorTheme }: { colorTheme: ThemeId }) {
  const { resolvedTheme, setTheme } = useTheme()

  // Catch any light/dark class toggle from next-themes (ThemeSwitcher,
  // CommandPalette, system preference, cross-tab storage) before paint so it
  // flips atomically on one frame instead of next-themes' 1ms timer hack.
  React.useEffect(() => {
    if (typeof MutationObserver === "undefined") return
    const root = document.documentElement
    let wasDark = root.classList.contains("dark")
    const observer = new MutationObserver(() => {
      const isDark = root.classList.contains("dark")
      if (isDark === wasDark) return
      wasDark = isDark
      if ("themeSwitching" in root.dataset) return
      withInstantThemeSwitch(() => {})
    })
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["class"],
    })
    return () => observer.disconnect()
  }, [])

  // Keep browser chrome theme-color aligned with both mode and palette changes.
  React.useEffect(() => {
    const frame = requestAnimationFrame(syncBrowserThemeColor)
    return () => cancelAnimationFrame(frame)
  }, [resolvedTheme, colorTheme])

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key.toLowerCase() !== "d") return
      if (isTypingTarget(event.target)) return
      withInstantThemeSwitch(() =>
        setTheme(resolvedTheme === "dark" ? "light" : "dark")
      )
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [resolvedTheme, setTheme])

  return null
}

function useColorTheme(): ColorThemeContextValue {
  return React.useContext(ColorThemeContext)
}

export { ThemeProvider, useColorTheme, withInstantThemeSwitch }
