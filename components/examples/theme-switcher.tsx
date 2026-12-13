"use client"

import { ThemeSwitcher } from "@/components/kit/theme-switcher"
import { ThemeToggle } from "@/components/kit/theme-toggle"
import { useColorTheme } from "@/components/theme-provider"
import { getThemeMeta } from "@/lib/themes"

export function ThemeSwitcherExample() {
  const { colorTheme } = useColorTheme()
  const active = getThemeMeta(colorTheme)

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
        Active accent:{" "}
        <strong className="font-medium text-foreground">{active.label}</strong>
      </span>
    </div>
  )
}
