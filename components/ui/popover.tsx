"use client"

import * as React from "react"
import { ViewTransition } from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { cn } from "cn"

function Popover({ ...props }: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger({ ...props }: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

const DEFAULT_COLLISION_AVOIDANCE: PopoverPrimitive.Positioner.Props["collisionAvoidance"] =
  {
    side: "flip",
    align: "shift",
  }

type FrozenPosition = {
  position: string
  top: string
  left: string
  transform: string
}

/**
 * Freezes the Positioner's last open coordinates the moment `open` flips false.
 * Floating UI's `autoUpdate` stays live during the 150ms exit fade, so without
 * this a trigger that widens or wraps on commit (e.g. DateRangeField on Overview
 * or FilterBar pills) teleports the fading popup sideways mid-close.
 */
function FrozenOnClosePositioner({
  open,
  style,
  ref,
  ...props
}: React.ComponentProps<"div"> & { open: boolean }) {
  const nodeRef = React.useRef<HTMLDivElement | null>(null)
  const lastOpenRef = React.useRef<FrozenPosition | null>(null)

  const setRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      nodeRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref]
  )

  React.useLayoutEffect(() => {
    const el = nodeRef.current
    if (!el) return
    if (open && el.style.transform) {
      lastOpenRef.current = {
        position: el.style.position,
        top: el.style.top,
        left: el.style.left,
        transform: el.style.transform,
      }
    } else if (!open && lastOpenRef.current) {
      el.style.position = lastOpenRef.current.position
      el.style.top = lastOpenRef.current.top
      el.style.left = lastOpenRef.current.left
      el.style.transform = lastOpenRef.current.transform
    }
  }, [open, style?.position, style?.top, style?.left, style?.transform])

  return <div ref={setRef} {...props} style={style} />
}

function PopoverContent({
  className,
  align = "center",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 6,
  anchor,
  collisionPadding,
  sticky = true,
  collisionAvoidance = DEFAULT_COLLISION_AVOIDANCE,
  ...props
}: PopoverPrimitive.Popup.Props &
  Pick<
    PopoverPrimitive.Positioner.Props,
    | "align"
    | "alignOffset"
    | "anchor"
    | "side"
    | "sideOffset"
    | "collisionPadding"
    | "sticky"
    | "collisionAvoidance"
  >) {
  return (
    <ViewTransition default="none">
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          align={align}
          alignOffset={alignOffset}
          anchor={anchor}
          side={side}
          sideOffset={sideOffset}
          collisionPadding={collisionPadding}
          sticky={sticky}
          collisionAvoidance={collisionAvoidance}
          className="isolate z-50"
          render={(positionerProps, state) => (
            <FrozenOnClosePositioner {...positionerProps} open={state.open} />
          )}
        >
          <PopoverPrimitive.Popup
            data-slot="popover-content"
            className={cn(
              "z-50 flex max-h-(--available-height) w-72 max-w-[calc(100vw-2rem)] origin-(--transform-origin) flex-col gap-2 rounded-lg bg-popover p-3 text-sm text-popover-foreground shadow-popup ring-1 transition-[opacity,translate,scale] duration-100 ease-[cubic-bezier(0.22,1,0.36,1)] outline-hidden data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:pointer-events-none data-ending-style:scale-95 data-ending-style:opacity-0 data-[side=bottom]:data-starting-style:-translate-y-1.5 data-[side=bottom]:data-ending-style:-translate-y-1.5 data-[side=top]:data-starting-style:translate-y-1.5 data-[side=top]:data-ending-style:translate-y-1.5 data-[side=left]:data-starting-style:translate-x-1.5 data-[side=left]:data-ending-style:translate-x-1.5 data-[side=right]:data-starting-style:-translate-x-1.5 data-[side=right]:data-ending-style:-translate-x-1.5",
              className
            )}
            {...props}
          />
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </ViewTransition>
  )
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-0.5 text-sm", className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, ...props }: PopoverPrimitive.Title.Props) {
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      className={cn("font-medium", className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: PopoverPrimitive.Description.Props) {
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
