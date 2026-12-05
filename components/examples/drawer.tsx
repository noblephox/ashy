"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Drawer,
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
        <div className="mx-auto w-full max-w-md">
          <DrawerHeader>
            <DrawerTitle>Quick filters</DrawerTitle>
            <DrawerDescription>
              Drag down or press Escape to dismiss. Used by FilterBar on mobile
              viewports.
            </DrawerDescription>
          </DrawerHeader>
          <div className="px-4 py-4 text-sm text-muted-foreground">
            Base UI Drawer handles touch swipe velocity, backdrop opacity, and
            focus restoration without extra dependencies.
          </div>
          <DrawerFooter className="flex-row justify-end">
            <DrawerClose render={<Button variant="outline" />}>
              Close
            </DrawerClose>
          </DrawerFooter>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
