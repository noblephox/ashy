import { toastUndo } from "@/components/kit/undo-toast"
import { num, plural } from "@/lib/format"
import { namesSummary } from "@/lib/selection"

const DONE = {
  delete: "Deleted",
  pause: "Paused",
  resume: "Resumed",
  enable: "Enabled",
  mute: "Muted",
  restore: "Restored",
} as const

/**
 * The toast after an action on several rows, whether all of them went
 * through, some ("Deleted 2 of 3 items") or none. `reason` is the first
 * refusal's.
 */
export function bulkResult(
  action: keyof typeof DONE,
  noun: string,
  { done, total, reason }: { done: number; total: number; reason?: string }
) {
  if (done === total) {
    return {
      title: `${DONE[action]} ${plural(total, noun)}`,
      type: "success",
    }
  }
  return done > 0
    ? {
        title: `${DONE[action]} ${num(done)} of ${plural(total, noun)}`,
        description: reason,
        type: "warning",
      }
    : {
        title: `Could not ${action} ${plural(total, noun)}`,
        description: reason,
        type: "error",
      }
}

/**
 * The toast after a bulk delete that took at least one row: names them, and its
 * Undo brings back those rows and no others. What an undo could not bring back
 * is what "Try again" takes up.
 */
export function toastBulkDeleted(
  noun: string,
  {
    deleted,
    total,
    reason,
    restore,
  }: {
    deleted: readonly { id: string; name: string }[]
    total: number
    reason?: string
    /** Restores these, past a refused one, and shows them in the list again. */
    restore: (
      ids: string[]
    ) => Promise<{ succeeded: string[]; failed: { reason: string }[] }>
  }
) {
  let left = deleted.map(({ id }) => id)
  const { title } = bulkResult("delete", noun, { done: left.length, total })
  toastUndo({
    title,
    description: reason ?? namesSummary(deleted.map(({ name }) => name)),
    type: left.length === total ? "success" : "warning",
    onUndo: async () => {
      const { succeeded, failed } = await restore(left)
      const back = new Set(succeeded)
      left = left.filter((id) => !back.has(id))
      if (left.length === 0) return
      const why = failed[0]?.reason
      if (left.length === deleted.length) throw new Error(why)
      return bulkResult("restore", noun, {
        done: deleted.length - left.length,
        total: deleted.length,
        reason: why,
      })
    },
  })
}
