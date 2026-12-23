import { num, plural } from "@/lib/format"

const DONE = {
  delete: "Deleted",
  pause: "Paused",
  resume: "Resumed",
  enable: "Enabled",
  mute: "Muted",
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
