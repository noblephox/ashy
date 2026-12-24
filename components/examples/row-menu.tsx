"use client"

import { ArchiveIcon, CopyIcon, PencilIcon } from "lucide-react"

import { RowMenu } from "@/components/kit/row-menu"
import { toast } from "@/components/ui/toast"

export function RowMenuExample() {
  return (
    <RowMenu
      label="Actions for invoice 2041"
      items={[
        { label: "Edit", icon: PencilIcon, href: "#invoice-2041" },
        {
          label: "Duplicate",
          icon: CopyIcon,
          shortcut: "⌘D",
          // Returns its promise: the dots turn into a spinner until it is done.
          onSelect: async () => {
            await new Promise((done) => setTimeout(done, 1200))
            toast.add({ title: "Duplicated invoice 2041", type: "success" })
          },
        },
        {
          label: "Archive",
          icon: ArchiveIcon,
          onSelect: () => {},
          // Last, red, and followed by an Undo toast.
          destructive: {
            title: "Archived invoice 2041",
            // The toast says "Restored invoice 2041" itself.
            onUndo: () => {},
          },
        },
      ]}
    />
  )
}
