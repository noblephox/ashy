"use client"

import { GitBranchIcon } from "lucide-react"

import type { FleetPolicy } from "@/app/demo/_lib/fleet-types"
import { FilterBar, Filtered } from "@/components/kit/filter-bar"
import { PageHeader } from "@/components/kit/page-header"
import { SearchInput } from "@/components/kit/search-input"
import { EmptyState, NoMatches } from "@/components/kit/states"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { TreeList, type TreeNode } from "@/components/widgets/tree-list"
import { useSearchState } from "@/hooks/use-search-state"
import { formatNumber, plural } from "@/lib/format"

/**
 * Policies inherit from one another, so they are shown as the tree they
 * are, not as a flat table with an indent. Each row opens its policy.
 */
export function PoliciesScreen({ initial }: { initial: FleetPolicy[] }) {
  // The search lives in the URL, so reload, Back and a shared link keep it.
  const [params, setParams] = useSearchState({ q: "" })
  const q = params.q.trim()
  const setQ = (next: string) => setParams({ q: next })

  const nodes: TreeNode[] = initial.map((policy) => ({
    key: policy.id,
    parent: policy.parentId,
    title: policy.name,
    badge: policy.isDefault ? <Tag>Default</Tag> : undefined,
    detail: policy.groupNames.length
      ? `Used by ${policy.groupNames.join(", ")}`
      : "Not attached to a group",
    meta: (
      <>
        <span>
          <span className="text-foreground">
            {formatNumber(policy.enabledCount)} on
          </span>{" "}
          · {plural(policy.ownOverrides, "override")}
        </span>
        <Time iso={policy.updatedAt} mode="ago" />
      </>
    ),
    href: `/demo/policies/${policy.id}`,
  }))

  return (
    <div className="grid gap-6">
      <PageHeader title="Policies" />

      <Filtered
        by={
          <FilterBar
            active={q ? 1 : 0}
            onClear={() => setQ("")}
            search={
              <SearchInput
                id="policies-search"
                aria-label="Search policies"
                value={q}
                onChange={setQ}
                placeholder="Search policies"
              />
            }
          />
        }
      >
        <TreeList
          label="Policies"
          query={q}
          nodes={nodes}
          empty={
            q ? (
              <NoMatches what="policies" />
            ) : (
              <EmptyState
                icon={GitBranchIcon}
                title="No policies yet"
                description="A policy sets the checks a group runs; one policy can inherit from another."
              />
            )
          }
        />
      </Filtered>
    </div>
  )
}
