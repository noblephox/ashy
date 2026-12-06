"use client"

import { useState } from "react"
import { CircleDotIcon, UserIcon } from "lucide-react"

import {
  FilterBar,
  FilterField,
  FilterToggle,
  type ActiveFilterChip,
} from "@/components/kit/filter-bar"
import { MultiSelect } from "@/components/kit/multi-select"
import { SearchInput } from "@/components/kit/search-input"
import { TONE_DOT } from "@/components/kit/status-badge"

const STATE_OPTIONS = [
  {
    value: "failed",
    text: "Failed",
    label: (
      <span className="inline-flex items-center gap-1.5">
        <span className={`size-1.5 rounded-full ${TONE_DOT.danger}`} aria-hidden />
        Failed
      </span>
    ),
    count: 3,
  },
  {
    value: "running",
    text: "Running",
    label: (
      <span className="inline-flex items-center gap-1.5">
        <span className={`size-1.5 rounded-full ${TONE_DOT.info}`} aria-hidden />
        Running
      </span>
    ),
    count: 5,
  },
  {
    value: "done",
    text: "Done",
    label: (
      <span className="inline-flex items-center gap-1.5">
        <span className={`size-1.5 rounded-full ${TONE_DOT.ok}`} aria-hidden />
        Done
      </span>
    ),
    count: 34,
  },
]

export function FilterBarExample() {
  const [states, setStates] = useState<string[]>([])
  const [name, setName] = useState("")
  const [owners, setOwners] = useState<string[]>([])
  const [errors, setErrors] = useState(false)

  const activeFilters: ActiveFilterChip[] = [
    ...(name
      ? [
          {
            key: "name",
            label: "Name",
            value: `"${name}"`,
            onRemove: () => setName(""),
          },
        ]
      : []),
    ...(states.length > 0
      ? [
          {
            key: "state",
            label: "State",
            value: states.join(", "),
            onRemove: () => setStates([]),
          },
        ]
      : []),
    ...(owners.length > 0
      ? [
          {
            key: "owner",
            label: "Owner",
            value: owners.join(", "),
            onRemove: () => setOwners([]),
          },
        ]
      : []),
    ...(errors
      ? [
          {
            key: "errors",
            label: "Health",
            value: "Has errors",
            onRemove: () => setErrors(false),
          },
        ]
      : []),
  ]

  return (
    <FilterBar
      active={activeFilters.length}
      activeFilters={activeFilters}
      onClear={() => {
        setStates([])
        setName("")
        setOwners([])
        setErrors(false)
      }}
    >
      <FilterField id="name" label="Name">
        <SearchInput
          id="name"
          value={name}
          onChange={setName}
          placeholder="Name or glob"
        />
      </FilterField>
      <FilterField id="state" label="State">
        <MultiSelect
          id="state"
          labelledBy="state-label"
          placeholder="All states"
          icon={<CircleDotIcon aria-hidden />}
          multiple
          noun="states"
          value={states}
          onChange={setStates}
          options={STATE_OPTIONS}
        />
      </FilterField>
      <FilterField id="owner" label="Owner">
        <MultiSelect
          id="owner"
          labelledBy="owner-label"
          placeholder="All owners"
          icon={<UserIcon aria-hidden />}
          multiple
          noun="owners"
          value={owners}
          onChange={setOwners}
          options={[
            { value: "billing", label: "billing", count: 12 },
            { value: "platform", label: "platform", count: 30 },
            { value: "data", label: "data", count: 0 },
          ]}
        />
      </FilterField>
      <FilterToggle label="Health" checked={errors} onCheckedChange={setErrors}>
        Has errors
      </FilterToggle>
    </FilterBar>
  )
}
