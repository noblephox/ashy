"use client"

import { memo } from "react"
import { CheckIcon } from "lucide-react"

import {
  StatusBadge,
  defineStatuses,
  statusOf,
} from "@/components/kit/status-badge"
import { useColorTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { MODES, THEMES, type ModeId, type ThemeMeta } from "@/lib/themes"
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
  "--chart-6",
] as const

const ThemePreviewStrip = memo(function ThemePreviewStrip({
  theme,
  mode,
}: {
  theme: ThemeMeta
  mode: ModeId
}) {
  // A preview container sets the mode and all three axes (app/themes.css).
  const { colorGray, colorContrast } = useColorTheme()
  return (
    <div
      data-mode={mode}
      data-theme={theme.id}
      data-gray={colorGray}
      data-contrast={colorContrast}
      className={cn(
        mode === "dark" ? "dark" : "light",
        "rounded-lg border border-border bg-background p-3 text-foreground"
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {MODES.find((item) => item.id === mode)?.label}
        </span>
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="fill-ring relative inline-flex h-6 items-center rounded-md border-(length:--fill-edge) border-transparent bg-primary bg-clip-padding px-2 text-xs font-medium text-primary-foreground"
          >
            Primary
          </span>
          <Switch
            checked
            readOnly
            aria-label={`${theme.label} ${mode} sample`}
            tabIndex={-1}
            size="sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
        {TOKEN_SWATCHES.map((swatch) => {
          const isMuted = swatch.label === "Muted"
          const isDanger = swatch.label === "Danger"
          const isSidebar = swatch.label === "Sidebar"
          const cell = (
            <div
              key={swatch.label}
              className={cn(
                "flex h-8 min-w-0 flex-col items-center justify-center overflow-hidden rounded border px-1 text-xs font-medium",
                isSidebar && mode === "light"
                  ? "border-sidebar-border"
                  : isDanger
                    ? "border-danger-edge"
                    : "border-border"
              )}
              style={{ backgroundColor: swatch.bg, color: swatch.fg }}
              title={`${theme.label} ${mode} ${swatch.label}`}
            >
              <span className="max-w-full truncate">{swatch.label}</span>
            </div>
          )
          // Card-calibrated Muted and Danger sit on a card wrapper so they reflect card fills.
          return isMuted || isDanger ? (
            <div key={swatch.label} className="min-w-0 rounded bg-card">
              {cell}
            </div>
          ) : (
            cell
          )
        })}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-card p-2 ring-1 ring-card-edge">
        <div className="flex items-center gap-1" aria-label="Chart palette">
          {CHART_SWATCHES.map((token) => (
            <span
              key={token}
              className="h-2.5 w-5 rounded-xs ring-1 ring-swatch-line"
              style={{ backgroundColor: `var(${token})` }}
              title={token}
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <StatusBadge look={statusOf(SAMPLE_STATUS, "ok")} />
          <StatusBadge look={statusOf(SAMPLE_STATUS, "info")} />
          <StatusBadge look={statusOf(SAMPLE_STATUS, "warn")} />
          <StatusBadge look={statusOf(SAMPLE_STATUS, "danger")} />
        </div>
      </div>
    </div>
  )
})

const ThemeCard = memo(function ThemeCard({
  theme,
  active,
  onApply,
}: {
  theme: ThemeMeta
  active: boolean
  onApply: (id: ThemeMeta["id"]) => void
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 surface p-(--surface-pad) transition-colors [contain-intrinsic-size:auto_260px] [content-visibility:auto]",
        active && "outline-2 outline-offset-2 outline-foreground"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading text-sm font-semibold">
              {theme.label}
            </h3>
            <span
              translate="no"
              className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground"
            >
              data-theme=&quot;{theme.id}&quot;
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{theme.description}</p>
        </div>
        <Button
          type="button"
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
        {MODES.map((mode) => (
          <ThemePreviewStrip key={mode.id} theme={theme} mode={mode.id} />
        ))}
      </div>
    </div>
  )
})

export function ThemeMatrix() {
  const { colorTheme, setColorTheme } = useColorTheme()

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {THEMES.map((theme) => (
        <ThemeCard
          key={theme.id}
          theme={theme}
          active={colorTheme === theme.id}
          onApply={setColorTheme}
        />
      ))}
    </div>
  )
}
