"use client"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"

/**
 * Toasts confirm a mutation or report its failure. The title puts the
 * action’s verb first, then what it was done to; an error carries the server’s message as the description.
 */
export function ToastsExample() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        onClick={() => toast.add({ title: "Saved settings", type: "success" })}
      >
        Success
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.add({
            title: "Could not pause invoice-dispatcher",
            description: "invoice-dispatcher is already paused.",
            type: "error",
          })
        }
      >
        Error
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          const id = toast.add({
            title: "Syncing catalog...",
            type: "loading",
            timeout: 0,
          })
          setTimeout(
            () =>
              toast.update(id, {
                title: "Synced catalog",
                description: "184 records updated",
                type: "success",
                timeout: 4000,
              }),
            1500
          )
        }}
      >
        Loading → success
      </Button>
    </div>
  )
}
