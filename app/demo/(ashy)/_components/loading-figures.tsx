import { Stat, StatGrid } from "@/components/kit/stat"
import { Skeleton } from "@/components/ui/skeleton"
import { KpiStrip, KpiStripItem } from "@/components/widgets/kpi-strip"
import { cn } from "@/lib/utils"

/** Holds a caption's line while its text loads. */
export const BLANK_LINE = " "

export type LoadingFigure = {
  label: string
  /** What the cell says as a rule: it is not shown, it only takes the room,
   *  so a note that drops under its figure on a phone does so here too. */
  value: React.ReactNode
  note?: string
}

/** A bar as wide and as tall as the text it stands in for, or as the `chip`
 *  round it, which gets a chip's room under the label. */
export function LoadingText({
  chip = false,
  children,
}: {
  chip?: boolean
  children: React.ReactNode
}) {
  return (
    <span
      data-boxed={chip ? "" : undefined}
      className={cn("relative inline-block", chip && "px-5")}
    >
      <span className="invisible tabular-nums">{children}</span>
      <Skeleton
        className={cn("absolute inset-x-0", chip ? "inset-y-0" : "inset-y-1")}
      />
    </span>
  )
}

/** A caption's room, wrapped as the real one wraps. */
export const blank = (note: string | undefined) =>
  note ? <span className="invisible">{note}</span> : undefined

/** A strip waiting for its figures: a KpiStrip, or a StatGrid (`stats`). */
export function LoadingFigures({
  figures,
  stats = false,
}: {
  figures: readonly LoadingFigure[]
  stats?: boolean
}) {
  if (stats)
    return (
      <StatGrid>
        {figures.map(({ label, value, note }) => (
          <Stat
            key={label}
            label={label}
            value={<LoadingText>{value}</LoadingText>}
            hint={blank(note)}
          />
        ))}
      </StatGrid>
    )
  return (
    <KpiStrip>
      {figures.map(({ label, value, note }) => (
        <KpiStripItem
          key={label}
          label={label}
          value={<LoadingText>{value}</LoadingText>}
          period={blank(note)}
        />
      ))}
    </KpiStrip>
  )
}
