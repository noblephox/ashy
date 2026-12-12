import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import { cn } from "cn"

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  ...props
}: SliderPrimitive.Root.Props) {
  // One thumb per value. A scalar value is one thumb; only a slider with no
  // value at all falls back to a [min, max] range.
  const given = value ?? defaultValue
  const _values = Array.isArray(given)
    ? given
    : given === undefined
      ? [min, max]
      : [given]

  return (
    <SliderPrimitive.Root
      className={cn("data-horizontal:w-full data-vertical:h-full", className)}
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full touch-none items-center select-none data-disabled:opacity-50 data-vertical:h-full data-vertical:min-h-40 data-vertical:w-auto data-vertical:flex-col">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative grow overflow-hidden rounded-full bg-track select-none data-horizontal:h-1.5 data-horizontal:w-full data-vertical:h-full data-vertical:w-1.5"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="bg-primary shadow-[inset_0_0_0_1px_var(--primary-edge)] select-none not-data-dragging:transition-[inset-inline-start,bottom,width,height] not-data-dragging:duration-150 not-data-dragging:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none data-horizontal:h-full data-vertical:w-full"
          />
        </SliderPrimitive.Track>
        {/* Local edit: focus lands on the thumb's hidden <input>, so the ring
            is has-[:focus-visible], not the thumb's own focus-visible. */}
        {Array.from({ length: _values.length }, (_, index) => (
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            key={index}
            className="relative block size-4 shrink-0 cursor-grab rounded-full border-2 border-primary-edge bg-card shadow-sm ring-1 ring-foreground/15 transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] select-none not-data-dragging:transition-[inset-inline-start,bottom,box-shadow,border-color] motion-reduce:transition-none after:absolute after:-inset-2 hover:ring-4 hover:ring-ring/50 focus-visible:ring-4 focus-visible:ring-ring/50 focus-visible:outline-hidden has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-ring/50 active:cursor-grabbing active:ring-4 active:ring-ring/50 data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50 in-aria-invalid:border-destructive in-aria-invalid:ring-3 in-aria-invalid:ring-destructive/20 dark:in-aria-invalid:border-destructive/50 dark:in-aria-invalid:ring-destructive/40 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20 dark:data-invalid:border-destructive/50 dark:data-invalid:ring-destructive/40"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
