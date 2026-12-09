import {
  ActivityIcon,
  CalendarClockIcon,
  GitBranchIcon,
  LayersIcon,
  ShieldCheckIcon,
} from "lucide-react"

import { defineEntities } from "@/components/kit/entity-chip"
import { defineStatuses } from "@/components/kit/status-badge"
import type {
  FleetLevel,
  GroupStatus,
  CheckMode,
} from "@/app/demo/_lib/fleet-types"

export const FLEET_LEVEL_STATUSES = defineStatuses<FleetLevel>({
  critical: { label: "Critical", tone: "danger" },
  warn: { label: "Warning", tone: "warn" },
  ok: { label: "Normal", tone: "ok" },
  pending: { label: "Pending", tone: "neutral" },
})

export const GROUP_STATUS_MAP = defineStatuses<GroupStatus>({
  active: { label: "Active", tone: "ok" },
  paused: { label: "Paused", tone: "neutral" },
  expired: { label: "Expired", tone: "warn" },
  evaluating: { label: "Evaluating", tone: "info" },
})

export const CHECK_MODE_MAP = defineStatuses<CheckMode>({
  strict: { label: "Strict", tone: "danger" },
  warn: { label: "Warn only", tone: "warn" },
  disabled: { label: "Disabled", tone: "neutral" },
})

export const fleetEntities = defineEntities({
  group: {
    icon: LayersIcon,
    href: (g: { id: string }) => `/demo/groups/${g.id}`,
  },
  policy: {
    icon: GitBranchIcon,
    href: (p: { id: string }) => `/demo/policies/${p.id}`,
  },
  execution: {
    icon: ActivityIcon,
    href: (e: { region: string; key: string }) =>
      `/demo/executions/${e.region}/${e.key}`,
  },
  stream: {
    icon: ShieldCheckIcon,
    href: (s: { id: string }) => `/demo/reports/streams/${s.id}`,
  },
  schedule: {
    icon: CalendarClockIcon,
    href: () => `/demo/schedules`,
  },
})

export const EXECUTIONS_TABLE_KEY = "demo-fleet-executions"
export const GROUPS_TABLE_KEY = "demo-fleet-groups"
export const POLICIES_TABLE_KEY = "demo-fleet-policies"
export const SCHEDULES_TABLE_KEY = "demo-fleet-schedules"
export const SYSTEM_EVENTS_TABLE_KEY = "demo-fleet-system-events"
export const SYSTEM_AUDIT_TABLE_KEY = "demo-fleet-system-audit"
export const STREAM_TABLE_KEY = "demo-fleet-live-stream"
