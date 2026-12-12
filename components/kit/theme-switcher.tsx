"use client"

import * as React from "react"
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react"
import { useTheme } from "next-themes"

import {
  useColorTheme,
  withInstantThemeSwitch,
} from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  SEGMENTED_IDLE,
  SEGMENTED_PILL,
  SEGMENTED_SELECTED,
} from "@/components/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  BASE_FAMILIES,
  BASE_FAMILY_LABELS,
  BASE_FAMILY_PREVIEW,
  BASE_TINT_LABELS,
  BASE_TINTS,
  CONTRASTS,
  CONTRAST_CANVAS,
  CONTRAST_LABELS,
  DEFAULT_CONTRAST,
  INTENSITIES,
  INTENSITY_LABELS,
  LOOKS,
  MONO_BASE,
  atIntensity,
  findLook,
  getBaseMeta,
  getThemeMeta,
  modeText,
  type BaseFamilyId,
  type BaseTint,
  type Contrast,
  type LookMeta,
} from "@/lib/themes"
import { cn } from "@/lib/utils"

const MODES = [
  { id: "light", label: "Light", icon: SunIcon },
  { id: "dark", label: "Dark", icon: MoonIcon },
  { id: "system", label: "Device", icon: MonitorIcon },
] as const

const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
const SWATCH_FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring"
const CARD_FRAME = "overflow-clip rounded-lg border border-border/80"
const noopSubscribe = () => () => {}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect

type BaseGroupKey = "monochrome" | BaseFamilyId

type BaseGroup = {
  readonly key: BaseGroupKey
  readonly label: string
}

/** Neutral Monochrome first, then all 9 families in fixed hue-wheel order. */
const BASE_GROUPS: readonly BaseGroup[] = [
  { key: "monochrome", label: "Monochrome" },
  ...BASE_FAMILIES.map((family) => ({
    key: family,
    label: BASE_FAMILY_LABELS[family],
  })),
]

type PillRect = {
  left: number
  top: number
  width: number
  height: number
  animate: boolean
}

/**
 * Measures the active `[role="radio"][aria-checked="true"]` inside a segmented
 * track using layout-space offsets so pop-in scale transforms never skew the
 * sliding pill geometry.
 */
function useSlidingPill(
  trackRef: React.RefObject<HTMLDivElement | null>,
  activeKey: string | null
) {
  const [pill, setPill] = React.useState<PillRect | null>(null)
  const prevKey = React.useRef<string | null>(activeKey)

  const measureRef = React.useRef((shouldAnimate: boolean) => {
    const track = trackRef.current
    if (!track) return
    const active = track.querySelector<HTMLElement>(
      '[role="radio"][aria-checked="true"]'
    )
    if (!active) {
      setPill(null)
      return
    }
    const left = active.offsetLeft
    const top = active.offsetTop
    const width = active.offsetWidth
    const height = active.offsetHeight
    if (width === 0 || height === 0) return
    setPill((prev) => {
      if (
        prev &&
        Math.abs(prev.left - left) < 0.05 &&
        Math.abs(prev.top - top) < 0.05 &&
        Math.abs(prev.width - width) < 0.05 &&
        Math.abs(prev.height - height) < 0.05
      ) {
        return prev
      }
      return {
        left,
        top,
        width,
        height,
        animate: shouldAnimate && prev !== null,
      }
    })
  })

  useIsomorphicLayoutEffect(() => {
    const changed = prevKey.current !== activeKey
    prevKey.current = activeKey
    measureRef.current(changed)
  }, [activeKey])

  useIsomorphicLayoutEffect(() => {
    const track = trackRef.current
    if (!track || typeof ResizeObserver === "undefined") return
    const sync = () => measureRef.current(false)
    const observer = new ResizeObserver(sync)
    observer.observe(track)
    return () => observer.disconnect()
  }, [trackRef])

  return pill
}

/**
 * Roving tabindex and arrow/Home/End keyboard navigation for a `role="radiogroup"`.
 * Arrow keys move focus and select the next radio (matching `Segmented` and WAI-ARIA).
 */
