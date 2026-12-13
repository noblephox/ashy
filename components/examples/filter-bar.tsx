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
import { TONE_DOT } from "@/components/kit/status-badge"

const dot = (tone: keyof typeof TONE_DOT, text: string) => (
  <span className="inline-flex items-center gap-1.5">
    <span className={`size-1.5 rounded-full ${TONE_DOT[tone]}`} aria-hidden />
    {text}
  </span>
)

const STATE_OPTIONS = [
  { value: "failed", text: "Failed", label: dot("danger", "Failed"), count: 3 },
  {
    value: "running",
    text: "Running",
    label: dot("info", "Running"),
    count: 5,
  },
  { value: "done", text: "Done", label: dot("ok", "Done"), count: 34 },
]

const OWNER_OPTIONS = [
  { value: "billing", label: "billing", count: 12 },
  { value: "platform", label: "platform", count: 30 },
  { value: "data", label: "data", count: 0 },
]

/**
 * One row: the search, then a pill per filter. A pill names itself while
 * unset and shows its value with its own × once set. On a list page, pass the
 * bar to the table's `filters` so the pager and Columns share the row.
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
      // The search counts too: Reset shows once two filters are set.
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
