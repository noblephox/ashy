"use client"

import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion"
import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"

function Accordion({ className, ...props }: AccordionPrimitive.Root.Props) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={cn(
        "flex w-full flex-col in-data-[slot=card-content]:first:-mt-2.5 in-data-[slot=card-content]:last:-mb-2.5",
        className
      )}
      {...props}
    />
  )
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn("not-last:border-b", className)}
      {...props}
    />
  )
}

function AccordionTrigger({
  className,
  children,
  ...props
}: AccordionPrimitive.Trigger.Props) {
  return (
    <AccordionPrimitive.Header className="flex">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        // Local edit: no underline, rotating single chevron, narrow transition-colors.
        className={cn(
          "group/accordion-trigger relative -mx-1.5 flex flex-1 cursor-pointer items-center justify-between gap-3 rounded-lg border-0 px-1.5 py-2.5 text-left font-heading text-sm font-medium transition-colors duration-150 outline-none not-disabled:not-aria-disabled:hover:bg-hover not-disabled:not-aria-disabled:hover:text-foreground not-disabled:not-aria-disabled:hover:**:data-[slot=accordion-trigger-icon]:text-foreground focus-visible:ring-3 focus-visible:ring-halo disabled:cursor-not-allowed disabled:opacity-(--disabled-opacity) aria-disabled:cursor-not-allowed aria-disabled:opacity-(--disabled-opacity) **:data-[slot=accordion-trigger-icon]:ml-auto **:data-[slot=accordion-trigger-icon]:size-4 **:data-[slot=accordion-trigger-icon]:text-muted-foreground",
          className
        )}
        {...props}
      >
        {children}
        <ChevronDownIcon
          data-slot="accordion-trigger-icon"
          className="pointer-events-none shrink-0 transition-[color,rotate] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-aria-expanded/accordion-trigger:rotate-180"
        />
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  )
}

function AccordionContent({
  className,
  children,
  ...props
}: AccordionPrimitive.Panel.Props) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      // Local edit: Base UI height + opacity transition directly on Panel (no tw-animate-css fill-mode gap);
      // overflow-y-clip keeps horizontal focus rings visible while the 4px vertical halo buffer (-my-1 / pt-1 pb-3.5)
      // preserves flush top/bottom focus rings without changing resting layout height.
      className="-my-1 h-(--accordion-panel-height) overflow-y-clip text-sm transition-[height,opacity,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] data-starting-style:my-0 data-starting-style:h-0 data-starting-style:opacity-0 data-ending-style:my-0 data-ending-style:h-0 data-ending-style:opacity-0"
      {...props}
    >
      <div
        className={cn(
          // Local edit: space between paragraphs only, so a `gap` on the content is not doubled.
          "pt-1 pb-3.5 [&_p+p]:mt-4",
          className
        )}
      >
        {children}
      </div>
    </AccordionPrimitive.Panel>
  )
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
