"use client"

import { useMemo, useState } from "react"
import { CircleDotIcon, CpuIcon, UserIcon } from "lucide-react"

import {
  QueryFilters,
  type QueryFilterField,
} from "@/components/kit/query-filters"
import { TONE_DOT } from "@/components/kit/status-badge"
import { compileClientFilter, type FilterRule } from "@/lib/filter-engine"

type SampleService = {
  id: string
  name: string
  status: "active" | "degraded" | "paused"
  cpu: number
  owner: string | null
}

const SERVICES: SampleService[] = [
  { id: "svc-1", name: "ledger-core", status: "active", cpu: 42, owner: "Ada" },
  { id: "svc-2", name: "billing-sync", status: "degraded", cpu: 88, owner: "Grace" },
  { id: "svc-3", name: "session-sweeper", status: "active", cpu: 27, owner: "Ada" },
  { id: "svc-4", name: "nightly-export", status: "paused", cpu: 11, owner: null },
]

const FIELDS: QueryFilterField<SampleService>[] = [
  {
    id: "status",
    label: "Status",
    kind: "select",
    icon: <CircleDotIcon aria-hidden />,
    options: [
      { value: "active", label: "Active", dotClass: TONE_DOT.ok },
      { value: "degraded", label: "Degraded", dotClass: TONE_DOT.warn },
      { value: "paused", label: "Paused", dotClass: TONE_DOT.neutral },
    ],
  },
  {
    id: "cpu",
    label: "CPU",
    kind: "number",
    unit: "%",
    icon: <CpuIcon aria-hidden />,
  },
  {
    id: "owner",
    label: "Owner",
    kind: "text",
    icon: <UserIcon aria-hidden />,
  },
]

/**
 * Progressive-disclosure structured filters: one quiet `Filters` button at rest
 * that expands into joined `Field | Operator | Value | ⋮` chips with live
 * cross-facet option counts and semantic negation.
 */
export function QueryFiltersExample() {
  const [rules, setRules] = useState<FilterRule[]>([
    { id: "seed-1", field: "status", operator: "any_of", values: ["active", "degraded"] },
  ])

  const matches = useMemo(
    () => SERVICES.filter(compileClientFilter(rules, FIELDS)),
    [rules]
  )

  return (
    <div className="flex flex-col gap-3">
      <QueryFilters
        fields={FIELDS}
        rules={rules}
        onChange={setRules}
        rows={SERVICES}
      />
      <p className="text-xs text-muted-foreground tabular-nums">
        {matches.length} of {SERVICES.length} services match
      </p>
    </div>
  )
}
