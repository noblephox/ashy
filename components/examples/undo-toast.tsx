"use client"

import { Trash2Icon } from "lucide-react"

import { toastUndo } from "@/components/kit/undo-toast"
import { Button } from "@/components/ui/button"

export function UndoToastExample() {
  return (
    <Button
      variant="outline"
      onClick={() =>
        toastUndo({
          title: "Revoked 3 API keys",
          onUndo: () => {
            // restore exactly those three keys
          },
        })
      }
    >
      <Trash2Icon data-icon="inline-start" aria-hidden />
      Revoke 3 keys
    </Button>
  )
}
