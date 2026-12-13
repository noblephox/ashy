"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"

import { isTypingTarget } from "@/lib/shortcuts"
import {
  DEFAULT_GRAY,
  DEFAULT_THEME,
  GRAY_COOKIE,
  GRAY_STORAGE_KEY,
  GRAYS,
  THEME_COOKIE,
  THEME_STORAGE_KEY,
  THEMES,
  isGrayId,
  isThemeId,
  type GrayId,
  type GrayMeta,
  type ThemeId,
  type ThemeMeta,
} from "@/lib/themes"

type ColorThemeContextValue = {
  colorTheme: ThemeId
  setColorTheme: (theme: ThemeId) => void
  themes: readonly ThemeMeta[]
  /** The neutral scale every surface and text colour comes from (`data-gray`). */
  colorGray: GrayId
  setColorGray: (gray: GrayId) => void
  grays: readonly GrayMeta[]
}

const ColorThemeContext = React.createContext<ColorThemeContextValue>({
  colorTheme: DEFAULT_THEME,
  setColorTheme: () => {},
  themes: THEMES,
  colorGray: DEFAULT_GRAY,
  setColorGray: () => {},
  grays: GRAYS,
})

function writeCookie(name: string, value: string) {
  try {
    document.cookie = `${name}=${value}; path=/; max-age=31536000; SameSite=Lax`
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

function applyGrayAttribute(gray: GrayId) {
  withInstantThemeSwitch(() => {
    document.documentElement.dataset.gray = gray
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
  initialGray?: GrayId
}

function ThemeProvider({
  children,
  initialTheme = DEFAULT_THEME,
  initialGray = DEFAULT_GRAY,
  ...props
}: ThemeProviderProps) {
  const [colorTheme, setColorThemeState] = React.useState<ThemeId>(initialTheme)
  const [colorGray, setColorGrayState] = React.useState<GrayId>(initialGray)

  const setColorTheme = React.useCallback((next: ThemeId) => {
    setColorThemeState(next)
    applyThemeAttribute(next)
    writeCookie(THEME_COOKIE, next)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, [])

  const setColorGray = React.useCallback((next: GrayId) => {
    setColorGrayState(next)
    applyGrayAttribute(next)
    writeCookie(GRAY_COOKIE, next)
    try {
      window.localStorage.setItem(GRAY_STORAGE_KEY, next)
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, [])

  React.useEffect(() => {
    if (document.documentElement.dataset.gray !== colorGray) {
      document.documentElement.dataset.gray = colorGray
    }
  }, [colorGray])

  React.useEffect(() => {
    if (document.documentElement.dataset.theme !== colorTheme) {
      document.documentElement.dataset.theme = colorTheme
    }
  }, [colorTheme])

  React.useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === THEME_STORAGE_KEY && isThemeId(event.newValue)) {
        const nextTheme = event.newValue
        setColorThemeState(nextTheme)
        applyThemeAttribute(nextTheme)
        writeCookie(THEME_COOKIE, nextTheme)
      }
      if (event.key === GRAY_STORAGE_KEY && isGrayId(event.newValue)) {
        const nextGray = event.newValue
        setColorGrayState(nextGray)
        applyGrayAttribute(nextGray)
        writeCookie(GRAY_COOKIE, nextGray)
      }
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  const contextValue = React.useMemo<ColorThemeContextValue>(
    () => ({
      colorTheme,
      setColorTheme,
      themes: THEMES,
      colorGray,
      setColorGray,
      grays: GRAYS,
    }),
    [colorTheme, setColorTheme, colorGray, setColorGray]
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
        <ThemeEffects colorTheme={colorTheme} colorGray={colorGray} />
        {children}
      </ColorThemeContext.Provider>
    </NextThemesProvider>
  )
}

function ThemeEffects({
  colorTheme,
  colorGray,
}: {
  colorTheme: ThemeId
  colorGray: GrayId
}) {
  const { resolvedTheme, setTheme } = useTheme()

  // Catch any light/dark class toggle from next-themes before paint so it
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

  // Keep browser chrome theme-color aligned with mode and accent changes.
  React.useEffect(() => {
    const frame = requestAnimationFrame(syncBrowserThemeColor)
    return () => cancelAnimationFrame(frame)
  }, [resolvedTheme, colorTheme, colorGray])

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
