"use client"

import { toast } from "@/components/ui/toast"
import { ApiError, errorReason } from "@/lib/api"
import { withMinDuration } from "@/lib/min-duration"

/** "Deleted orders-sync" → "orders-sync": what an undo brings back. */
const TAKEN_AWAY = /^(?:deleted|removed|archived|revoked)\s+(.+)$/i

/**
 * A toast with an Undo button (§5 Menus, §6.5: "An Undo toast appears after
 * every delete"; after a save: "Saved 3 changes · 12 records affected").
 * Returns the toast id (`toast.close(id)` to drop it early).
 *
 *   toastUndo({ title: "Archived invoice 2041", onUndo: () => restore(id) })
 *   (restore that record, not "undo last": the toast outlives later edits)
 *   toastUndo({ title: "Saved 3 changes", description: "12 records affected",
 *     onUndo: () => api.revert(batchId), type: "success" })
 *
 * The same toast then says what the undo does, so `onUndo` raises none of its
 * own: "Restoring invoice 2041..." while its promise runs, "Restored invoice
 * 2041" when it is done, and the reason with "Try again" when it is rejected.
 * After another verb than deleted, removed, archived or revoked: "Undoing...",
 * "Undone".
 */
export function toastUndo({
  title,
  description,
  onUndo,
  undoLabel = "Undo",
  type,
  timeout = 6000,
}: {
  title: string
  description?: string
  onUndo: () => void | Promise<void>
  undoLabel?: string
  type?: "success" | "info" | "warning"
  timeout?: number
}): string {
  const what = TAKEN_AWAY.exec(title)?.[1]
  let id = ""
  let closed = false
  // The button stays clickable while the toast changes: a second click must
  // not restore twice.
  let running = false

  const undo = async () => {
    if (running) return
    running = true
    try {
      const result = onUndo()
      if (result) {
        // The button is about to go: a keyboard's focus on it stays in the toast.
        document.activeElement
          ?.closest<HTMLElement>("[data-slot=toast-action]:focus-visible")
          ?.closest<HTMLElement>("[data-slot=toast]")
          ?.focus()
        toast.update(id, {
          title: what ? `Restoring ${what}...` : "Undoing...",
          description: undefined,
          type: "loading",
          actionProps: undefined,
        })
        await withMinDuration(() => result)
      }
      toast.update(id, {
        title: what ? `Restored ${what}` : "Undone",
        description: undefined,
        type: "success",
        actionProps: undefined,
        timeout,
      })
    } catch (error) {
      running = false
      const unknown = error instanceof ApiError && error.outcomeUnknown
      const failed = {
        title: what ? `Could not restore ${what}` : "Could not undo",
        description: errorReason(error, "Nothing was restored."),
        type: "error",
        actionProps: unknown ? undefined : { children: "Try again", onClick },
        timeout,
      }
      // Closed meanwhile: a failed undo must not pass for a done one.
      if (closed) {
        closed = false
        id = toast.add({ ...failed, onClose })
      } else toast.update(id, failed)
    }
  }
  const onClick = () => void undo()
  const onClose = () => {
    closed = true
  }

  id = toast.add({
    title,
    description,
    type,
    timeout,
    actionProps: { children: undoLabel, onClick },
    onClose,
  })
  return id
}
