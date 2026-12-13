"use client"

import {
  MoreHorizontalIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  Trash2Icon,
} from "lucide-react"

import { previewOnly } from "@/components/docs/preview-only"
import { toast } from "@/components/ui/toast"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/** The row-actions menu every list table ends with. */
export function MenusExample() {
  return (
    <div className="flex items-center gap-3">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Actions for invoice-dispatcher"
            />
          }
        >
          <MoreHorizontalIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44">
          <DropdownMenuItem
            onClick={() =>
              toast.add({ title: "Sync started", type: "success" })
            }
          >
            <PlayIcon aria-hidden />
            Sync now
          </DropdownMenuItem>
          <DropdownMenuItem onClick={previewOnly}>
            <PauseIcon aria-hidden />
            Pause
          </DropdownMenuItem>
          <DropdownMenuItem onClick={previewOnly}>
            <PencilIcon aria-hidden />
            Edit
            <DropdownMenuShortcut>E</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={previewOnly}>
            <Trash2Icon aria-hidden />
            Delete item
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Tooltip>
        <TooltipTrigger render={<Button variant="outline" size="sm" />}>
          Hover me
        </TooltipTrigger>
        <TooltipContent>
          Tooltips explain, never hold the only copy of a fact.
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
