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
import { formBarPadding } from "@/components/kit/form-bar"
import { useNow } from "@/components/kit/panel-context"
import {
  dayToFocus,
  formatDay,
  parseDay,
} from "@/components/kit/date-field-days"
import type DateFieldCalendarType from "@/components/kit/date-field-calendar"

function CalendarSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex h-[378px] w-[294px] flex-col justify-between"
    >
      <div className="flex flex-col gap-3 p-3">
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
      <div className="flex items-center justify-between gap-1 border-t border-border px-3 py-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-6 w-10 rounded-md" />
        ))}
      </div>
    </div>
  )
}

let loadedCalendar: ComponentType<
  React.ComponentProps<typeof DateFieldCalendarType>
> | null = null

const loadCalendar = () =>
  import("./date-field-calendar").then((mod) => {
    loadedCalendar = mod.default
    return mod
  })

/**
 * react-day-picker (~30 kB gzipped) loads on demand: when the browser is
 * idle after a DateField mounts, or on hover / focus of its trigger.
 * Once preloaded into `loadedCalendar`, DateField renders it synchronously on
 * frame 0 with zero async skeleton swap; otherwise the fixed-size skeleton
 * matches the exact mounted calendar dimensions.
 */
const DynamicDayCalendar = dynamic(loadCalendar, {
  ssr: false,
  loading: CalendarSkeleton,
})

const noop = () => () => {}
function localTodayIso(): string {
  const now = new Date()
  return formatDay(new Date(now.getFullYear(), now.getMonth(), now.getDate()))
}

function clampIso(iso: string, min?: string, max?: string): string {
  if (!iso) return ""
  if (min && iso < min) return min
  if (max && iso > max) return max
  return iso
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
 * THE date picker (docs/DESIGN_GUIDELINES.md §5): a fixed-width `h-8` outline
 * trigger with the calendar icon on the left and the right-aligned date
 * ("Nov 18, 2026") that opens the shared Calendar in a popover.
 *
 * When controlled (`value` passed), `""` honestly displays `placeholder` until
 * a day is picked; when uncontrolled (`value` omitted), defaults to `defaultValue`
 * or `today` (clamped to `[min, max]`). No Clear/Set buttons — only quick
 * relative jumps (`-7d`, `-1d`, `Today`, `+1d`, `+7d`).
 */
export function DateField({
  id,
  value,
  defaultValue,
  onChange,
  placeholder = "Pick a date",
  clearable = false,
  disabled: isDisabled = false,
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
  /** Show an accessible inline clear button (`×`) when a date is set. */
  clearable?: boolean
  disabled?: boolean
  /** Earliest pickable day, `"YYYY-MM-DD"`. */
  min?: string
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
    const handle = idle(() => void loadCalendar())
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle)
  }, [])

  const todayIso =
    today ?? (panelNow ? panelNow.slice(0, 10) : clientToday)
  const clampedTodayIso = clampIso(todayIso, min, max)
  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(
    defaultValue
  )
  const isControlled = value !== undefined
  const activeValue = isControlled
    ? value
    : (uncontrolledValue ?? clampedTodayIso)

  const selected = useMemo(() => parseDay(activeValue), [activeValue])
  const from = useMemo(() => parseDay(min), [min])
  const to = useMemo(() => parseDay(max), [max])
  const todayDate = useMemo(() => {
    const parsed = parseDay(todayIso)
    if (parsed) return parsed
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  }, [todayIso])
  const clampedTodayDate = useMemo(
    () => parseDay(clampedTodayIso) ?? todayDate,
    [clampedTodayIso, todayDate]
  )

  const disabled = useMemo(
    () => [
      ...(from ? [{ before: from }] : []),
      ...(to ? [{ after: to }] : []),
    ],
    [from, to]
  )

  const display = activeValue ? longDay(activeValue) : ""
  const showClear = clearable && Boolean(activeValue) && !isDisabled
  const CalendarPanel = loadedCalendar ?? DynamicDayCalendar

  const triggerEl = (
    <PopoverTrigger
      render={
        <Button
          ref={triggerRef}
          id={id}
          variant="outline"
          size={size}
          disabled={isDisabled}
          aria-label={
            ariaLabel ? `${ariaLabel}: ${display || placeholder}` : undefined
          }
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onPointerEnter={() => void loadCalendar()}
          onFocus={() => void loadCalendar()}
          className={cn(
            clearable ? "w-full min-w-0" : "w-36 min-w-36",
            showClear && "pr-8",
            "justify-between text-sm font-normal tabular-nums",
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
          const pad = formBarPadding()
          setCollisionPadding((prev) =>
            prev.bottom === pad.bottom ? prev : pad
          )
        }
        setOpen(next)
      }}
    >
      {clearable ? (
        <div
          data-slot="date-field"
          className={cn(
            "relative inline-flex w-40 min-w-40 items-center",
            className
          )}
        >
          {triggerEl}
          {showClear ? (
            <button
              type="button"
              aria-label={ariaLabel ? `Clear ${ariaLabel}` : "Clear date"}
              onClick={() => {
                if (!isControlled) setUncontrolledValue("")
                onChange?.("")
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
        // Never under the sticky save bar (it flips above the field).
        collisionPadding={collisionPadding}
        // Keep the 42-cell calendar grid at 1:1 pixel scale (opacity + 4px glide
        // only, no scale-95) so tabular digits and 1px hairlines never shimmer
        // or snap on the final frame of the entrance transition.
        className="w-auto rounded-[10px] p-0 transition-[opacity,translate] will-change-[opacity,translate] data-starting-style:scale-100 data-ending-style:scale-100"
        ref={popup}
        // Opens on the picked day (or today), not on navigation arrows.
        initialFocus={() => dayToFocus(popup.current)}
      >
        <CalendarPanel
          popup={popup}
          selected={selected}
          defaultMonth={selected ?? clampedTodayDate}
          startMonth={from}
          endMonth={to}
          disabled={disabled}
          today={todayDate}
          todayDate={todayDate}
          minDate={from}
          maxDate={to}
          onSelect={(date: Date | undefined) => {
            if (!date) return
            const iso = formatDay(date)
            if (!isControlled) setUncontrolledValue(iso)
            onChange?.(iso)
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
 * row, both the same height. Value `"YYYY-MM-DDTHH:MM"` (the old
 * datetime-local format), `""` = none. An unfinished time keeps the last
 * valid value until it parses; leaving the field with a time that doesn't
 * parse ("25:61") keeps the text and says so under the row.
 */
export function DateTimeField({
  id,
  value,
  onChange,
  label,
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
  /** A time that doesn't parse, after the reader left the field. */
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
          today={today}
          size={size}
          aria-label={`${label} day`}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onChange={(next) => {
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
            // Empty: back to the value. Anything else that doesn't parse stays
            // as typed, with the reason, instead of silently reverting. A valid
            // time typed before a day is picked stays in `draft` until a day is chosen.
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
