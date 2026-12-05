"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"

import { isTypingTarget } from "@/lib/shortcuts"
import {
  DEFAULT_THEME,
  DEFAULT_THEME_CONTROLS,
  THEME_COOKIE,
  THEME_PREFS_COOKIE,
  THEME_PREFS_STORAGE_KEY,
  THEME_STORAGE_KEY,
  THEMES,
  isCustomizedControls,
  isThemeId,
  parseThemePrefs,
  resolveThemeControls,
  serializeThemePrefs,
  type ThemeControls,
  type ThemeId,
  type ThemeMeta,
  type ThemePrefsMap,
} from "@/lib/themes"

type ColorThemeContextValue = {
  colorTheme: ThemeId
  setColorTheme: (theme: ThemeId) => void
  /** Effective tint / elevation / radius for the active theme. */
  controls: ThemeControls
  /** Update one or more controls specifically for the active theme. */
  setThemeControls: (patch: Partial<ThemeControls>) => void
  /** Reset the active theme's controls back to defaults. */
  resetThemeControls: () => void
  /** Whether the active theme has non-default tint/elevation/radius overrides. */
  isCustomized: boolean
  /** Read resolved controls for any theme id (used by previews/docs). */
  getControlsFor: (id: ThemeId) => ThemeControls
  themes: readonly ThemeMeta[]
}

const ColorThemeContext = React.createContext<ColorThemeContextValue>({
  colorTheme: DEFAULT_THEME,
  setColorTheme: () => {},
  controls: DEFAULT_THEME_CONTROLS,
  setThemeControls: () => {},
  resetThemeControls: () => {},
  isCustomized: false,
  getControlsFor: () => DEFAULT_THEME_CONTROLS,
  themes: THEMES,
})

