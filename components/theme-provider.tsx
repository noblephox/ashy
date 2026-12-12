"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"

import { isTypingTarget } from "@/lib/shortcuts"
import {
  BASE_COOKIE,
  BASE_STORAGE_KEY,
  BASES,
  CONTRAST_COOKIE,
  CONTRAST_STORAGE_KEY,
  DEFAULT_BASE,
  DEFAULT_CONTRAST,
  DEFAULT_INTENSITY,
  DEFAULT_THEME,
  INTENSITY_COOKIE,
  INTENSITY_STORAGE_KEY,
  THEME_COOKIE,
  THEME_STORAGE_KEY,
  THEMES,
  isBaseId,
  isContrast,
  isIntensity,
  isThemeId,
  resolveBaseForTheme,
  type BaseId,
  type BaseMeta,
  type Contrast,
  type Intensity,
  type LookAxes,
  type ThemeId,
  type ThemeMeta,
} from "@/lib/themes"

type ColorThemeContextValue = {
  colorTheme: ThemeId
  setColorTheme: (theme: ThemeId, base?: BaseId) => void
  themes: readonly ThemeMeta[]
  colorBase: BaseId
  setColorBase: (base: BaseId) => void
  bases: readonly BaseMeta[]
  /** How strongly the accent and charts are drawn (`data-intensity`). */
  colorIntensity: Intensity
  setColorIntensity: (intensity: Intensity) => void
  /** How far the canvas sits from the cards (`data-contrast`), the same for every base. */
  colorContrast: Contrast
  setColorContrast: (contrast: Contrast) => void
  /** Sets all four colour axes at once (a named look from lib/themes.ts LOOKS), in one frame. */
  setLook: (look: LookAxes) => void
}

const ColorThemeContext = React.createContext<ColorThemeContextValue>({
  colorTheme: DEFAULT_THEME,
  setColorTheme: () => {},
  themes: THEMES,
  colorBase: DEFAULT_BASE,
  setColorBase: () => {},
  bases: BASES,
  colorIntensity: DEFAULT_INTENSITY,
  setColorIntensity: () => {},
  colorContrast: DEFAULT_CONTRAST,
  setColorContrast: () => {},
  setLook: () => {},
})

function writeStored(cookie: string, key: string, value: string) {
  writeCookie(cookie, value)
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage errors in private browsing.
  }
}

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

