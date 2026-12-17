"use client"

import { useState } from "react"
import { CircleDotIcon, UserIcon } from "lucide-react"

import {
  FilterBar,
  FilterField,
  FilterToggle,
} from "@/components/kit/filter-bar"
import { MultiSelect } from "@/components/kit/multi-select"
import { SearchInput } from "@/components/kit/search-input"
import { defineStatuses, statusOptions } from "@/components/kit/status-badge"

const JOB_STATES = defineStatuses({
  failed: { tone: "danger", label: "Failed" },
  running: { tone: "info", label: "Running", busy: true },
  done: { tone: "ok", label: "Done" },
})

const STATE_OPTIONS = statusOptions(JOB_STATES, ["failed", "running", "done"], {
  failed: 3,
  running: 5,
  done: 34,
})

const OWNER_OPTIONS = [
  { value: "billing", label: "billing", count: 12 },
  { value: "platform", label: "platform", count: 30 },
  { value: "data", label: "data", count: 0 },
]

/**
 * One row: the search, then a pill per filter. A pill names itself while
 * unset and shows its value with its own x once set. On a list page, pass the
 * bar to the table's `filters` prop so it sits directly above the table
 * (Pager, PageSizeSelect, and the hidden-columns reset pill live in
 * `TableFooter` below the table).
 */
export function FilterBarExample({
  slashShortcut = true,
}: { slashShortcut?: boolean } = {}) {
  const [name, setName] = useState("")
  const [states, setStates] = useState<string[]>([])
  const [owners, setOwners] = useState<string[]>([])
  const [errors, setErrors] = useState(false)

  return (
    <FilterBar
      // Search counts too: Reset appears as soon as any filter is active (`active >= 1`).
      active={
        (name.trim() ? 1 : 0) +
        (states.length ? 1 : 0) +
        (owners.length ? 1 : 0) +
        (errors ? 1 : 0)
      }
      onClear={() => {
        setName("")
        setStates([])
        setOwners([])
        setErrors(false)
      }}
      search={
        <SearchInput
          id="name"
          aria-label="Search by name"
          slashShortcut={slashShortcut}
          value={name}
          onChange={setName}
          placeholder="Name or glob"
        />
      }
    >
      <FilterField
        id="state"
        label="State"
        active={states.length > 0}
        onClear={() => setStates([])}
      >
        <MultiSelect
          id="state"
          labelledBy="state-label"
          icon={<CircleDotIcon aria-hidden />}
          multiple
          noun="states"
          value={states}
          onChange={setStates}
          options={STATE_OPTIONS}
        />
      </FilterField>
      <FilterField
        id="owner"
        label="Owner"
        active={owners.length > 0}
        onClear={() => setOwners([])}
      >
        <MultiSelect
          id="owner"
          labelledBy="owner-label"
          icon={<UserIcon aria-hidden />}
          multiple
          noun="owners"
          value={owners}
          onChange={setOwners}
          options={OWNER_OPTIONS}
        />
      </FilterField>
      <FilterToggle checked={errors} onCheckedChange={setErrors}>
        Has errors
      </FilterToggle>
    </FilterBar>
  )
}