function writeCookie(name: string, value: string) {
  try {
    if (!value) {
      document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`
      return
    }
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`
  } catch {
    // Ignore cookie errors in restricted contexts.
  }
}

function applyThemeAttributes(theme: ThemeId, controls: ThemeControls) {
  const root = document.documentElement
  root.dataset.themeSwitching = ""
  root.dataset.theme = theme
  root.dataset.tint = controls.tint
  root.dataset.elevation = controls.elevation
  root.dataset.radius = controls.radius
  // Flush styles while transitions are suppressed to avoid partial-frame flashes.
  void window.getComputedStyle(root).color
  requestAnimationFrame(() => {
    delete root.dataset.themeSwitching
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
  initialPrefs?: ThemePrefsMap
}

function ThemeProvider({
  children,
  initialTheme = DEFAULT_THEME,
  initialPrefs = {},
  ...props
}: ThemeProviderProps) {
  const [colorTheme, setColorThemeState] = React.useState<ThemeId>(initialTheme)
  const [prefs, setPrefs] = React.useState<ThemePrefsMap>(initialPrefs)
  const prefsRef = React.useRef(prefs)
  const themeRef = React.useRef(colorTheme)

  React.useEffect(() => {
    prefsRef.current = prefs
    themeRef.current = colorTheme
  })

  const controls = React.useMemo(
    () => resolveThemeControls(prefs, colorTheme),
    [prefs, colorTheme]
  )

  const persistPrefs = React.useCallback((nextPrefs: ThemePrefsMap) => {
    const encoded = serializeThemePrefs(nextPrefs)
    writeCookie(THEME_PREFS_COOKIE, encoded)
    try {
      if (encoded) {
        window.localStorage.setItem(THEME_PREFS_STORAGE_KEY, encoded)
      } else {
        window.localStorage.removeItem(THEME_PREFS_STORAGE_KEY)
      }
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, [])

  const setColorTheme = React.useCallback((next: ThemeId) => {
    setColorThemeState(next)
    const nextControls = resolveThemeControls(prefsRef.current, next)
    applyThemeAttributes(next, nextControls)
    writeCookie(THEME_COOKIE, next)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Ignore storage errors in private browsing.
    }
    requestAnimationFrame(syncBrowserThemeColor)
  }, [])

  const setThemeControls = React.useCallback(
    (patch: Partial<ThemeControls>) => {
      const active = themeRef.current
      const current = resolveThemeControls(prefsRef.current, active)
      const merged: ThemeControls = {
        tint: patch.tint ?? current.tint,
        elevation: patch.elevation ?? current.elevation,
        radius: patch.radius ?? current.radius,
      }
      const nextPrefs: ThemePrefsMap = { ...prefsRef.current }
      if (isCustomizedControls(merged)) {
        nextPrefs[active] = merged
      } else {
        delete nextPrefs[active]
      }
      prefsRef.current = nextPrefs
      setPrefs(nextPrefs)
      applyThemeAttributes(active, merged)
      persistPrefs(nextPrefs)
      requestAnimationFrame(syncBrowserThemeColor)
    },
    [persistPrefs]
  )

  const resetThemeControls = React.useCallback(() => {
    setThemeControls(DEFAULT_THEME_CONTROLS)
  }, [setThemeControls])

  const getControlsFor = React.useCallback(
    (id: ThemeId) => resolveThemeControls(prefs, id),
    [prefs]
  )

  // Keep DOM attributes and browser chrome theme-color synced on mount/change.
  React.useEffect(() => {
    const root = document.documentElement
    if (root.dataset.theme !== colorTheme) root.dataset.theme = colorTheme
    if (root.dataset.tint !== controls.tint) root.dataset.tint = controls.tint
    if (root.dataset.elevation !== controls.elevation)
      root.dataset.elevation = controls.elevation
    if (root.dataset.radius !== controls.radius)
      root.dataset.radius = controls.radius
    syncBrowserThemeColor()
  }, [colorTheme, controls])

  // Sync theme & per-theme overrides across tabs.
  React.useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === THEME_STORAGE_KEY && isThemeId(event.newValue)) {
        const nextTheme = event.newValue
        setColorThemeState(nextTheme)
        applyThemeAttributes(
          nextTheme,
          resolveThemeControls(prefsRef.current, nextTheme)
        )
        writeCookie(THEME_COOKIE, nextTheme)
        requestAnimationFrame(syncBrowserThemeColor)
      }
      if (event.key === THEME_PREFS_STORAGE_KEY) {
        const parsed = parseThemePrefs(event.newValue)
        prefsRef.current = parsed
        setPrefs(parsed)
        applyThemeAttributes(
          themeRef.current,
          resolveThemeControls(parsed, themeRef.current)
        )
        writeCookie(THEME_PREFS_COOKIE, serializeThemePrefs(parsed))
        requestAnimationFrame(syncBrowserThemeColor)
      }
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  const isCustomized = isCustomizedControls(controls)

  const contextValue = React.useMemo<ColorThemeContextValue>(
    () => ({
      colorTheme,
      setColorTheme,
      controls,
      setThemeControls,
      resetThemeControls,
      isCustomized,
      getControlsFor,
      themes: THEMES,
    }),
    [
      colorTheme,
      setColorTheme,
      controls,
      setThemeControls,
      resetThemeControls,
      isCustomized,
      getControlsFor,
    ]
  )

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      <ColorThemeContext.Provider value={contextValue}>
        <ThemeEffects colorTheme={colorTheme} controls={controls} />
        {children}
      </ColorThemeContext.Provider>
    </NextThemesProvider>
  )
}

function ThemeEffects({
  colorTheme,
  controls,
}: {
  colorTheme: ThemeId
  controls: ThemeControls
}) {
  const { resolvedTheme, setTheme } = useTheme()

  // Keep browser chrome theme-color aligned with mode, palette, and tint changes.
  React.useEffect(() => {
    const frame = requestAnimationFrame(syncBrowserThemeColor)
    return () => cancelAnimationFrame(frame)
  }, [resolvedTheme, colorTheme, controls])

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key.toLowerCase() !== "d") return
      if (isTypingTarget(event.target)) return
      setTheme(resolvedTheme === "dark" ? "light" : "dark")
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [resolvedTheme, setTheme])

  return null
}

function useColorTheme(): ColorThemeContextValue {
  return React.useContext(ColorThemeContext)
}

export { ThemeProvider, useColorTheme }
