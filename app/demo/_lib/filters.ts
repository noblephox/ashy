import { BellOffIcon } from "lucide-react"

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
  muted: { tone: "neutral", label: "Muted", icon: BellOffIcon },
  draft: { tone: "neutral", label: "Draft" },
}) satisfies Record<RuleStatus, { tone: string; label: string }>

export const ITEM_FILTER_DEFAULTS = {
  q: "",
  status: "",
  category: "",
  owner: "",
  tags: "",
  from: "",
  to: "",
  attention: "",
  sort: "name",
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
  sort: "-at",
  page: "1",
}
