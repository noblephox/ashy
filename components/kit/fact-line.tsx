import { cn } from "@/lib/utils"

/**
 * One muted line of short facts joined by dots, the most important first (a
 * phone row, an `EntityRow`). A fact that does not fit is left out whole, with
 * its dot, from the end; only the first is ever cut.
 */
export function FactLine({
  facts,
  factSlot,
  className,
  ...props
}: {
  facts: readonly React.ReactNode[]
  /** `data-slot` of each fact. */
  factSlot?: string
} & Omit<React.ComponentProps<"div">, "children">) {
  return (
    <div
      data-slot="fact-line"
      className={cn("whole-facts min-w-0", className)}
      {...props}
    >
      {facts.map((fact, at) => (
        <div
          key={at}
          data-slot={factSlot}
          className="overflow-x-clip text-xs text-ellipsis whitespace-nowrap [&>div]:inline-flex [&>div]:min-h-0 [&>div]:items-center [&>div]:align-baseline [&>div]:leading-[inherit]"
        >
          {at > 0 ? <span className="whitespace-pre"> · </span> : null}
          {fact}
        </div>
      ))}
    </div>
  )
}
