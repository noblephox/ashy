"use client"

import { useEffect, useId, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { CalendarIcon } from "lucide-react"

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
import {
  dayToFocus,
  formatDay,
  parseDay,
} from "@/components/kit/date-field-days"

function CalendarSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex h-[369px] w-[276px] flex-col justify-between"
    >
      <div className="flex flex-col gap-3 p-3">
        <div className="flex h-9 items-center justify-between gap-2">
          <Skeleton className="size-8 rounded-md" />
          <Skeleton className="h-7 w-32 rounded-md" />
          <Skeleton className="size-8 rounded-md" />
        </div>
        <div className="grid grid-cols-7 gap-x-0 gap-y-1">
          {Array.from({ length: 42 }, (_, i) => (
            <Skeleton key={i} className="size-9 rounded-md" />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-border/60 px-3 py-2">
        <Skeleton className="h-6 w-12 rounded-md" />
        <Skeleton className="h-6 w-12 rounded-md" />
      </div>
    </div>
  )
}

const loadCalendar = () => import("./date-field-calendar")
/**
 * react-day-picker (~30 kB gzipped) loads on demand: when the browser is
 * idle after a DateField mounts, or on hover / focus of its trigger.
 * Fixed-size loading fallback prevents the popover from mounting at 0×0 and
 * jumping/flipping mid-entrance.
 */
const DayCalendar = dynamic(loadCalendar, {
  ssr: false,
  loading: CalendarSkeleton,
})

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
 * THE date picker (docs/DESIGN_GUIDELINES.md §6 Dropdowns): an `h-8` outline trigger with the
 * day ("5 Dec 2026") that opens the shared Calendar in a popover. Never an
 * `<input type="date">` (its picker is the OS's). Values are UTC calendar
 * days, `"YYYY-MM-DD"` (the same string the old date input used), `""` = none.
 */
export function DateField({
  id,
  value,
  onChange,
  min,
  max,
  placeholder = "Pick a day",
  today,
  clearable = true,
  required = false,
  size = "default",
  "aria-label": ariaLabel,
  labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  className,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  /** Earliest pickable day, `"YYYY-MM-DD"`. */
  min?: string
  max?: string
  placeholder?: string
  /** The day marked as today, `"YYYY-MM-DD"` (the server's `now`, never the browser's guess); default browser local today. */
  today?: string
  /** Show the Clear footer action (default true; hidden when false or `required`). */
  clearable?: boolean
  required?: boolean
  size?: "default" | "sm"
  "aria-label"?: string
  labelledBy?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [collisionPadding, setCollisionPadding] = useState<
    number | { top: number; right: number; bottom: number; left: number }
  >(8)
  const popup = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const idle =
      window.requestIdleCallback ??
      ((run: () => void) => window.setTimeout(run, 1500))
    const handle = idle(() => void loadCalendar())
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle)
  }, [])
  const selected = useMemo(() => parseDay(value), [value])
  const from = useMemo(() => parseDay(min), [min])
  const to = useMemo(() => parseDay(max), [max])
  const todayParsed = useMemo(() => parseDay(today), [today])
  const todayDate = useMemo(() => {
    if (todayParsed) return todayParsed
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  }, [todayParsed])
  const todayDisabled = Boolean(
    (from && todayDate < from) || (to && todayDate > to)
  )
  const disabled = useMemo(
    () => [
      ...(from ? [{ before: from }] : []),
      ...(to ? [{ after: to }] : []),
    ],
    [from, to]
  )
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          const pad = formBarPadding()
          setCollisionPadding((prev) =>
            typeof prev === "object" && prev.bottom === pad.bottom ? prev : pad
          )
        }
        setOpen(next)
      }}
    >
      <PopoverTrigger
        render={
          <Button
            id={id}
            variant="outline"
            size={size}
            aria-label={
              ariaLabel
                ? `${ariaLabel}: ${value ? longDay(value) : "none"}`
                : undefined
            }
            aria-labelledby={labelledBy}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            onPointerEnter={() => void loadCalendar()}
            onFocus={() => void loadCalendar()}
            className={cn(
              "justify-start text-base font-normal tabular-nums md:text-sm",
              !value && "text-muted-foreground",
              className
            )}
          />
        }
      >
        <CalendarIcon data-icon="inline-start" aria-hidden="true" />
        <span className="truncate">{value ? longDay(value) : placeholder}</span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        // Never under the sticky save bar (it flips above the field).
        collisionPadding={collisionPadding}
        className="w-auto p-0"
        ref={popup}
        // Opens on the picked day (or today), not on "Previous month".
        initialFocus={() => dayToFocus(popup.current)}
      >
        <DayCalendar
          popup={popup}
          selected={selected}
          defaultMonth={selected ?? from ?? todayDate}
          startMonth={from}
          endMonth={to}
          disabled={disabled}
          today={todayDate}
          todayDate={todayDate}
          todayDisabled={todayDisabled}
          clearable={clearable && !required}
          onSelect={(date: Date | undefined) => {
            if (!date) return
            onChange(formatDay(date))
            setOpen(false)
          }}
          onClear={() => {
            onChange("")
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
  /** The time a freshly picked day gets. */
  defaultTime?: string
  size?: "default" | "sm"
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  title?: string
  className?: string
}) {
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
          size={size}
          aria-label={`${label} day`}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          placeholder="Day"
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
          className="w-36"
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
            if (TIME.test(text) && day) {
              setDraft(null)
              setTimeError(false)
              onChange(`${day}T${text}`)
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
