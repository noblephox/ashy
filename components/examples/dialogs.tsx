"use client"

import { useState } from "react"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { Definition, DefinitionList } from "@/components/kit/definition"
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

      {/* A record is previewed in a centred dialog, never a side sheet:
          read-only definitions first, its form (if any) under them. */}
      <Dialog>
        <DialogTrigger render={<Button variant="outline" />}>
          Preview record
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Event <span className="font-mono">40129</span>
            </DialogTitle>
            <DialogDescription>
              Delivered to the billing webhook after one retry.
            </DialogDescription>
          </DialogHeader>
          <DefinitionList columns={3}>
            <Definition label="Status">Delivered</Definition>
            <Definition label="Attempts">2</Definition>
            <Definition label="Owner">billing</Definition>
          </DefinitionList>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>
    </div>
  )
}