function applyAppearanceAttributes(theme: ThemeId, base: BaseId) {
  withInstantThemeSwitch(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.base = base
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
  initialBase?: BaseId
  initialIntensity?: Intensity
  initialContrast?: Contrast
}

function ThemeProvider({
  children,
  initialTheme = DEFAULT_THEME,
  initialBase = DEFAULT_BASE,
  initialIntensity = DEFAULT_INTENSITY,
  initialContrast = DEFAULT_CONTRAST,
  ...props
}: ThemeProviderProps) {
  const [colorTheme, setColorThemeState] = React.useState<ThemeId>(initialTheme)
  const [colorBase, setColorBaseState] = React.useState<BaseId>(() =>
    resolveBaseForTheme(initialTheme, initialBase)
  )
  const [colorIntensity, setColorIntensityState] =
    React.useState<Intensity>(initialIntensity)
  const [colorContrast, setColorContrastState] =
    React.useState<Contrast>(initialContrast)
  const colorThemeRef = React.useRef(colorTheme)
  const colorBaseRef = React.useRef(colorBase)
  React.useEffect(() => {
    colorThemeRef.current = colorTheme
    colorBaseRef.current = colorBase
  }, [colorTheme, colorBase])

  const setColorTheme = React.useCallback((next: ThemeId, explicitBase?: BaseId) => {
    const resolvedBase = explicitBase ?? resolveBaseForTheme(next, colorBaseRef.current)
    colorThemeRef.current = next
    colorBaseRef.current = resolvedBase
    setColorThemeState(next)
    setColorBaseState(resolvedBase)
    applyAppearanceAttributes(next, resolvedBase)
    writeCookie(THEME_COOKIE, next)
    writeCookie(BASE_COOKIE, resolvedBase)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
      window.localStorage.setItem(BASE_STORAGE_KEY, resolvedBase)
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, [])

  const setColorBase = React.useCallback((next: BaseId) => {
    colorBaseRef.current = next
    setColorBaseState(next)
    applyAppearanceAttributes(colorThemeRef.current, next)
    writeCookie(BASE_COOKIE, next)
    try {
      window.localStorage.setItem(BASE_STORAGE_KEY, next)
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, [])

  const setColorIntensity = React.useCallback((next: Intensity) => {
    setColorIntensityState(next)
    withInstantThemeSwitch(() => {
      document.documentElement.dataset.intensity = next
    })
    writeCookie(INTENSITY_COOKIE, next)
    try {
      window.localStorage.setItem(INTENSITY_STORAGE_KEY, next)
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, [])

  const setColorContrast = React.useCallback((next: Contrast) => {
    setColorContrastState(next)
    withInstantThemeSwitch(() => {
      document.documentElement.dataset.contrast = next
    })
    writeCookie(CONTRAST_COOKIE, next)
    try {
      window.localStorage.setItem(CONTRAST_STORAGE_KEY, next)
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, [])

  const setLook = React.useCallback((look: LookAxes) => {
    const base = resolveBaseForTheme(look.theme, look.base)
    colorThemeRef.current = look.theme
    colorBaseRef.current = base
    setColorThemeState(look.theme)
    setColorBaseState(base)
    setColorIntensityState(look.intensity)
    setColorContrastState(look.contrast)
    withInstantThemeSwitch(() => {
      const root = document.documentElement.dataset
      root.theme = look.theme
      root.base = base
      root.intensity = look.intensity
      root.contrast = look.contrast
    })
    writeStored(THEME_COOKIE, THEME_STORAGE_KEY, look.theme)
    writeStored(BASE_COOKIE, BASE_STORAGE_KEY, base)
    writeStored(INTENSITY_COOKIE, INTENSITY_STORAGE_KEY, look.intensity)
    writeStored(CONTRAST_COOKIE, CONTRAST_STORAGE_KEY, look.contrast)
  }, [])

  // Keep DOM attributes synced on mount / state changes; ThemeEffects handles
  // browser chrome theme-color in a single rAF pass.
  React.useEffect(() => {
    if (document.documentElement.dataset.theme !== colorTheme) {
      document.documentElement.dataset.theme = colorTheme
    }
    if (document.documentElement.dataset.base !== colorBase) {
      document.documentElement.dataset.base = colorBase
    }
    if (document.documentElement.dataset.intensity !== colorIntensity) {
      document.documentElement.dataset.intensity = colorIntensity
    }
    if (document.documentElement.dataset.contrast !== colorContrast) {
      document.documentElement.dataset.contrast = colorContrast
    }
  }, [colorTheme, colorBase, colorIntensity, colorContrast])

  React.useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === THEME_STORAGE_KEY && isThemeId(event.newValue)) {
        const nextTheme = event.newValue
        const resolvedBase = resolveBaseForTheme(nextTheme, colorBaseRef.current)
        colorThemeRef.current = nextTheme
        colorBaseRef.current = resolvedBase
        setColorThemeState(nextTheme)
        setColorBaseState(resolvedBase)
        applyAppearanceAttributes(nextTheme, resolvedBase)
        writeCookie(THEME_COOKIE, nextTheme)
        writeCookie(BASE_COOKIE, resolvedBase)
      } else if (event.key === BASE_STORAGE_KEY && isBaseId(event.newValue)) {
        const nextBase = event.newValue
        colorBaseRef.current = nextBase
        setColorBaseState(nextBase)
        applyAppearanceAttributes(colorThemeRef.current, nextBase)
        writeCookie(BASE_COOKIE, nextBase)
      } else if (
        event.key === INTENSITY_STORAGE_KEY &&
        isIntensity(event.newValue)
      ) {
        const next = event.newValue
        setColorIntensityState(next)
        withInstantThemeSwitch(() => {
          document.documentElement.dataset.intensity = next
        })
        writeCookie(INTENSITY_COOKIE, next)
      } else if (
        event.key === CONTRAST_STORAGE_KEY &&
        isContrast(event.newValue)
      ) {
        const next = event.newValue
        setColorContrastState(next)
        withInstantThemeSwitch(() => {
          document.documentElement.dataset.contrast = next
        })
        writeCookie(CONTRAST_COOKIE, next)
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
      colorBase,
      setColorBase,
      bases: BASES,
      colorIntensity,
      setColorIntensity,
      colorContrast,
      setColorContrast,
      setLook,
    }),
    [
      setLook,
      colorContrast,
      setColorContrast,
      colorTheme,
      setColorTheme,
      colorBase,
      setColorBase,
      colorIntensity,
      setColorIntensity,
    ]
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
        <ThemeEffects
          colorTheme={colorTheme}
          colorBase={colorBase}
          colorIntensity={colorIntensity}
          colorContrast={colorContrast}
        />
        {children}
      </ColorThemeContext.Provider>
    </NextThemesProvider>
  )
}

function ThemeEffects({
  colorTheme,
  colorBase,
  colorIntensity,
  colorContrast,
}: {
  colorTheme: ThemeId
  colorBase: BaseId
  colorIntensity: Intensity
  colorContrast: Contrast
}) {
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

  // Keep browser chrome theme-color aligned with mode, accent, and base changes.
  React.useEffect(() => {
    const frame = requestAnimationFrame(syncBrowserThemeColor)
    return () => cancelAnimationFrame(frame)
  }, [resolvedTheme, colorTheme, colorBase, colorIntensity, colorContrast])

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
