"use client"

import { useState } from "react"

import { SearchSelect } from "@/components/kit/search-select"
import { Field, FieldLabel } from "@/components/ui/field"

// More than 15 options: a search, never a long plain list.
const OWNERS = Array.from({ length: 24 }, (_, i) => {
  const count = (i * 7) % 13
  return {
    value: `team-${i + 1}`,
    label: `Team ${i + 1}`,
    detail: `${count} ${count === 1 ? "project" : "projects"}`,
  }
})

export function SearchSelectExample() {
  const [owner, setOwner] = useState("team-3")
  return (
    <Field className="max-w-xs">
      <FieldLabel id="owner-select-label">Owner</FieldLabel>
      <SearchSelect
        id="owner-select"
        labelledBy="owner-select-label"
        options={OWNERS}
        value={owner}
        onChange={setOwner}
        placeholder="Pick an owner"
        noun="owners"
      />
    </Field>
  )
}
