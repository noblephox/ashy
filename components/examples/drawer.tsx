"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"

export function DrawerExample() {
  const [open, setOpen] = useState(false)

  return (
    <Drawer open={open} onOpenChange={setOpen} showSwipeHandle>
      <DrawerTrigger render={<Button variant="outline" />}>
        Open swipe drawer
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <div className="mx-auto flex w-full max-w-md flex-col gap-1">
            <DrawerTitle>Quick filters</DrawerTitle>
            <DrawerDescription>
              Drag down or press Escape to dismiss. Used by FilterBar on mobile
              viewports.
            </DrawerDescription>
          </div>
        </DrawerHeader>
        <DrawerBody>
          <p className="mx-auto w-full max-w-md text-sm text-muted-foreground">
            Base UI Drawer handles touch swipe velocity, backdrop opacity, and
            focus restoration without extra dependencies.
          </p>
        </DrawerBody>
        <DrawerFooter>
          <DrawerClose render={<Button variant="outline" />}>
            Close
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
