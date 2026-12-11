/**
 * What makes a value wrong, once, for the forms (which check everything before
 * they send) and the mock backend (which checks again).
 */

type Check<V> = (value: V) => string | null

function between(min: number, max: number, text: string): Check<number | null> {
  return (value) =>
    value === null || !Number.isFinite(value) || value < min || value > max
      ? text
      : null
}

export const ITEM_NAME_RULE = "3 to 50 lowercase letters, digits or hyphens"

export const itemNameIssue: Check<string> = (value) => {
  const name = value.trim()
  if (!name) return "Enter a name"
  return /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(name) ? null : ITEM_NAME_RULE
}

export const concurrencyIssue = between(1, 128, "Enter 1 to 128 workers")
export const timeoutIssue = between(100, 60_000, "Enter 100 to 60,000 ms")

/** What an item's routing policy starts as: only what no field of the form sets. */
export const DEFAULT_POLICY = JSON.stringify(
  { retries: { maxAttempts: 3, backoffMs: 500 } },
  null,
  2
)

/** Values with a field of their own: a second copy in the JSON could disagree. */
const OWN_FIELDS: Record<string, string> = {
  pipeline: "Name",
  name: "Name",
  category: "Category",
  concurrency: "Concurrency",
  timeoutMs: "Timeout",
  sampleRatePct: "Sample rate",
}

export const policyIssue: Check<string> = (value) => {
  if (!value.trim()) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    return "This is not valid JSON"
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return "Start with { and end with }"
  const doubled = Object.keys(parsed).find((key) =>
    Object.hasOwn(OWN_FIELDS, key)
  )
  return doubled
    ? `Remove "${doubled}": set it in the ${OWN_FIELDS[doubled]} field`
    : null
}

export const SETTINGS_CHECKS = {
  workspaceName: (value: string) => (value.trim() ? null : "Enter a name"),
  refreshIntervalSec: between(5, 3600, "Enter 5 to 3,600 seconds"),
  retentionDays: between(7, 365, "Enter 7 to 365 days"),
  exportBatchLimit: between(100, 10_000, "Enter 100 to 10,000 rows"),
  alertWebhook: (value: string) =>
    !value.trim() || /^https?:\/\/\S+$/i.test(value.trim())
      ? null
      : "Start with http:// or https://",
}
