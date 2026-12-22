import {
  BellIcon,
  CalendarClockIcon,
  CalendarXIcon,
  CircleOffIcon,
  GitBranchIcon,
  LayersIcon,
  PlayCircleIcon,
  ShieldCheckIcon,
} from "lucide-react"

import { defineEntities } from "@/components/kit/entity-chip"
import { defineStatuses } from "@/components/kit/status-badge"
import type { CheckMode, GroupStatus } from "@/app/demo/_lib/fleet-types"

/** A level's look. The words live in `levels.tsx`, for the whole demo. */
export { LEVELS as FLEET_LEVEL_STATUSES } from "@/app/demo/_lib/levels"

export const GROUP_STATUS_MAP = defineStatuses<GroupStatus>({
  active: { label: "Active", tone: "ok" },
  paused: { label: "Paused", tone: "neutral" },
  // Over, not in trouble: neutral, with an icon that is not Paused's.
  expired: { label: "Expired", tone: "neutral", icon: CalendarXIcon },
  evaluating: { label: "Evaluating", tone: "info", busy: true },
})

/** A check's mode is a setting, not a state: the same grey pill for all
 *  three (colour is for what went wrong), told apart by word and icon. */
export const CHECK_MODE_MAP = defineStatuses<CheckMode>({
  strict: { label: "Strict", tone: "neutral", icon: ShieldCheckIcon },
  warn: { label: "Warn only", tone: "neutral", icon: BellIcon },
  disabled: { label: "Disabled", tone: "neutral", icon: CircleOffIcon },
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
    icon: PlayCircleIcon,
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
export const EXECUTION_SHARDS_TABLE_KEY = "demo-fleet-execution-shards"
export const GROUPS_TABLE_KEY = "demo-fleet-groups"
export const POLICIES_TABLE_KEY = "demo-fleet-policies"
export const POLICY_CHECKS_TABLE_KEY = "demo-fleet-policy-checks"
export const REPORT_STREAMS_TABLE_KEY = "demo-fleet-report-streams"
export const SCHEDULES_TABLE_KEY = "demo-fleet-schedules"
export const SYSTEM_EVENTS_TABLE_KEY = "demo-fleet-system-events"
export const SYSTEM_AUDIT_TABLE_KEY = "demo-fleet-system-audit"
export const STREAM_TABLE_KEY = "demo-fleet-live-stream"
