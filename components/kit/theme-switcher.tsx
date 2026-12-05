"use client"

import * as React from "react"
import {
  CheckIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SunIcon,
} from "lucide-react"
import { useTheme } from "next-themes"

import { useColorTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { getThemeMeta } from "@/lib/themes"
import { cn } from "@/lib/utils"

const MODES = [
  { id: "light", label: "Light", icon: SunIcon },
  { id: "dark", label: "Dark", icon: MoonIcon },
  { id: "system", label: "System", icon: MonitorIcon },
] as const

const noopSubscribe = () => () => {}

/**
 * Appearance switcher for the shell top bar: light/dark/system mode plus 12
 * distinct shadcn OKLCH themes with zero-FOUC cookie persistence.
 */
export function ThemeSwitcher({ className }: { className?: string }) {
  const { theme: mode, resolvedTheme, setTheme: setMode } = useTheme()
  const { colorTheme, setColorTheme, themes } = useColorTheme()
  const [open, setOpen] = React.useState(false)
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  )

  const isDark = mounted && resolvedTheme === "dark"
  const activeMode = mounted ? (mode ?? "system") : "system"
  const activeMeta = getThemeMeta(colorTheme)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip disabled={open}>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="default"
                  aria-label={`Appearance (${activeMeta.label}, ${activeMode})`}
                  className={cn("h-8 gap-2 px-2", className)}
                >
                  <span
                    aria-hidden="true"
                    className="size-3.5 shrink-0 rounded-full bg-primary ring-1 ring-foreground/20"
                  />
                  <PaletteIcon className="size-4 text-muted-foreground" />
                </Button>
              }
            />
          }
        />
        <TooltipContent side="bottom" align="end">
          <span className="inline-flex items-center gap-1.5">
            Appearance
            <Kbd>D</Kbd>
          </span>
        </TooltipContent>
      </Tooltip>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-80 max-w-[calc(100vw-2rem)] gap-3 p-3"
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Mode
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              Toggle <Kbd>D</Kbd>
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Color mode"
            className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1"
          >
            {MODES.map(({ id, label, icon: Icon }) => {
              const selected = activeMode === id
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMode(id)}
                  className={cn(
                    "inline-flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "bg-background text-foreground shadow-xs dark:border dark:border-input dark:bg-input/40"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-1.5 border-t border-border pt-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Theme
            </span>
            <span className="text-[11px] text-muted-foreground">
              {activeMeta.label}
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Color theme"
            className="grid grid-cols-2 gap-1.5"
          >
            {themes.map((item) => {
              const selected = colorTheme === item.id
              const dotColor = isDark ? item.swatch.dark : item.swatch.light
              const surfaceColor = isDark
                ? item.swatch.surfaceDark
                : item.swatch.surfaceLight
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setColorTheme(item.id)}
                  className={cn(
                    "flex h-9 items-center gap-2.5 rounded-lg border px-2.5 text-left text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-primary bg-accent text-accent-foreground"
                      : "border-border bg-card text-foreground hover:bg-muted/60"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="relative flex size-4.5 shrink-0 items-center justify-center rounded-md ring-1 ring-foreground/15"
                    style={{ backgroundColor: surfaceColor }}
                  >
                    <span
                      className="size-2.5 rounded-full ring-1 ring-foreground/15"
                      style={{ backgroundColor: dotColor }}
                    />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {selected ? (
                    <CheckIcon
                      className="size-3.5 shrink-0 text-foreground"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
