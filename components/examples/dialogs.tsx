"use client"

import { useState } from "react"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { toast } from "@/components/ui/toast"

export function DialogsExample() {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState(false)

  return (
    <div className="flex flex-wrap gap-2">
      {/* Triggers are outline; only the confirm button inside is destructive. */}
      <Button variant="outline" onClick={() => setOpen(true)}>
        Delete schedule
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete schedule daily-sync?"
        description="The schedule stops running immediately. Existing synced records stay untouched."
        action="Delete schedule"
        onConfirm={async () => {
          await new Promise((resolve) => setTimeout(resolve, 800))
          toast.add({ title: "Schedule deleted", type: "success" })
        }}
      />

      <Button variant="outline" onClick={() => setTyped(true)}>
        Delete item
      </Button>
      <ConfirmDialog
        open={typed}
        onOpenChange={setTyped}
        title="Delete invoice-dispatcher?"
        description="Its sync history and webhook logs are deleted. This can’t be undone."
        action="Delete item"
        typeToConfirm="invoice-dispatcher"
        onConfirm={() => {
          toast.add({ title: "Item deleted", type: "success" })
        }}
      />

      <Dialog>
        <DialogTrigger render={<Button variant="outline" />}>
          Open dialog
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Webhook signing secret rotation</DialogTitle>
            <DialogDescription>
              Old signatures remain valid for 24 hours while consumers update.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>

      <Sheet>
        <SheetTrigger render={<Button variant="outline" />}>
          Open details sheet
        </SheetTrigger>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              Event <span className="font-mono">40129</span>
            </SheetTitle>
            <SheetDescription>
              Sheets show a record without leaving the list. Use them for
              read-mostly details. Edits get their own page.
            </SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    </div>
  )
}
