import { defineStatuses } from "@/components/kit/status-badge"
import type { ItemStatus } from "@/lib/demo-store"

export const ITEM_STATUS = defineStatuses<ItemStatus>({
  active: { label: "Active", tone: "ok" },
  degraded: { label: "Degraded", tone: "warn" },
  paused: { label: "Paused", tone: "neutral" },
  failed: { label: "Failed", tone: "danger" },
})

export const ITEM_FILTER_DEFAULTS = {
  q: "",
  status: "",
  category: "",
  owner: "",
  attention: "",
  sort: "name",
  dir: "asc",
  page: "1",
} as const
