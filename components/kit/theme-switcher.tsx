"use client"

import * as React from "react"
import {
  CheckIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  RotateCcwIcon,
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
import {
  getThemeMeta,
  type ThemeElevation,
  type ThemeMeta,
  type ThemeRadius,
  type ThemeTint,
} from "@/lib/themes"
import { cn } from "@/lib/utils"

const MODES = [
  { id: "light", label: "Light", icon: SunIcon },
  { id: "dark", label: "Dark", icon: MoonIcon },
  { id: "system", label: "System", icon: MonitorIcon },
] as const

const TINT_OPTIONS: readonly { id: ThemeTint; label: string }[] = [
  { id: "none", label: "None" },
  { id: "subtle", label: "Subtle" },
  { id: "medium", label: "Medium" },
  { id: "vivid", label: "Vivid" },
]

const ELEVATION_OPTIONS: readonly { id: ThemeElevation; label: string }[] = [
  { id: "flat", label: "Flat" },
  { id: "default", label: "Default" },
  { id: "high", label: "High" },
]

const RADIUS_OPTIONS: readonly { id: ThemeRadius; label: string }[] = [
  { id: "sharp", label: "Sharp" },
  { id: "default", label: "Default" },
  { id: "round", label: "Round" },
]

const noopSubscribe = () => () => {}

function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  hint,
}: {
  label: string
  value: T
  options: readonly { id: T; label: string }[]
  onChange: (next: T) => void
  disabled?: boolean
  hint?: string
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-muted-foreground">
          {label}
        </span>
        {hint ? (
          <span className="text-[10px] text-muted-foreground">{hint}</span>
        ) : null}
      </div>
      <div
        role="radiogroup"
        aria-label={label}
        aria-disabled={disabled || undefined}
        className={cn(
          "grid gap-1 rounded-lg bg-muted p-0.5",
          options.length === 4 ? "grid-cols-4" : "grid-cols-3",
          disabled && "opacity-50"
        )}
      >
        {options.map((opt) => {
          const selected = value === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onChange(opt.id)}
              className={cn(
                "inline-flex h-6 items-center justify-center rounded-md text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none",
                selected
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function ThemeGroupGrid({
  title,
  items,
  activeId,
  isDark,
  onSelect,
}: {
  title: string
  items: readonly ThemeMeta[]
  activeId: string
  isDark: boolean
  onSelect: (id: ThemeMeta["id"]) => void
}) {
  return (
    <div className="space-y-1">
      <span className="block text-[11px] font-medium text-muted-foreground">
        {title}
      </span>
      <div className="grid grid-cols-2 gap-1">
        {items.map((item) => {
          const selected = activeId === item.id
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
              onClick={() => onSelect(item.id)}
              className={cn(
                "flex h-7 items-center gap-2 rounded-md border px-2 text-left text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted/60"
              )}
            >
              <span
                aria-hidden="true"
                className="relative flex size-4 shrink-0 items-center justify-center rounded-sm ring-1 ring-foreground/15"
                style={{ backgroundColor: surfaceColor }}
              >
                <span
                  className="size-2.5 rounded-full ring-1 ring-black/10"
                  style={{ backgroundColor: dotColor }}
                />
              </span>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {selected ? (
                <CheckIcon
                  className="size-3 shrink-0 text-primary"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Appearance switcher for the shell top bar: light/dark/system mode, 16
 * curated shadcn OKLCH themes, and per-theme surface tint, contrast, and
 * radius controls with zero-FOUC cookie persistence.
 */
export function ThemeSwitcher({ className }: { className?: string }) {
  const { theme: mode, resolvedTheme, setTheme: setMode } = useTheme()
  const {
    colorTheme,
    setColorTheme,
    controls,
    setThemeControls,
    resetThemeControls,
    isCustomized,
    themes,
  } = useColorTheme()
  const [open, setOpen] = React.useState(false)
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  )

  const isDark = mounted && resolvedTheme === "dark"
  const activeMode = mounted ? (mode ?? "system") : "system"
  const activeMeta = getThemeMeta(colorTheme)
  const baseThemes = React.useMemo(
    () => themes.filter((t) => t.group === "base"),
    [themes]
  )
  const colorThemes = React.useMemo(
    () => themes.filter((t) => t.group === "color"),
    [themes]
  )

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
                  size="sm"
                  aria-label={`Appearance (${activeMeta.label}, ${activeMode})`}
                  className={cn("gap-2 px-2", className)}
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
        className="max-h-[82vh] w-80 gap-3 overflow-y-auto p-3"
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
                    "inline-flex h-7 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "bg-background text-foreground shadow-xs"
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

        <div
          role="radiogroup"
          aria-label="Color theme"
          className="space-y-2.5 border-t border-border pt-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Theme
            </span>
            <span className="text-[11px] text-muted-foreground">
              {activeMeta.label} · {activeMeta.palette.base}
            </span>
          </div>
          <ThemeGroupGrid
            title="Base"
            items={baseThemes}
            activeId={colorTheme}
            isDark={isDark}
            onSelect={setColorTheme}
          />
          <ThemeGroupGrid
            title="Color"
            items={colorThemes}
            activeId={colorTheme}
            isDark={isDark}
            onSelect={setColorTheme}
          />
        </div>

        <div className="space-y-2 border-t border-border pt-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {activeMeta.label} settings
            </span>
            {isCustomized ? (
              <button
                type="button"
                onClick={resetThemeControls}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <RotateCcwIcon className="size-3" aria-hidden="true" />
                Reset
              </button>
            ) : (
              <span className="text-[11px] text-muted-foreground">
                Saved per theme
              </span>
            )}
          </div>

          <SegmentedControl
            label="Background tint"
            value={activeMeta.supportsTint ? controls.tint : "none"}
            options={TINT_OPTIONS}
            disabled={!activeMeta.supportsTint}
            hint={activeMeta.supportsTint ? undefined : "Monochrome"}
            onChange={(tint) => setThemeControls({ tint })}
          />
          <SegmentedControl
            label="Surface contrast"
            value={controls.elevation}
            options={ELEVATION_OPTIONS}
            onChange={(elevation) => setThemeControls({ elevation })}
          />
          <SegmentedControl
            label="Radius"
            value={controls.radius}
            options={RADIUS_OPTIONS}
            onChange={(radius) => setThemeControls({ radius })}
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}
