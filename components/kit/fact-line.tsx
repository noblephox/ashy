import { isValidElement } from "react"

import { Tag } from "@/components/kit/tag"
import { cn } from "@/lib/utils"

/**
 * One muted line of short facts joined by dots, the most important first (a
 * phone row, an `EntityRow`). A fact that does not fit is left out whole, with
 * its dot, from the end; only the first is ever cut. The dots part the facts, so
 * a `Tag` among them (a region) is its text, without the pill.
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
          className="overflow-x-clip text-xs text-ellipsis whitespace-nowrap [&>div]:inline-flex [&>div]:min-h-0 [&>div]:items-center [&>div]:align-baseline [&>*]:leading-[inherit]"
        >
          {at > 0 ? <span className="whitespace-pre"> · </span> : null}
          {plainTag(fact)}
        </div>
      ))}
    </div>
  )
}

function plainTag(fact: React.ReactNode) {
  if (!isValidElement(fact) || fact.type !== Tag) return fact
  const { children, mono } = fact.props as React.ComponentProps<typeof Tag>
  return mono ? (
    <span translate="no" className="font-mono">
      {children}
    </span>
  ) : (
    children
  )
}
