"use client"

import { ThemeSwitcher } from "@/components/kit/theme-switcher"
import { ThemeToggle } from "@/components/kit/theme-toggle"
import { useColorTheme } from "@/components/theme-provider"
import {
  findLook,
  getBaseMeta,
  getThemeMeta,
  modeText,
  type ModeText,
} from "@/lib/themes"

/** "Paper / Graphite": both names, since the mode is unknown on the server. */
function lookName(label: ModeText) {
  const light = modeText(label, false)
  const dark = modeText(label, true)
  return light === dark ? light : `${light} / ${dark}`
}

export function ThemeSwitcherExample() {
  const { colorTheme, colorBase, colorIntensity, colorContrast } =
    useColorTheme()
  const look = findLook({
    theme: colorTheme,
    base: colorBase,
    intensity: colorIntensity,
    contrast: colorContrast,
  })
  const active = getThemeMeta(colorTheme)
  const activeBase = getBaseMeta(colorBase)

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5">
        <span className="text-xs text-muted-foreground">Top bar switcher:</span>
        <ThemeSwitcher />
      </div>
      <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5">
        <span className="text-xs text-muted-foreground">Compact mode toggle:</span>
        <ThemeToggle />
      </div>
      <span className="text-xs text-muted-foreground">
        Active:{" "}
        <strong className="font-medium text-foreground">
          {look ? lookName(look.label) : "Custom"} · {active.label} ·{" "}
          {activeBase.label}
        </strong>
      </span>
    </div>
  )
}
