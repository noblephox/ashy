"use client"

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from "react"
import dynamic from "next/dynamic"
import { CalendarIcon, XIcon } from "lucide-react"

import {
  clampDate,
  dayToFocus,
  defaultSinglePresets,
  formatDay,
  isDateOutOfBounds,
  parseDay,
  resolveDateBounds,
  type DateDirection,
  type SingleDatePreset,
} from "@/components/kit/date-field-days"
import { formBarPadding } from "@/components/kit/form-bar"
import { useNow } from "@/components/kit/panel-context"
import type UnifiedDateCalendarType from "@/components/kit/unified-date-calendar"
import type { CalendarQuickAction } from "@/components/kit/unified-date-calendar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { kitConfig } from "@/kit.config"
import { cn } from "@/lib/utils"

export type { DateDirection, SingleDatePreset }

export function UnifiedCalendarSkeleton() {
  return (
    <div aria-busy="true" className="flex h-[338px] w-[410px] flex-row">
      <div className="flex w-[116px] shrink-0 flex-col justify-between border-r border-border p-2">
        <div className="flex flex-col gap-1">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-7 w-full rounded-md" />
          ))}
        </div>
        <div className="flex flex-col gap-1 border-t border-border pt-2">
          <Skeleton className="h-7 w-full rounded-md" />
          <Skeleton className="h-7 w-full rounded-md" />
          <Skeleton className="h-7 w-full rounded-md" />
        </div>
      </div>
      <div className="flex w-[294px] flex-col gap-3 p-3">
        <div className="flex h-8 items-center justify-between gap-2">
          <div className="flex gap-0.5">
            <Skeleton className="size-7 rounded-md" />
            <Skeleton className="size-7 rounded-md" />
          </div>
          <Skeleton className="h-5 w-28 rounded-md" />
          <div className="flex gap-0.5">
            <Skeleton className="size-7 rounded-md" />
            <Skeleton className="size-7 rounded-md" />
          </div>
        </div>
        <div className="flex flex-col">
          <div className="mb-1.5 grid grid-cols-7 gap-x-[3px] border-b border-border pb-1.5">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="mx-auto h-5 w-7 rounded-sm" />
            ))}
          </div>
          <div className="grid grid-cols-7 gap-x-[3px] gap-y-1">
            {Array.from({ length: 42 }, (_, i) => (
              <Skeleton key={i} className="size-9 rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

let loadedCalendar: ComponentType<
  React.ComponentProps<typeof UnifiedDateCalendarType>
> | null = null

export const loadUnifiedCalendar = () =>
  import("./unified-date-calendar").then((mod) => {
    loadedCalendar = mod.default
    return mod
  })

export function getLoadedUnifiedCalendar() {
  return loadedCalendar
}

/**
 * react-day-picker (~30 kB gzipped) loads on demand: when the browser is
 * idle after a DateField mounts, or on hover / focus of its trigger.
 */
export const DynamicUnifiedCalendar = dynamic(loadUnifiedCalendar, {
  ssr: false,
  loading: UnifiedCalendarSkeleton,
})

/** Renders the preloaded calendar synchronously when available, else dynamic with fixed skeleton. */
export function LazyUnifiedCalendar(
  props: React.ComponentProps<typeof UnifiedDateCalendarType>
) {
  const Panel = loadedCalendar ?? DynamicUnifiedCalendar
  return <Panel {...props} />
}

const noop = () => () => {}
function localTodayIso(): string {
  const now = new Date()
  return formatDay(new Date(now.getFullYear(), now.getMonth(), now.getDate()))
}

/** "Dec 5, 2026" (in the panel's locale): never the ambiguous 05/12 an OS date input shows. */
function longDay(value: string): string {
  const date = parseDay(value)
  return date
    ? date.toLocaleDateString(kitConfig.numbers.locale || "en-US", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : ""
}

/**
 * THE single-date picker (docs/DESIGN_GUIDELINES.md §5): a fixed-width `h-8`
 * outline trigger with the calendar icon on the left and right-aligned date
 * ("Nov 18, 2026") that opens the shared single-month `UnifiedDateCalendar`
 * with a left quick-action + `Apply` / `Clear` / `Cancel` sidemenu.
 *
 * Clicking days or quick actions stages a draft inside the popover; `Apply`
 * commits it, `Clear` clears the draft, and `Cancel` / `Esc` / outside click
 * discards any uncommitted changes.
 */
export function DateField({
  id,
  value,
  defaultValue,
  onChange,
  placeholder = "Pick a date",
  clearable = false,
  allowClear = true,
  disabled: isDisabled = false,
  direction = "any",
  presets,
  min,
  max,
  today,
  size = "default",
  "aria-label": ariaLabel,
  labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  className,
}: {
  id?: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  placeholder?: string
  /** Optional inline clear (`×`) on the trigger itself (Clear is also in the left rail). */
  clearable?: boolean
  /** Show the `Clear` button inside the left sidemenu rail (default `true`). */
  allowClear?: boolean
  disabled?: boolean
  /** Restrict selectable days to past (`<= today`), future (`>= today`), or any. */
  direction?: DateDirection
  /** Override the left-rail quick actions. */
  presets?: readonly SingleDatePreset[]
  /** Earliest pickable day, `"YYYY-MM-DD"`. */
  min?: string
  /** Latest pickable day, `"YYYY-MM-DD"`. */
  max?: string
  /** The day marked as today (and default when uncontrolled), `"YYYY-MM-DD"`. */
  today?: string
  size?: "default" | "sm"
  "aria-label"?: string
  labelledBy?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Date | undefined>(undefined)
  const [collisionPadding, setCollisionPadding] = useState<{
    top: number
    right: number
    bottom: number
    left: number
  }>({ top: 8, right: 8, bottom: 8, left: 8 })
  const popup = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelNow = useNow()
  const clientToday = useSyncExternalStore(noop, localTodayIso, () => "")

  useEffect(() => {
    const idle =
      window.requestIdleCallback ??
      ((run: () => void) => window.setTimeout(run, 1500))
    const handle = idle(() => void loadUnifiedCalendar())
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle)
  }, [])

  const todayIso =
    today ?? (panelNow ? panelNow.slice(0, 10) : clientToday)
  const todayDate = useMemo(() => {
    const parsed = parseDay(todayIso)
    if (parsed) return parsed
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  }, [todayIso])

  const { minDate, maxDate } = useMemo(
    () => resolveDateBounds({ min, max, direction, todayDate }),
    [min, max, direction, todayDate]
  )
  const clampedTodayDate = useMemo(
    () => clampDate(todayDate, minDate, maxDate),
    [todayDate, minDate, maxDate]
  )
  const clampedTodayIso = formatDay(clampedTodayDate)

  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(
    defaultValue
  )
  const isControlled = value !== undefined
  const activeValue = isControlled
    ? value
    : (uncontrolledValue ?? clampedTodayIso)

  const committedDate = useMemo(() => parseDay(activeValue), [activeValue])

  const disabled = useMemo(
    () => [
      ...(minDate ? [{ before: minDate }] : []),
      ...(maxDate ? [{ after: maxDate }] : []),
    ],
    [minDate, maxDate]
  )

  const commit = (nextIso: string) => {
    if (!isControlled) setUncontrolledValue(nextIso)
    onChange?.(nextIso)
  }

  const resolvedPresets = useMemo<CalendarQuickAction[]>(() => {
    const source = presets ?? defaultSinglePresets(direction)
    const draftIso = draft ? formatDay(draft) : ""
    return source.map((preset) => {
      const target = preset.date(todayDate)
      const outOfBounds = isDateOutOfBounds(target, minDate, maxDate)
      return {
        label: preset.label,
        active: !outOfBounds && draftIso === formatDay(target),
        disabled: outOfBounds,
        focusMonth: target,
        onSelect: () => setDraft(target),
      }
    })
  }, [presets, direction, todayDate, minDate, maxDate, draft])

  const display = activeValue ? longDay(activeValue) : ""
  const showTriggerClear = clearable && Boolean(activeValue) && !isDisabled

  const triggerEl = (
    <PopoverTrigger
      render={
        <Button
          ref={triggerRef}
          id={id}
          variant="outline"
          size={size}
          disabled={isDisabled}
          data-active={display ? "true" : undefined}
          aria-label={
            ariaLabel ? `${ariaLabel}: ${display || placeholder}` : undefined
          }
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onPointerEnter={() => void loadUnifiedCalendar()}
          onFocus={() => void loadUnifiedCalendar()}
          className={cn(
            clearable ? "w-full min-w-0" : "w-auto",
            showTriggerClear && "pr-8",
            "justify-between gap-2 text-sm font-normal tabular-nums",
            display &&
              "border-foreground/30 bg-muted/60 font-medium text-foreground dark:border-foreground/30 dark:bg-input/55",
            !clearable && className
          )}
        />
      }
    >
      <CalendarIcon data-icon="inline-start" aria-hidden="true" />
      <span
        className={cn(
          "truncate text-right",
          !display && "text-muted-foreground"
        )}
      >
        {display || placeholder}
      </span>
    </PopoverTrigger>
  )

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next && isDisabled) return
        if (next) {
          setDraft(committedDate)
          const pad = formBarPadding()
          setCollisionPadding((prev) =>
            prev.bottom === pad.bottom ? prev : pad
          )
        } else {
          setDraft(committedDate)
        }
        setOpen(next)
      }}
    >
      {clearable ? (
        <div
          data-slot="date-field"
          className={cn("relative inline-flex w-auto items-center", className)}
        >
          {triggerEl}
          {showTriggerClear ? (
            <button
              type="button"
              aria-label={ariaLabel ? `Clear ${ariaLabel}` : "Clear date"}
              onClick={() => {
                setDraft(undefined)
                commit("")
                triggerRef.current?.focus()
              }}
              className="absolute right-1 inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : (
        triggerEl
      )}
      <PopoverContent
        align="start"
        collisionPadding={collisionPadding}
        className="w-auto rounded-[10px] p-0 transition-[opacity,translate] will-change-[opacity,translate] data-starting-style:scale-100 data-ending-style:scale-100"
        ref={popup}
        initialFocus={() => dayToFocus(popup.current)}
      >
        <LazyUnifiedCalendar
          mode="single"
          popup={popup}
          selected={draft}
          defaultMonth={committedDate ?? clampedTodayDate}
          startMonth={minDate}
          endMonth={maxDate}
          disabled={disabled}
          today={todayDate}
          presets={resolvedPresets}
          canApply={Boolean(draft) || allowClear}
          canClear={allowClear}
          onSelectDay={(date) => {
            if (date) setDraft(date)
          }}
          onApply={() => {
            commit(draft ? formatDay(draft) : "")
            setOpen(false)
          }}
          onClear={() => setDraft(undefined)}
          onCancel={() => {
            setDraft(committedDate)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** 24-hour "HH:MM". */
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/

/**
 * A UTC day + time: `DateField` and a 5-character `HH:MM` text input, one
 * row, both the same height. Value `"YYYY-MM-DDTHH:MM"`, `""` = none.
 */
export function DateTimeField({
  id,
  value,
  onChange,
  label,
  direction = "any",
  min,
  max,
  today,
  defaultTime = "00:00",
  size = "default",
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  title,
  className,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  /** Accessible name of the pair ("From (UTC)"). */
  label: string
  direction?: DateDirection
  min?: string
  max?: string
  /** Optional today override (`"YYYY-MM-DD"`). */
  today?: string
  /** The time a freshly picked day gets. */
  defaultTime?: string
  size?: "default" | "sm"
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  title?: string
  className?: string
}) {
  const panelNow = useNow()
  const clientToday = useSyncExternalStore(noop, localTodayIso, () => "")
  const todayIso = today ?? (panelNow ? panelNow.slice(0, 10) : clientToday)
  const day = value.slice(0, 10)
  const time = value.length >= 16 ? value.slice(11, 16) : ""
  const [draft, setDraft] = useState<string | null>(null)
  const [timeError, setTimeError] = useState(false)
  const errorId = useId()
  const timeDescribedBy =
    [describedBy, timeError ? errorId : null].filter(Boolean).join(" ") ||
    undefined
  return (
    <div className={cn("grid min-w-0 gap-1", className)}>
      <div
        role="group"
        aria-label={label}
        title={title}
        className="flex min-w-0 items-center gap-1"
      >
        <DateField
          id={id}
          value={day}
          direction={direction}
          min={min}
          max={max}
          today={today}
          size={size}
          aria-label={`${label} day`}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onChange={(next) => {
            if (!next) {
              setDraft(null)
              setTimeError(false)
              onChange("")
              return
            }
            const pickedTime =
              draft !== null && TIME.test(draft) ? draft : time || defaultTime
            if (draft !== null && TIME.test(draft)) {
              setDraft(null)
              setTimeError(false)
            }
            onChange(`${next}T${pickedTime}`)
          }}
        />
        <Input
          aria-label={`${label} time, HH:MM`}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          maxLength={5}
          placeholder="HH:MM"
          value={draft ?? time}
          aria-describedby={timeDescribedBy}
          aria-invalid={invalid || timeError || undefined}
          onChange={(event) => {
            const text = event.target.value
            setDraft(text)
            const targetDay = day || todayIso
            if (TIME.test(text) && targetDay) {
              setDraft(null)
              setTimeError(false)
              onChange(`${targetDay}T${text}`)
            } else if (timeError && TIME.test(text)) setTimeError(false)
          }}
          onBlur={() => {
            if (draft === null || draft === "") {
              setDraft(null)
              setTimeError(false)
            } else if (!TIME.test(draft)) setTimeError(true)
            else if (day) setDraft(null)
          }}
          className={cn(
            "w-20 shrink-0 px-2 tabular-nums",
            size === "sm" ? "h-7" : "h-8"
          )}
        />
      </div>
      {timeError ? (
        <p id={errorId} className="text-xs text-danger-fg">
          A time from 00:00 to 23:59; {time || defaultTime} is still set.
        </p>
      ) : null}
    </div>
  )
}
