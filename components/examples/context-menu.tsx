"use client"

import { CopyIcon, PauseIcon, PencilIcon, Trash2Icon } from "lucide-react"

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import { toast } from "@/components/ui/toast"

export function ContextMenuExample() {
  return (
    <ContextMenu>
      <ContextMenuTrigger className="flex h-28 w-full max-w-md items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-4 text-sm text-muted-foreground">
        Right-click inside this region
      </ContextMenuTrigger>
      <ContextMenuContent className="w-48">
        <ContextMenuItem
          onClick={() => toast.add({ title: "Copied ID", type: "info" })}
        >
          <CopyIcon aria-hidden />
          Copy ID
          <ContextMenuShortcut>⌘C</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => toast.add({ title: "Opening editor...", type: "info" })}
        >
          <PencilIcon aria-hidden />
          Edit item
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => toast.add({ title: "Item paused", type: "info" })}
        >
          <PauseIcon aria-hidden />
          Pause
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          variant="destructive"
          onClick={() =>
            toast.add({ title: "Confirm deletion first", type: "error" })
          }
        >
          <Trash2Icon aria-hidden />
          Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}
