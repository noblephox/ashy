"use client"

import * as React from "react"
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

import {
  useColorTheme,
  withInstantThemeSwitch,
} from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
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
  CONTRAST_LABELS,
  INTENSITIES,
  INTENSITY_LABELS,
  MONO_BASE,
  atIntensity,
  getBaseMeta,
  getThemeMeta,
  type BaseFamilyId,
  type BaseTint,
  type Contrast,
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

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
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
      {options.map((option) => {
        const selected = !disabled && value === option.value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-disabled={disabled || undefined}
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

  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className="text-xs text-muted-foreground">
        Low
      </span>
      <div
        ref={trackRef}
        role="radiogroup"
        aria-label="Contrast"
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
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${CONTRAST_LABELS[level]} contrast, ${index + 1} of ${CONTRASTS.length}`}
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
 * Single top-bar appearance switcher: pure Sun / Moon trigger opening one
 * compact popover with Mode (Light / Dark / Device), a docked Accent card
 * (12 OKLCH circles + Soft / Medium / Vivid footer), a matching docked Surface
 * card (10 uniform base circles + Mist / Haze / Deep footer; disabled on
 * Monochrome), and a matching framed 7-step Contrast card.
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
  } = useColorTheme()
  const [open, setOpen] = React.useState(false)
  const [hoverTheme, setHoverTheme] = React.useState<string | null>(null)
  const [hoverBase, setHoverBase] = React.useState<string | null>(null)
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  )

  const isDark = mounted && resolvedTheme === "dark"
  const activeMode = mounted ? (mode ?? "system") : "system"
  const activeTheme = getThemeMeta(colorTheme)
  const activeBase = getBaseMeta(colorBase)
  const activeGroupKey: BaseGroupKey = activeBase.family ?? "monochrome"
  const activeGroup =
    BASE_GROUPS.find((g) => g.key === activeGroupKey) ?? BASE_GROUPS[0]
  // The tint a family gets when picked: the one last used (Monochrome has none).
  const [lastTint, setLastTint] = React.useState<BaseTint>(
    activeBase.tint ?? "haze"
  )
  const tint = activeBase.tint ?? lastTint

  const handleGroupSelect = (group: BaseGroup) => {
    setColorBase(
      group.key === "monochrome" ? MONO_BASE : `${group.key}-${tint}`
    )
  }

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

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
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
                  aria-label={`Appearance (${activeTheme.label} ${INTENSITY_LABELS[colorIntensity]}, ${activeBase.label}, ${CONTRAST_LABELS[colorContrast]} contrast, ${activeMode})`}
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
        <TooltipContent side="bottom" align="end">
          Appearance
        </TooltipContent>
      </Tooltip>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="max-h-(--available-height) w-80 max-w-[calc(100vw-2rem)] gap-2.5 overflow-y-auto overscroll-contain rounded-xl p-3 *:shrink-0"
      >
        {/* 1. Mode */}
        <PillRadios
          label="Color mode"
          options={modeOptions}
          value={activeMode as (typeof MODES)[number]["id"]}
          onChange={(next) => withInstantThemeSwitch(() => setMode(next))}
        />

        {/* 2. Accent card (12 uniform color circles + intensity footer) */}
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
              className="grid grid-cols-6 gap-1"
            >
              {themes.map((item) => {
                const selected = colorTheme === item.id
                const dotColor = atIntensity(
                  isDark ? item.swatch.dark : item.swatch.light
                )
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={item.label}
                    title={item.label}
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

        {/* 3. Surface card (10 uniform base circles + tint footer, identical style to Accent) */}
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
              className="grid grid-cols-5 gap-1"
            >
              {BASE_GROUPS.map((group) => {
                const selected = group.key === activeGroupKey
                const dotColor = isDark
                  ? BASE_FAMILY_PREVIEW[group.key].dark
                  : BASE_FAMILY_PREVIEW[group.key].light
                return (
                  <button
                    key={group.key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={group.label}
                    title={group.label}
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

        {/* 4. Contrast card (matching frame) */}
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
            <ContrastSteps value={colorContrast} onChange={setColorContrast} />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
