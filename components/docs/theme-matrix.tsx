"use client"

import * as React from "react"
import { CheckIcon } from "lucide-react"

import {
  StatusBadge,
  defineStatuses,
  statusOf,
} from "@/components/kit/status-badge"
import { useColorTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { THEMES, type ThemeMeta } from "@/lib/themes"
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

function ThemePreviewStrip({
  theme,
  mode,
}: {
  theme: ThemeMeta
  mode: "light" | "dark"
}) {
  return (
    <div
      data-theme={theme.id}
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
  onApply,
}: {
  title: string
  subtitle: string
  items: readonly ThemeMeta[]
  activeId: string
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
                <ThemePreviewStrip theme={theme} mode="light" />
                <ThemePreviewStrip theme={theme} mode="dark" />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function ThemeMatrix() {
  const { colorTheme, setColorTheme } = useColorTheme()

  const baseThemes = React.useMemo(
    () => THEMES.filter((t) => t.group === "base"),
    []
  )
  const colorThemes = React.useMemo(
    () => THEMES.filter((t) => t.group === "color"),
    []
  )

  return (
    <div className="space-y-6">
      <ThemeCardGrid
        title="Base themes (8)"
        subtitle="Shadcn-inspired neutral & tinted foundations (Neutral, Zinc, Slate, Stone, Taupe, Mist, Mauve, Olive) with a subtle undertone."
        items={baseThemes}
        activeId={colorTheme}
        onApply={setColorTheme}
      />

      <ThemeCardGrid
        title="Color themes (8)"
        subtitle="Expressive brand accents (Amber, Orange, Rose, Violet, Indigo, Blue, Teal, Emerald) paired with a matching subtle undertone and chart scale."
        items={colorThemes}
        activeId={colorTheme}
        onApply={setColorTheme}
      />
    </div>
  )
}
