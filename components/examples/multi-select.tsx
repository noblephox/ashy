"use client"

import { useState } from "react"

import { MultiSelect } from "@/components/kit/multi-select"
import { Field, FieldLabel } from "@/components/ui/field"

export function MultiSelectExample() {
  const [categories, setCategories] = useState<string[]>([])
  return (
    <Field className="max-w-xs">
      <FieldLabel id="category-label">Category</FieldLabel>
      <MultiSelect
        labelledBy="category-label"
        multiple
        noun="categories"
        value={categories}
        onChange={setCategories}
        options={[
          { value: "billing", label: "billing", count: 18 },
          { value: "catalog", label: "catalog", count: 6 },
          { value: "sync", label: "sync", count: 11 },
          // A facet with no rows is shown, but can't be picked.
          { value: "webhook", label: "webhook", count: 0 },
        ]}
      />
    </Field>
  )
}