function useRovingRadioGroup({
  count,
  activeIndex,
  columns = 1,
  disabled = false,
  onSelect,
}: {
  count: number
  activeIndex: number
  columns?: number
  disabled?: boolean
  onSelect: (index: number) => void
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  const tabStop = disabled ? -1 : activeIndex >= 0 ? activeIndex : 0

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled || count <= 0) return
    const from = refs.current.findIndex((el) => el === document.activeElement)
    if (from < 0) return
    let next: number | null = null
    if (event.key === "ArrowRight") next = (from + 1) % count
    else if (event.key === "ArrowLeft") next = (from - 1 + count) % count
    else if (event.key === "ArrowDown") next = (from + columns) % count
    else if (event.key === "ArrowUp") next = (from - columns + count) % count
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = count - 1
    if (next === null) return
    event.preventDefault()
    onSelect(next)
    refs.current[next]?.focus()
  }

  return { refs, tabStop, onKeyDown }
}

/** Full-width Tabs/Segmented-matched 3-way radio strip with sliding pill. */
function PillRadios<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label: string
  options: readonly { value: T; label: React.ReactNode }[]
  value: T | null
  onChange: (next: T) => void
  disabled?: boolean
}) {
  const trackRef = React.useRef<HTMLDivElement>(null)
  const activeKey = disabled ? null : value
  const pill = useSlidingPill(trackRef, activeKey)
  const activeIndex = disabled
    ? -1
    : options.findIndex((o) => o.value === value)
  const roving = useRovingRadioGroup({
    count: options.length,
    activeIndex,
    disabled,
    onSelect: (index) => {
      const option = options[index]
      if (option) onChange(option.value)
    },
  })

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      onKeyDown={roving.onKeyDown}
      className={cn(
        "relative isolate grid h-8 w-full grid-cols-3 items-center gap-0.5 rounded-lg bg-segment-track p-[3px] text-muted-foreground",
        disabled && "opacity-45"
      )}
    >
      {pill ? (
        <span
          aria-hidden="true"
          style={{
            transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`,
            width: `${pill.width}px`,
            height: `${pill.height}px`,
          }}
          className={cn(
            SEGMENTED_PILL,
            "pointer-events-none absolute top-0 left-0 z-0",
            pill.animate &&
              "transition-[transform,width,height] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
          )}
        />
      ) : null}
      {options.map((option, index) => {
        const selected = !disabled && value === option.value
        return (
          <button
            key={option.value}
            ref={(el) => {
              roving.refs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-disabled={disabled || undefined}
            tabIndex={index === roving.tabStop ? 0 : -1}
            onClick={() => !disabled && onChange(option.value)}
            className={cn(
              "relative z-10 inline-flex h-6.5 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors duration-100 select-none",
              FOCUS,
              disabled
                ? "cursor-not-allowed text-muted-foreground"
                : selected
                  ? pill
                    ? "text-foreground"
                    : SEGMENTED_SELECTED
                  : SEGMENTED_IDLE
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Contrast as a stepped row on the same Tabs/Segmented track: seven bars rising
 * left to right, filled up to the chosen step (a level meter), between "Low"
 * and "High". Each stop is a radio named for screen readers.
 */
function ContrastSteps({
  value,
  onChange,
}: {
  value: Contrast
  onChange: (next: Contrast) => void
}) {
  const trackRef = React.useRef<HTMLDivElement>(null)
  const pill = useSlidingPill(trackRef, value)
  const chosen = CONTRASTS.indexOf(value)
  const roving = useRovingRadioGroup({
    count: CONTRASTS.length,
    activeIndex: chosen,
    onSelect: (index) => {
      const level = CONTRASTS[index]
      if (level) onChange(level)
    },
  })

  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className="text-xs text-muted-foreground">
        Low
      </span>
      <div
        ref={trackRef}
        role="radiogroup"
        aria-label="Contrast"
        onKeyDown={roving.onKeyDown}
        className="relative isolate grid h-8 flex-1 grid-cols-7 items-center gap-0.5 rounded-lg bg-segment-track p-[3px]"
      >
        {pill ? (
          <span
            aria-hidden="true"
            style={{
              transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`,
              width: `${pill.width}px`,
              height: `${pill.height}px`,
            }}
            className={cn(
              SEGMENTED_PILL,
              "pointer-events-none absolute top-0 left-0 z-0",
              pill.animate &&
                "transition-[transform,width,height] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
            )}
          />
        ) : null}
        {CONTRASTS.map((level, index) => {
          const selected = level === value
          return (
            <button
              key={level}
              ref={(el) => {
                roving.refs.current[index] = el
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${CONTRAST_LABELS[level]} contrast, ${index + 1} of ${CONTRASTS.length}`}
              tabIndex={index === roving.tabStop ? 0 : -1}
              onClick={() => onChange(level)}
              className={cn(
                "group/step relative z-10 flex h-6.5 items-end justify-center rounded-md pb-1 transition-colors duration-100",
                FOCUS,
                selected
                  ? pill
                    ? undefined
                    : SEGMENTED_PILL
                  : SEGMENTED_IDLE
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "w-1.5 rounded-xs transition-colors",
                  [
                    "h-1",
                    "h-1.5",
                    "h-2.25",
                    "h-2.75",
                    "h-3.5",
                    "h-4",
                    "h-4.5",
                  ][index],
                  index <= chosen
                    ? "bg-foreground/75"
                    : "bg-foreground/20 group-hover/step:bg-foreground/35"
                )}
              />
            </button>
          )
        })}
      </div>
      <span aria-hidden="true" className="text-xs text-muted-foreground">
        High
      </span>
    </div>
  )
}

/**
 * A look drawn with its own tokens: the element carries the look's
 * data-theme / data-base / data-intensity / data-contrast and the current mode
 * class, so app/themes.css paints canvas, card, ink and accent exactly as the
 * page would. Contrast 5 is the `:root` default with no rule of its own, so its
 * canvas is set inline (else the page's step would leak in).
 */
function LookPreview({ look, dark }: { look: LookMeta; dark: boolean }) {
  const style =
    look.contrast === DEFAULT_CONTRAST
      ? ({
          "--contrast-light": CONTRAST_CANVAS[DEFAULT_CONTRAST].light,
          "--contrast-dark": CONTRAST_CANVAS[DEFAULT_CONTRAST].dark,
        } as React.CSSProperties)
      : undefined
  return (
    <span
      aria-hidden="true"
      data-theme={look.theme}
      data-base={look.base}
      data-intensity={look.intensity}
      data-contrast={look.contrast}
      style={style}
      className={cn(
        dark ? "dark" : "light",
        "block h-11 overflow-hidden rounded-md border border-border bg-background pt-1.5 pl-1.5"
      )}
    >
      <span className="flex h-full flex-col gap-1 rounded-tl-sm border-t border-l border-border bg-card px-2 pt-1.5">
        <span className="flex items-center gap-1">
          <span className="h-1 w-6 rounded-full bg-foreground/85" />
          <span className="h-1 w-3 rounded-full bg-muted-foreground/60" />
          <span className="ml-auto h-2 w-4 rounded-full bg-primary" />
        </span>
        <span className="h-1 w-9 rounded-full bg-muted-foreground/55" />
        <span className="h-1 w-7 rounded-full bg-muted-foreground/40" />
      </span>
    </span>
  )
}

/**
 * The named looks as a 2-column radio group with one tab stop: arrow keys move
 * between looks (Left / Right by one, Up / Down by a row, Home / End),
 * Enter or Space applies the focused look; Escape closes the popover.
 */
function LookPicker({
  dark,
  activeId,
  onPick,
  onHover,
}: {
  dark: boolean
  activeId: string | null
  onPick: (look: LookMeta) => void
  onHover: (label: string | null) => void
}) {
  const baseId = React.useId()
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  const activeIndex = LOOKS.findIndex((look) => look.id === activeId)
  const [focusIndex, setFocusIndex] = React.useState(Math.max(0, activeIndex))
  const tabStop = activeIndex >= 0 ? activeIndex : focusIndex

  const move = (next: number) => {
    const count = LOOKS.length
    const index = ((next % count) + count) % count
    setFocusIndex(index)
    refs.current[index]?.focus()
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const from = refs.current.findIndex((el) => el === document.activeElement)
    if (from < 0) return
    const step: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: 2,
      ArrowUp: -2,
    }
    if (event.key in step) {
      event.preventDefault()
      move(from + step[event.key])
    } else if (event.key === "Home") {
      event.preventDefault()
      move(0)
    } else if (event.key === "End") {
      event.preventDefault()
      move(LOOKS.length - 1)
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label="Look"
      onKeyDown={onKeyDown}
      className="grid grid-cols-2 gap-1.5"
    >
      {LOOKS.map((look, index) => {
        const selected = look.id === activeId
        const label = modeText(look.label, dark)
        const descriptionId = `${baseId}-${look.id}`
        return (
          <button
            key={look.id}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={label}
            aria-describedby={descriptionId}
            tabIndex={index === tabStop ? 0 : -1}
            onFocus={() => setFocusIndex(index)}
            onMouseEnter={() => onHover(label)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onPick(look)}
            className={cn(
              "flex min-w-0 flex-col gap-1.5 rounded-lg p-1.5 text-left transition-colors",
              SWATCH_FOCUS,
              selected
                ? "bg-accent ring-1 ring-foreground/60 ring-inset"
                : "hover:bg-accent/70"
            )}
          >
            <LookPreview look={look} dark={dark} />
            <span className="flex min-w-0 flex-col gap-0.5 px-0.5">
              <span className="flex items-center gap-1 text-xs font-medium text-foreground">
                <span className="min-w-0 truncate">{label}</span>
                {selected ? (
                  <CheckIcon
                    className="ml-auto size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                ) : null}
              </span>
              <span
                id={descriptionId}
                className="text-xs leading-snug text-muted-foreground"
              >
                {modeText(look.description, dark)}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Single top-bar appearance switcher: pure Sun / Moon trigger opening one
 * compact popover with Mode (Light / Dark / Device) on top, then the named
 * looks (lib/themes.ts `LOOKS`, each a preset of accent + intensity + surface
 * + contrast) and a "Customize" row. Customize swaps in the free axes: a
 * docked Accent card (12 OKLCH circles + Soft / Medium / Vivid footer), a
 * matching Surface card (10 base circles + Mist / Haze / Deep footer; disabled
 * on Monochrome) and a 7-step Contrast card. Axes that match no look read
 * "Custom".
 */
export function ThemeSwitcher({ className }: { className?: string }) {
  const { theme: mode, resolvedTheme, setTheme: setMode } = useTheme()
  const {
    colorTheme,
    setColorTheme,
    themes,
    colorBase,
    setColorBase,
    colorIntensity,
    setColorIntensity,
    colorContrast,
    setColorContrast,
    setLook,
  } = useColorTheme()
  const [open, setOpen] = React.useState(false)
  const [view, setView] = React.useState<"looks" | "customize">("looks")
  const [hoverLook, setHoverLook] = React.useState<string | null>(null)
  const [hoverTheme, setHoverTheme] = React.useState<string | null>(null)
  const [hoverBase, setHoverBase] = React.useState<string | null>(null)
  const customizeRef = React.useRef<HTMLButtonElement>(null)
  const backRef = React.useRef<HTMLButtonElement>(null)
  const viewChanged = React.useRef(false)
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  )

  const isDark = mounted && resolvedTheme === "dark"
  const activeMode = mounted ? (mode ?? "system") : "system"
  const activeTheme = getThemeMeta(colorTheme)
  const activeBase = getBaseMeta(colorBase)
  const activeLook = findLook({
    theme: colorTheme,
    intensity: colorIntensity,
    base: colorBase,
    contrast: colorContrast,
  })
  const lookLabel = activeLook ? modeText(activeLook.label, isDark) : "Custom"
  const activeGroupKey: BaseGroupKey = activeBase.family ?? "monochrome"
  const activeGroup =
    BASE_GROUPS.find((g) => g.key === activeGroupKey) ?? BASE_GROUPS[0]
  // The tint a family gets when picked: the one last used (Monochrome has none).
  const [lastTint, setLastTint] = React.useState<BaseTint>(
    activeBase.tint ?? "haze"
  )
  const tint = activeBase.tint ?? lastTint

  // Moving between the looks and Customize keeps focus on the matching control.
  React.useEffect(() => {
    if (!viewChanged.current) return
    viewChanged.current = false
    ;(view === "customize" ? backRef : customizeRef).current?.focus()
  }, [view])

  const showView = (next: "looks" | "customize") => {
    viewChanged.current = true
    setView(next)
  }

  const handleGroupSelect = (group: BaseGroup) => {
    setColorBase(
      group.key === "monochrome" ? MONO_BASE : `${group.key}-${tint}`
    )
  }

  const accentRoving = useRovingRadioGroup({
    count: themes.length,
    activeIndex: themes.findIndex((item) => item.id === colorTheme),
    columns: 6,
    onSelect: (index) => {
      const next = themes[index]
      if (next) setColorTheme(next.id)
    },
  })

  const surfaceRoving = useRovingRadioGroup({
    count: BASE_GROUPS.length,
    activeIndex: BASE_GROUPS.findIndex((g) => g.key === activeGroupKey),
    columns: 5,
    onSelect: (index) => {
      const next = BASE_GROUPS[index]
      if (next) handleGroupSelect(next)
    },
  })

  const handleTintSelect = (next: BaseTint) => {
    if (!activeBase.family) return
    setLastTint(next)
    setColorBase(`${activeBase.family}-${next}`)
  }

  const modeOptions = React.useMemo(
    () =>
      MODES.map(({ id, label, icon: Icon }) => ({
        value: id,
        label: (
          <>
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </>
        ),
      })),
    []
  )

  const intensityOptions = React.useMemo(
    () =>
      INTENSITIES.map((option) => ({
        value: option,
        label: INTENSITY_LABELS[option],
      })),
    []
  )

  const tintOptions = React.useMemo(
    () =>
      BASE_TINTS.map((option) => ({
        value: option,
        label: BASE_TINT_LABELS[option],
      })),
    []
  )

  const triggerLabel = activeLook
    ? `Appearance (${lookLabel}, ${activeMode})`
    : `Appearance (Custom: ${activeTheme.label} ${INTENSITY_LABELS[colorIntensity]}, ${activeBase.label}, ${CONTRAST_LABELS[colorContrast]} contrast, ${activeMode})`

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          setView("looks")
          setHoverLook(null)
          setHoverTheme(null)
          setHoverBase(null)
        }
      }}
    >
      <Tooltip disabled={open}>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={triggerLabel}
                  aria-keyshortcuts="D"
                  className={cn("size-8", className)}
                >
                  <SunIcon className="size-4 dark:hidden" aria-hidden="true" />
                  <MoonIcon
                    className="hidden size-4 dark:block"
                    aria-hidden="true"
                  />
                </Button>
              }
            />
          }
        />
        {/* D flips light and dark anywhere (ThemeProvider). */}
        <TooltipContent side="bottom" align="end">
          Appearance <Kbd>D</Kbd>
        </TooltipContent>
      </Tooltip>

      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label="Appearance"
        className="max-h-(--available-height) w-80 max-w-[calc(100vw-2rem)] gap-2.5 overflow-y-auto overscroll-contain rounded-xl p-3 *:shrink-0"
      >
        {/* 1. Mode */}
        <PillRadios
          label="Color mode"
          options={modeOptions}
          value={activeMode as (typeof MODES)[number]["id"]}
          onChange={(next) => withInstantThemeSwitch(() => setMode(next))}
        />

        {view === "looks" ? (
          <>
            {/* 2. Named looks */}
            <div className={CARD_FRAME}>
              <div className="flex flex-col gap-1.5 p-2">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Look
                  </span>
                  <span className="text-xs font-medium text-foreground">
                    {hoverLook ?? lookLabel}
                  </span>
                </div>
                <LookPicker
                  dark={isDark}
                  activeId={activeLook?.id ?? null}
                  onPick={(look) => setLook(look)}
                  onHover={setHoverLook}
                />
              </div>
            </div>

            {/* 3. The free axes, one step away */}
            <button
              ref={customizeRef}
              type="button"
              onClick={() => showView("customize")}
              className={cn(
                CARD_FRAME,
                "flex h-9 items-center justify-between gap-2 px-2.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent/70",
                FOCUS
              )}
            >
              <span className="min-w-0 truncate">
                Customize accent, surface, contrast
              </span>
              <ChevronRightIcon
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </button>
            <p className="px-1 text-xs leading-snug text-muted-foreground">
              Each look has a light and a dark version and follows Light /
              Dark / Device.
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <Button
                ref={backRef}
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => showView("looks")}
                className="-ml-1 gap-1 px-1.5 text-xs"
              >
                <ChevronLeftIcon aria-hidden="true" />
                Looks
              </Button>
              <span className="pr-0.5 text-xs font-medium text-foreground">
                {lookLabel}
              </span>
            </div>

            {/* Accent card (12 uniform color circles + intensity footer) */}
            <div className={CARD_FRAME}>
              <div className="flex flex-col gap-1.5 p-2">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Accent
                  </span>
                  <span className="text-xs font-medium text-foreground">
                    {hoverTheme ?? activeTheme.label}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Color theme"
                  onKeyDown={accentRoving.onKeyDown}
                  className="grid grid-cols-6 gap-1"
                >
                  {themes.map((item, index) => {
                    const selected = colorTheme === item.id
                    const dotColor = atIntensity(
                      isDark ? item.swatch.dark : item.swatch.light
                    )
                    return (
                      <button
                        key={item.id}
                        ref={(el) => {
                          accentRoving.refs.current[index] = el
                        }}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={item.label}
                        title={item.label}
                        tabIndex={index === accentRoving.tabStop ? 0 : -1}
                        onMouseEnter={() => setHoverTheme(item.label)}
                        onMouseLeave={() => setHoverTheme(null)}
                        onClick={() => setColorTheme(item.id)}
                        className={cn(
                          "group/swatch flex h-8 items-center justify-center rounded-lg transition-colors",
                          SWATCH_FOCUS,
                          selected
                            ? "bg-accent ring-1 ring-foreground/60 ring-inset"
                            : "hover:bg-accent/70"
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="size-4.5 rounded-full ring-1 ring-foreground/15 transition-transform duration-150 group-hover/swatch:scale-110"
                          style={{ backgroundColor: dotColor }}
                        />
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="border-t border-border/70 bg-overlay-band/70 p-1.5">
                <PillRadios
                  label="Accent intensity"
                  options={intensityOptions}
                  value={colorIntensity}
                  onChange={setColorIntensity}
                />
              </div>
            </div>

            {/* Surface card (10 uniform base circles + tint footer, identical style to Accent) */}
            <div className={CARD_FRAME}>
              <div className="flex flex-col gap-1.5 p-2">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Surface
                  </span>
                  <span className="text-xs font-medium text-foreground">
                    {hoverBase ?? activeGroup.label}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Surface base"
                  onKeyDown={surfaceRoving.onKeyDown}
                  className="grid grid-cols-5 gap-1"
                >
                  {BASE_GROUPS.map((group, index) => {
                    const selected = group.key === activeGroupKey
                    const dotColor = isDark
                      ? BASE_FAMILY_PREVIEW[group.key].dark
                      : BASE_FAMILY_PREVIEW[group.key].light
                    return (
                      <button
                        key={group.key}
                        ref={(el) => {
                          surfaceRoving.refs.current[index] = el
                        }}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={group.label}
                        title={group.label}
                        tabIndex={index === surfaceRoving.tabStop ? 0 : -1}
                        onMouseEnter={() => setHoverBase(group.label)}
                        onMouseLeave={() => setHoverBase(null)}
                        onClick={() => handleGroupSelect(group)}
                        className={cn(
                          "group/swatch flex h-8 items-center justify-center rounded-lg transition-colors",
                          SWATCH_FOCUS,
                          selected
                            ? "bg-accent ring-1 ring-foreground/60 ring-inset"
                            : "hover:bg-accent/70"
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="size-4.5 rounded-full ring-1 ring-foreground/15 transition-transform duration-150 group-hover/swatch:scale-110"
                          style={{ backgroundColor: dotColor }}
                        />
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="border-t border-border/70 bg-overlay-band/70 p-1.5">
                <PillRadios
                  label="Tint"
                  options={tintOptions}
                  value={activeBase.tint}
                  onChange={handleTintSelect}
                  disabled={!activeBase.family}
                />
              </div>
            </div>

            {/* Contrast card (matching frame) */}
            <div className={CARD_FRAME}>
              <div className="flex flex-col gap-1.5 p-2">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Contrast
                  </span>
                  <span className="text-xs font-medium text-foreground">
                    {CONTRAST_LABELS[colorContrast]}
                  </span>
                </div>
                <ContrastSteps
                  value={colorContrast}
                  onChange={setColorContrast}
                />
              </div>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
