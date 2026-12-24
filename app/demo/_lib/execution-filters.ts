import type { FleetExecution } from "@/app/demo/_lib/fleet-types"
import type { FilterFieldSchema } from "@/lib/filter-engine"

/**
 * What the Executions list can be queried by (`QueryFilters`): one schema for
 * the mock backend, which filters and counts with it, and the screen, which
 * adds icons and option labels. The rules travel in the `filter` URL param
 * (`serializeFilterRules`).
 */
export const EXECUTION_FILTER_FIELDS = [
  {
    id: "service",
    label: "Service",
    kind: "text",
    mono: true,
    defaultOperator: "contains",
    operators: ["contains", "not_contains", "starts_with", "is", "is_not"],
  },
  { id: "level", label: "Level", kind: "select", defaultOperator: "any_of" },
  {
    id: "region",
    label: "Region",
    kind: "select",
    mono: true,
    defaultOperator: "any_of",
  },
  {
    id: "group",
    label: "Alert group",
    kind: "multiselect",
    defaultOperator: "any_of",
    getValue: (ex) => ex.groupIds,
  },
  {
    id: "check",
    label: "Fired check",
    kind: "multiselect",
    defaultOperator: "any_of",
    getValue: (ex) => ex.firedChecks.map((c) => c.slug),
  },
  { id: "source", label: "Source", kind: "select", defaultOperator: "any_of" },
  {
    id: "records",
    label: "Records",
    kind: "number",
    operators: ["gt", "gte", "lt", "lte", "between", "not_between", "eq"],
  },
  {
    id: "duration",
    label: "Duration",
    kind: "number",
    unit: "s",
    operators: ["gt", "gte", "lt", "lte", "between", "not_between"],
    getValue: (ex) => ex.durationSec,
  },
  {
    id: "errorRate",
    label: "Error rate",
    kind: "number",
    unit: "%",
    operators: ["gt", "gte", "lt", "lte", "between", "eq"],
  },
  {
    id: "firedAt",
    label: "Fired",
    kind: "date",
    dateDirection: "past",
    operators: ["is", "before", "after", "between", "not_between"],
  },
  {
    id: "unjudged",
    label: "Unacknowledged",
    kind: "boolean",
    defaultOperator: "is",
  },
] as const satisfies readonly FilterFieldSchema<FleetExecution>[]

export type ExecutionFilterField = (typeof EXECUTION_FILTER_FIELDS)[number]["id"]
