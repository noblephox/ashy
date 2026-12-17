"use client"

import { useState } from "react"

import { FilterBar, Filtered } from "@/components/kit/filter-bar"
import { SearchInput } from "@/components/kit/search-input"
import { NoMatches } from "@/components/kit/states"
import { Tag } from "@/components/kit/tag"
import { TreeList, type TreeNode } from "@/components/widgets/tree-list"

const POLICY_NODES: TreeNode[] = [
  {
    key: "base",
    parent: null,
    title: "Base Default",
    badge: <Tag>root</Tag>,
    detail: "12 checks inherited by all services",
    meta: "36 streams",
    href: "/demo/policies",
  },
  {
    key: "tier-1",
    parent: "base",
    title: "Strict Tier-1",
    badge: <Tag>3 overrides</Tag>,
    detail: "Tighter error-rate and latency thresholds",
    meta: "14 streams",
    href: "/demo/policies",
  },
  {
    key: "eu-payments",
    parent: "tier-1",
    title: "EU Payments SLA",
    badge: <Tag>2 overrides</Tag>,
    detail: "Zero-drop checkout verification in EU-WEST",
    meta: "6 streams",
    href: "/demo/policies",
  },
  {
    key: "us-checkout",
    parent: "tier-1",
    title: "US Checkout SLA",
    badge: <Tag>1 override</Tag>,
    detail: "Peak-hour retry budget override in US-EAST",
    meta: "8 streams",
    href: "/demo/policies",
  },
  {
    key: "batch",
    parent: "base",
    title: "Batch Relaxed",
    badge: <Tag>2 overrides</Tag>,
    detail: "Allows longer job runtimes during nightly windows",
    meta: "12 streams",
    href: "/demo/policies",
  },
  {
    key: "nightly-exports",
    parent: "batch",
    title: "Nightly Exports",
    detail: "Suppresses backlog warnings between 01:00 and 04:00 UTC",
    meta: "5 streams",
    href: "/demo/policies",
  },
]

/**
 * Hierarchical data (policies, folders, org units) with `defaultExpandDepth`
 * keeping deep branches collapsed at rest and `query` revealing matching paths.
 */
export function TreeListExample() {
  const [query, setQuery] = useState("")
  return (
    <Filtered
      by={
        <FilterBar
          active={query.trim() ? 1 : 0}
          onClear={() => setQuery("")}
          search={
            <SearchInput
              id="tree-list-example-search"
              aria-label="Search policies"
              slashShortcut={false}
              value={query}
              onChange={setQuery}
              placeholder="Search policies"
            />
          }
        />
      }
    >
      <TreeList
        label="Policy inheritance hierarchy"
        nodes={POLICY_NODES}
        query={query}
        defaultExpandDepth={1}
        empty={<NoMatches what="policies" />}
      />
    </Filtered>
  )
}
