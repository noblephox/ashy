import { defineStatuses } from "@/components/kit/status-badge"
import type { ItemStatus, RuleStatus } from "@/app/demo/_lib/store"

export const ITEM_STATUS = defineStatuses({
  active: { tone: "ok", label: "Active" },
  degraded: { tone: "warn", label: "Degraded" },
  paused: { tone: "neutral", label: "Paused" },
  failed: { tone: "danger", label: "Failed" },
}) satisfies Record<ItemStatus, { tone: string; label: string }>

export const RULE_STATUS = defineStatuses({
  enabled: { tone: "ok", label: "Enabled" },
  muted: { tone: "warn", label: "Muted" },
  draft: { tone: "neutral", label: "Draft" },
}) satisfies Record<RuleStatus, { tone: string; label: string }>

export const ITEM_FILTER_DEFAULTS = {
  q: "",
  status: "",
  category: "",
  owner: "",
  tags: "",
  tagsMatch: "",
  from: "",
  to: "",
  attention: "",
  sort: "name",
  dir: "asc",
  page: "1",
}

export const ACTIVITY_FILTER_DEFAULTS = {
  q: "",
  severity: "",
  actor: "",
  scope: "all",
  from: "",
  to: "",
  highImpact: "",
  page: "1",
}
