"use client"

import * as React from "react"
import { CheckIcon, RotateCcwIcon } from "lucide-react"

import {
  StatusBadge,
  defineStatuses,
  statusOf,
} from "@/components/kit/status-badge"
import { useColorTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import {
  DEFAULT_THEME_CONTROLS,
  THEMES,
  type ThemeControls,
  type ThemeElevation,
  type ThemeMeta,
  type ThemeRadius,
  type ThemeTint,
} from "@/lib/themes"
import { cn } from "@/lib/utils"

const SAMPLE_STATUS = defineStatuses({
  ok: { label: "Healthy", tone: "ok" },
  warn: { label: "Warning", tone: "warn" },
  info: { label: "Syncing", tone: "info" },
  danger: { label: "Failed", tone: "danger" },
})

const TOKEN_SWATCHES = [
  { label: "Bg", bg: "var(--background)", fg: "var(--foreground)" },
  { label: "Sidebar", bg: "var(--sidebar)", fg: "var(--sidebar-foreground)" },
  { label: "Card", bg: "var(--card)", fg: "var(--card-foreground)" },
  { label: "Primary", bg: "var(--primary)", fg: "var(--primary-foreground)" },
  { label: "Muted", bg: "var(--muted)", fg: "var(--muted-foreground)" },
  { label: "Danger", bg: "var(--danger-bg)", fg: "var(--danger-fg)" },
] as const

const CHART_SWATCHES = [
  "--chart-1",
  "--chart-2",
  "--chart-3",
  "--chart-4",
  "--chart-5",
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

function PreviewKnob<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly { id: T; label: string }[]
  onChange: (next: T) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div
        role="radiogroup"
        aria-label={`Preview ${label}`}
        className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5"
      >
        {options.map((opt) => {
          const selected = value === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(opt.id)}
              className={cn(
                "rounded-md px-2 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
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

function ThemePreviewStrip({
  theme,
  mode,
  controls,
}: {
  theme: ThemeMeta
  mode: "light" | "dark"
  controls: ThemeControls
}) {
  return (
    <div
      data-theme={theme.id}
      data-tint={controls.tint}
      data-elevation={controls.elevation}
      data-radius={controls.radius}
      className={cn(
        mode === "dark" ? "dark" : "light",
        "rounded-lg border border-border bg-background p-3 text-foreground"
      )}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {mode}
        </span>
        <div className="flex items-center gap-1.5">
          <Button size="xs" type="button" tabIndex={-1}>
            Primary
          </Button>
          <Switch
            checked
            readOnly
            aria-label={`${theme.label} ${mode} sample`}
            tabIndex={-1}
            size="sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-6 gap-1">
        {TOKEN_SWATCHES.map((swatch) => (
          <div
            key={swatch.label}
            className="flex h-8 flex-col items-center justify-center rounded border border-border/80 px-1 text-[10px] font-medium"
            style={{ backgroundColor: swatch.bg, color: swatch.fg }}
            title={`${theme.label} ${mode} ${swatch.label}`}
          >
            {swatch.label}
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1" aria-label="Chart palette">
          {CHART_SWATCHES.map((token) => (
            <span
              key={token}
              className="h-2.5 w-5 rounded-xs ring-1 ring-foreground/10"
              style={{ backgroundColor: `var(${token})` }}
              title={token}
            />
          ))}
        </div>
        <div className="flex items-center gap-1">
          <StatusBadge look={statusOf(SAMPLE_STATUS, "ok")} />
          <StatusBadge look={statusOf(SAMPLE_STATUS, "warn")} />
          <StatusBadge look={statusOf(SAMPLE_STATUS, "danger")} />
        </div>
      </div>
    </div>
  )
}

function ThemeCardGrid({
  title,
  subtitle,
  items,
  activeId,
  previewControls,
  onApply,
}: {
  title: string
  subtitle: string
  items: readonly ThemeMeta[]
  activeId: string
  previewControls: ThemeControls
  onApply: (id: ThemeMeta["id"]) => void
}) {
  return (
    <div className="space-y-3">
      <div className="space-y-0.5">
        <h3 className="font-heading text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((theme) => {
          const active = activeId === theme.id
          return (
            <div
              key={theme.id}
              className={cn(
                "surface flex flex-col gap-3 p-4 transition-colors",
                active && "ring-2 ring-primary"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <h4 className="font-heading text-sm font-semibold">
                      {theme.label}
                    </h4>
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                      data-theme=&quot;{theme.id}&quot;
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {theme.description}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Base:{" "}
                    <span className="font-medium text-foreground">
                      {theme.palette.base}
                    </span>
                    {" · "}
                    Accent:{" "}
                    <span className="font-medium text-foreground">
                      {theme.palette.accent}
                    </span>
                    {" · "}
                    Charts:{" "}
                    <span className="font-medium text-foreground">
                      {theme.palette.charts}
                    </span>
                  </p>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant={active ? "secondary" : "outline"}
                  onClick={() => onApply(theme.id)}
                >
                  {active ? (
                    <>
                      <CheckIcon aria-hidden />
                      Active
                    </>
                  ) : (
                    "Apply"
                  )}
                </Button>
              </div>

              <div className="grid gap-2">
                <ThemePreviewStrip
                  theme={theme}
                  mode="light"
                  controls={previewControls}
                />
                <ThemePreviewStrip
                  theme={theme}
                  mode="dark"
                  controls={previewControls}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function ThemeMatrix() {
  const { colorTheme, setColorTheme, controls, setThemeControls } =
    useColorTheme()
  const [preview, setPreview] = React.useState<ThemeControls>(
    DEFAULT_THEME_CONTROLS
  )

  const baseThemes = React.useMemo(
    () => THEMES.filter((t) => t.group === "base"),
    []
  )
  const colorThemes = React.useMemo(
    () => THEMES.filter((t) => t.group === "color"),
    []
  )

  const previewChanged =
    preview.tint !== DEFAULT_THEME_CONTROLS.tint ||
    preview.elevation !== DEFAULT_THEME_CONTROLS.elevation ||
    preview.radius !== DEFAULT_THEME_CONTROLS.radius

  return (
    <div className="space-y-6">
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <PreviewKnob
            label="Bg tint"
            value={preview.tint}
            options={TINT_OPTIONS}
            onChange={(tint) => {
              setPreview((p) => ({ ...p, tint }))
              setThemeControls({ tint })
            }}
          />
          <PreviewKnob
            label="Contrast"
            value={preview.elevation}
            options={ELEVATION_OPTIONS}
            onChange={(elevation) => {
              setPreview((p) => ({ ...p, elevation }))
              setThemeControls({ elevation })
            }}
          />
          <PreviewKnob
            label="Radius"
            value={preview.radius}
            options={RADIUS_OPTIONS}
            onChange={(radius) => {
              setPreview((p) => ({ ...p, radius }))
              setThemeControls({ radius })
            }}
          />
        </div>
        {previewChanged ||
        controls.tint !== DEFAULT_THEME_CONTROLS.tint ||
        controls.elevation !== DEFAULT_THEME_CONTROLS.elevation ||
        controls.radius !== DEFAULT_THEME_CONTROLS.radius ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => {
              setPreview(DEFAULT_THEME_CONTROLS)
              setThemeControls(DEFAULT_THEME_CONTROLS)
            }}
          >
            <RotateCcwIcon aria-hidden />
            Reset defaults
          </Button>
        ) : null}
      </div>

      <ThemeCardGrid
        title="Base themes (8)"
        subtitle="Shadcn-inspired neutral & tinted foundations (Neutral, Zinc, Slate, Stone, Taupe, Mist, Mauve, Olive) with a restrained default undertone."
        items={baseThemes}
        activeId={colorTheme}
        previewControls={preview}
        onApply={setColorTheme}
      />

      <ThemeCardGrid
        title="Color themes (8)"
        subtitle="Expressive brand accents (Amber, Orange, Rose, Violet, Indigo, Blue, Teal, Emerald) paired with a matching subtle base undertone and chart scale."
        items={colorThemes}
        activeId={colorTheme}
        previewControls={preview}
        onApply={setColorTheme}
      />
    </div>
  )
}
