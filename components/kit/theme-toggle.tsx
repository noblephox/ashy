"use client"

import { useSyncExternalStore } from "react"
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

import { withInstantThemeSwitch } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const ORDER = ["system", "light", "dark"] as const
const LOOK = {
  system: { icon: MonitorIcon, label: "Theme: system" },
  light: { icon: SunIcon, label: "Theme: light" },
  dark: { icon: MoonIcon, label: "Theme: dark" },
}

const noop = () => () => {}

/**
 * Cycles system → light → dark. "Follow the system" stays reachable: a
 * two-way toggle strands anyone who tried light once. The `d` key flips
 * light/dark anywhere (ThemeProvider).
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  // The stored theme doesn’t exist during SSR; keep the icon neutral until
  // hydration so it doesn’t flip under the cursor.
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false
  )
  const current =
    mounted && theme && theme in LOOK ? (theme as keyof typeof LOOK) : "system"
  const Icon = LOOK[current].icon
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]
  // Until hydration the stored choice is unknown: say nothing wrong about it.
  const label = mounted
    ? `${LOOK[current].label}. Switch to ${next}.`
    : "Change theme"

  return (
    <Tooltip>
      <TooltipTrigger
        // A click changes the theme the tooltip names: it stays to say so.
        closeOnClick={false}
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            onClick={() => withInstantThemeSwitch(() => setTheme(next))}
          />
        }
      >
        {mounted ? (
          <Icon aria-hidden />
        ) : (
          <>
            <SunIcon className="dark:hidden" aria-hidden />
            <MoonIcon className="hidden dark:block" aria-hidden />
          </>
        )}
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {mounted ? LOOK[current].label : "Theme"}
        <Kbd>D</Kbd>
      </TooltipContent>
    </Tooltip>
  )
}
