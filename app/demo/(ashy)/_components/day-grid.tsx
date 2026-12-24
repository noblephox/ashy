import type { DayHealthCell } from "@/app/demo/_lib/fleet-types"
import { LEVELS } from "@/app/demo/_lib/levels"
import { Skeleton } from "@/components/ui/skeleton"
import {
  CHART_TONE_BG,
  ChartCard,
  ChartMarkIcon,
  KEY_MARK_SIGNED,
} from "@/components/widgets/chart-card"
import { cn } from "@/lib/utils"

/*
 * What the 30-day calendar (`DayStrip`) and its loading card both draw, so the
 * card is as high before its days are there, on every width, mouse or touch.
 */

// A day cell is a chart mark: the chart tones, not the status dots'.
export const DAY_TONE: Record<DayHealthCell["status"], string> = {
  ok: CHART_TONE_BG.ok,
  warn: CHART_TONE_BG.warn,
  danger: CHART_TONE_BG.danger,
  none: "bg-track",
}

export const DAY_LABEL: Record<DayHealthCell["status"], string> = {
  ok: LEVELS.ok.label,
  warn: LEVELS.warn.label,
  danger: LEVELS.danger.label,
  none: "No data",
}

export const DAY_STRIP = "@container grid min-w-0 gap-2.5"

export const DAY_GRID =
  "grid grid-cols-6 gap-1.5 @[34rem]:grid-cols-10 @[52rem]:grid-cols-[repeat(15,minmax(0,1fr))] @[68rem]:grid-cols-[repeat(30,minmax(0,1fr))] @[68rem]:gap-1"

export const DAY_CELL = "h-8 w-full rounded-sm pointer-coarse:h-10"

/** The line under the days: the first date, what the colours mean, the last. */
export function DayKey({
  first,
  last,
  statuses,
  className,
}: {
  first: string
  last: string
  statuses: readonly DayHealthCell["status"][]
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground",
        className
      )}
    >
      <span className="tabular-nums">{first}</span>
      <div className="order-last flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:order-none sm:w-auto">
        {statuses.map((status) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span className={cn(KEY_MARK_SIGNED, DAY_TONE[status])} aria-hidden>
              {status === "none" ? null : <ChartMarkIcon tone={status} />}
            </span>
            {DAY_LABEL[status]}
          </span>
        ))}
      </div>
      <span className="tabular-nums">{last}</span>
    </div>
  )
}

/** The calendar's card while its days load: its own grid with blank days. */
export function LoadingDayCard() {
  return (
    <ChartCard title="30-day health calendar">
      <div className={DAY_STRIP}>
        <div className={DAY_GRID}>
          {Array.from({ length: 30 }, (_, i) => (
            <Skeleton key={i} className={DAY_CELL} />
          ))}
        </div>
        {/* Unseen: it keeps the line's room, wrapped as the real one wraps. */}
        <DayKey
          first="Aug 24"
          last="Sep 22"
          statuses={["ok", "warn", "danger"]}
          className="invisible"
        />
      </div>
    </ChartCard>
  )
}
