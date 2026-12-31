"use client"

import { useState } from "react"

import { SortableList } from "@/components/kit/sortable-list"
import { Tag } from "@/components/kit/tag"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const START = [
  { id: "large", when: "amount > 10 000", to: "finance" },
  { id: "abroad", when: "country != DE", to: "compliance" },
  { id: "new", when: "customer age < 30 days", to: "support" },
]

/** Drag a handle, or focus one and use the arrow keys. */
export function SortableListExample() {
  const [rules, setRules] = useState(START)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Who approves an order</CardTitle>
        <CardDescription>The first rule that fits counts.</CardDescription>
      </CardHeader>
      <CardContent>
        <SortableList
          label="Approval rules, the first that fits counts"
          items={rules}
          itemKey={(rule) => rule.id}
          itemLabel={(rule) => rule.when}
          onReorder={setRules}
          last={
            <div className="flex min-h-8 items-center gap-3">
              <span className="flex-1 text-sm">Everything else</span>
              <span className="w-24 shrink-0">
                <Tag>sales</Tag>
              </span>
            </div>
          }
        >
          {(rule) => (
            <div className="flex items-center gap-3">
              <Input
                aria-label="When"
                value={rule.when}
                onChange={(event) =>
                  setRules((all) =>
                    all.map((one) =>
                      one.id === rule.id
                        ? { ...one, when: event.target.value }
                        : one
                    )
                  )
                }
              />
              <span className="w-24 shrink-0">
                <Tag>{rule.to}</Tag>
              </span>
            </div>
          )}
        </SortableList>
      </CardContent>
    </Card>
  )
}
