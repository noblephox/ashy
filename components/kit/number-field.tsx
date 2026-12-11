"use client"

import { useMemo, useRef } from "react"
import { NumberField as NumberFieldPrimitive } from "@base-ui/react/number-field"
import { MinusIcon, PlusIcon } from "lucide-react"

import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { ashyMeta } from "@/lib/ashy-meta"
import { TOUCH_FIELD } from "@/lib/touch-field"
import { cn } from "@/lib/utils"

export interface NumberFieldProps {
  id?: string
  name?: string
  value?: number | null
  defaultValue?: number
  onValueChange?: (value: number | null) => void
  min?: number
  max?: number
  step?: number
  smallStep?: number
  largeStep?: number
  /** Optional unit shown inline before the increment button (e.g. "days", "ms"). */
  unit?: string
  placeholder?: string
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  /** Mark invalid (pairs with Field `data-invalid` and FieldError). */
  invalid?: boolean
  /** Accessible label when no external FieldLabel points at `id`. */
  "aria-label"?: string
  "aria-labelledby"?: string
  "aria-describedby"?: string
  format?: Intl.NumberFormatOptions
  className?: string
}

/**
 * Numeric input built on Base UI `NumberField` with theme-matched stepper
 * controls, keyboard arrow stepping (Shift = largeStep, Alt = smallStep), and
 * min/max clamping — replacing raw `<input type="number">` OS steppers.
 * As wide as its longest accepted number needs (`min` / `max` + `unit`, 160px
 * at least), in a form column too; a phone gives it the full width. A caller
 * widens it, for a reason, with `max-w-none`.
 */
export function NumberField({
  id,
  name,
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  step = 1,
  smallStep,
  largeStep,
  unit,
  placeholder,
  disabled,
  readOnly,
  required,
  invalid,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  format,
  className,
}: NumberFieldProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  // Base UI mirrors `min`, `max`, and `step` onto a hidden `<input type="number">`
  // for form submission. When `min` and `step` are not aligned (e.g. min=10,
  // step=50, value=500), native HTML5 `stepMismatch` blocks form submit. Keep
  // `step` on Base UI for buttons/keys while setting `step="any"` on the hidden
  // native input so any value inside `[min, max]` validates cleanly.
  useIsomorphicLayoutEffect(() => {
    const sibling = rootRef.current?.nextElementSibling
    const hidden =
      sibling instanceof HTMLInputElement && sibling.type === "number"
        ? sibling
        : rootRef.current?.querySelector<HTMLInputElement>(
            'input[type="number"]'
          )
    if (hidden) hidden.step = "any"
  }, [step, min, max])

  const autoMinWidth = useMemo(() => {
    const candidates = [min, max, value, defaultValue].filter(
      (n): n is number => typeof n === "number" && Number.isFinite(n)
    )
    if (candidates.length === 0 && !unit) return undefined
    let formatter: Intl.NumberFormat | null = null
    try {
      formatter = new Intl.NumberFormat(ashyMeta.numbers.locale, format)
    } catch {
      formatter = null
    }
    const maxDigitsCh = candidates.reduce((widest, n) => {
      const formatted = formatter ? formatter.format(n) : String(n)
      return Math.max(widest, formatted.length)
    }, 3)
    const unitCh = unit ? unit.length + 1 : 0
    // 2 x 2rem steppers (4rem) + input horizontal padding (1.25rem) + unit spacing/buffer (1.75rem).
    return `calc(${maxDigitsCh + unitCh}ch + 7rem)`
  }, [min, max, value, defaultValue, format, unit])

  return (
    <NumberFieldPrimitive.Root
      ref={rootRef}
      id={id}
      name={name}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => onValueChange?.(next)}
      min={min}
      max={max}
      step={step}
      smallStep={smallStep}
      largeStep={largeStep}
      disabled={disabled}
      readOnly={readOnly}
      required={required}
      locale={ashyMeta.numbers.locale}
      format={format}
      data-slot="number-field"
      style={
        {
          minWidth: autoMinWidth ? `min(100%, ${autoMinWidth})` : undefined,
          "--number-field-w": `max(10rem, ${autoMinWidth ?? "0px"})`,
        } as React.CSSProperties
      }
      className={cn(
        "w-40 max-w-[min(100%,var(--number-field-w))] min-w-0 max-sm:max-w-full",
        className
      )}
    >
      <NumberFieldPrimitive.Group
        data-slot="number-field-group"
        data-invalid={invalid || undefined}
        className={cn(
          "flex h-8 w-full min-w-0 items-center overflow-clip rounded-lg border border-input bg-transparent transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 data-disabled:cursor-not-allowed data-disabled:bg-input/50 data-disabled:opacity-50 data-readonly:bg-muted/30 dark:bg-input/30 dark:data-disabled:bg-input/80 dark:data-readonly:bg-muted/20",
          TOUCH_FIELD,
          invalid &&
            "border-destructive ring-3 ring-destructive/20 focus-within:border-destructive focus-within:ring-destructive/20 dark:border-destructive/50 dark:ring-destructive/40 dark:focus-within:border-destructive/50 dark:focus-within:ring-destructive/40"
        )}
      >
        <NumberFieldPrimitive.Decrement
          data-slot="number-field-decrement"
          aria-label="Decrease"
          className="inline-flex h-full w-8 shrink-0 items-center justify-center border-r border-input text-muted-foreground transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground active:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_6%)] disabled:pointer-events-none disabled:opacity-40 data-readonly:pointer-events-none data-readonly:opacity-40 data-readonly:hover:bg-transparent data-readonly:hover:text-muted-foreground in-data-[slot=field]:max-sm:w-10 in-data-[slot=field]:pointer-coarse:w-10"
        >
          <MinusIcon className="size-3.5" aria-hidden />
        </NumberFieldPrimitive.Decrement>

        <NumberFieldPrimitive.Input
          data-slot="number-field-input"
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          className="h-full w-0 min-w-0 flex-1 bg-transparent px-2.5 text-sm text-foreground tabular-nums outline-none placeholder:text-muted-foreground in-data-[slot=field]:max-sm:text-base in-data-[slot=field]:pointer-coarse:text-base"
        />

        {unit ? (
          <span
            data-slot="number-field-unit"
            className="shrink-0 pr-2.5 text-xs text-muted-foreground select-none"
          >
            {unit}
          </span>
        ) : null}

        <NumberFieldPrimitive.Increment
          data-slot="number-field-increment"
          aria-label="Increase"
          className="inline-flex h-full w-8 shrink-0 items-center justify-center border-l border-input text-muted-foreground transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground active:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_6%)] disabled:pointer-events-none disabled:opacity-40 data-readonly:pointer-events-none data-readonly:opacity-40 data-readonly:hover:bg-transparent data-readonly:hover:text-muted-foreground in-data-[slot=field]:max-sm:w-10 in-data-[slot=field]:pointer-coarse:w-10"
        >
          <PlusIcon className="size-3.5" aria-hidden />
        </NumberFieldPrimitive.Increment>
      </NumberFieldPrimitive.Group>
    </NumberFieldPrimitive.Root>
  )
}
