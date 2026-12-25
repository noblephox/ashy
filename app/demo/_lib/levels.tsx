import { WrenchIcon } from "lucide-react"

import { FIGURE_TONE, toneWord } from "@/components/kit/stat"
import { defineStatuses, statusOptions } from "@/components/kit/status-badge"
import { CHART_TONE } from "@/components/widgets/chart-card"
import { decimal } from "@/lib/format"

/**
 * The demo's one vocabulary for how bad something is. The thing is called
 * Level; its words, tones and icons come from here for every badge, filter,
 * legend, chart and feed, so a red badge never reads "Critical" on one page
 * and "Error" on the next.
 *
 * The APIs spell the red level two ways (`critical`, `danger`); both read
 * "Critical" here, so the URLs and payloads need not change.
 *
 *   <StatusBadge look={statusOf(LEVELS, row.level)} />
 *   options={levelOptions(["critical", "warn", "ok"], counts)}
 *   label={LEVELS.ok.label}  color={levelColor("ok")}
 */
export const LEVELS = defineStatuses({
  ok: { label: "Normal", tone: "ok" },
  info: { label: "Info", tone: "info" },
  warn: { label: "Warning", tone: "warn" },
  critical: { label: "Critical", tone: "danger" },
  danger: { label: "Critical", tone: "danger" },
  pending: { label: "Pending", tone: "neutral" },
})

export type LevelKey = keyof typeof LEVELS

/** The four levels of an event (`severity` in the payloads), mildest first:
 *  the order of a legend or a chart's parts. */
export const EVENT_LEVELS = ["ok", "info", "warn", "danger"] as const

/** The same, worst first: the order of a filter's options. */
export const EVENT_LEVELS_WORST_FIRST = [
  "danger",
  "warn",
  "info",
  "ok",
] as const

const LEVEL_RANK: Record<LevelKey, number> = {
  critical: 0,
  danger: 0,
  warn: 1,
  info: 2,
  ok: 3,
  pending: 4,
}

/** Severity rank for sorting (worst first: Critical, Warning, Info, Normal, Pending). */
export function levelRank(level: LevelKey): number {
  return LEVEL_RANK[level]
}

/** A level's colour in a chart (the same in every theme). */
export function levelColor(level: LevelKey): string {
  const { tone } = LEVELS[level]
  return tone === "neutral" ? "var(--chart-2)" : CHART_TONE[tone]
}

/** A level filter's options (`MultiSelect`): the badge's icon and the word,
 *  with counts when the API has them. */
export function levelOptions<K extends LevelKey>(
  levels: readonly K[],
  counts?: Partial<Record<K, number>>
) {
  return statusOptions<LevelKey>(LEVELS, levels, counts)
}

/**
 * One vocabulary for workspace/engine runtime health across topbar chip,
 * Overview, and System strips.
 */
export const RUNTIME_STATUS_MAP = defineStatuses({
  healthy: { tone: "ok", label: "Healthy" },
  degraded: { tone: "warn", label: "Degraded" },
  // Neutral: someone did it on purpose.
  maintenance: { tone: "neutral", label: "Maintenance", icon: WrenchIcon },
})

export type RuntimeStatusKey = keyof typeof RUNTIME_STATUS_MAP

export function runtimeState(runtime: {
  maintenanceMode: boolean
  failed: number
  degraded: number
}): RuntimeStatusKey {
  if (runtime.maintenanceMode) return "maintenance"
  if (runtime.failed > 0 || runtime.degraded > 0) return "degraded"
  return "healthy"
}

/**
 * A health figure's level: below 85% Critical, below 95% Warning, else
 * Normal. The one rule for every health number (facts, stats, rows, tables),
 * so the same figure has the same colour on every page.
 */
export function healthLevel(pct: number): "critical" | "warn" | "ok" {
  if (pct < 85) return "critical"
  if (pct < 95) return "warn"
  return "ok"
}

/** A health figure's text tone (`Facts`/`Stat` `tone`), from the level's
 *  tone in `LEVELS`; Normal stays plain (grey for healthy). */
export function healthTone(pct: number): "danger" | "warn" | "default" {
  const { tone } = LEVELS[healthLevel(pct)]
  return tone === "danger" || tone === "warn" ? tone : "default"
}

/** A health figure outside `Facts`/`Stat`: "89.1%" in its level's colour, the level read out. */
export function healthFigure(pct: number) {
  const tone = healthTone(pct)
  return (
    <span className={FIGURE_TONE[tone]}>
      {decimal(pct, 1)}%{toneWord(tone)}
    </span>
  )
}

/** An incident count's tone, from the group's worst stream. */
export function incidentTone(group: {
  openIncidents: number
  criticalIncidents: number
}): "danger" | "warn" | "muted" {
  if (group.criticalIncidents > 0) return "danger"
  return group.openIncidents > 0 ? "warn" : "muted"
}

/** From how many percent a load or an error rate is worth a look: the one set for meters and figures. */
export const LOAD_WARN = {
  cpu: 75,
  memory: 80,
  queue: 75,
  errorRate: 2,
} as const

/** Such a figure's text tone (`KpiStripItem`/`Facts` `tone`), amber where its meter is. */
export function loadTone(pct: number, warnAt: number): "warn" | "default" {
  return pct >= warnAt ? "warn" : "default"
}
