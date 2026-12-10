"use client"

import { useMemo, useState } from "react"
import { ChevronRightIcon } from "lucide-react"

import { RowLink } from "@/components/kit/row-link"
import { safeHref } from "@/lib/safe-href"
import { cn } from "@/lib/utils"

export type TreeNode = {
  key: string
  /** The node this one sits under; `null` for a root. */
  parent: string | null
  title: string
  /** Beside the title: a Tag or badge. */
  badge?: React.ReactNode
  /** Under the title. */
  detail?: React.ReactNode
  /** At the row's end: counts, a time. */
  meta?: React.ReactNode
  /** Same-origin path; the whole row opens it. */
  href?: string
}

/**
 * Things that inherit from one another, shown as the hierarchy they are:
 * policies, folders, org units. Branches fold with the arrow (open by
 * default); with `href` the whole row opens that node. `query` keeps the
 * nodes whose title matches, and the path down to them.
 */
export function TreeList({
  label,
  nodes,
  query = "",
  empty,
  className,
}: {
  /** Names the tree for assistive tech. */
  label: string
  nodes: readonly TreeNode[]
  query?: string
  /** Shown when nothing matches. */
  empty?: React.ReactNode
  className?: string
}) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const { children, roots, shown } = useMemo(() => {
    const children = new Map<string | null, TreeNode[]>()
    const byKey = new Map(nodes.map((node) => [node.key, node]))
    for (const node of nodes) {
      // A parent that is not in the list makes the node a root.
      const parent = node.parent && byKey.has(node.parent) ? node.parent : null
      children.set(parent, [...(children.get(parent) ?? []), node])
    }
    const needle = query.trim().toLowerCase()
    let shown: Set<string> | null = null
    if (needle) {
      shown = new Set()
      for (const node of nodes) {
        if (!node.title.toLowerCase().includes(needle)) continue
        for (
          let at: TreeNode | undefined = node;
          at;
          at = at.parent ? byKey.get(at.parent) : undefined
        )
          shown.add(at.key)
      }
    }
    return { children, roots: children.get(null) ?? [], shown }
  }, [nodes, query])

  const visible = (list: readonly TreeNode[]) =>
    shown ? list.filter((node) => shown.has(node.key)) : list
  if (visible(roots).length === 0) return empty ? <>{empty}</> : null

  const branch = (list: readonly TreeNode[], depth: number) => (
    <ul
      className={cn(
        depth > 0 && "ml-3.5 border-l border-border pl-3",
        "flex flex-col"
      )}
    >
      {visible(list).map((node) => {
        const kids = visible(children.get(node.key) ?? [])
        // While searching every branch on the path is open.
        const open = shown ? true : !closed.has(node.key)
        const href = safeHref(node.href)
        return (
          <li key={node.key}>
            <div
              data-slot="tree-row"
              className={cn(
                "relative flex items-center gap-2 rounded-md px-2 py-2",
                href &&
                  "cursor-pointer transition-colors hover:bg-table-tint has-[[data-row-link]:focus-visible]:bg-table-tint"
              )}
            >
              {href ? (
                <RowLink href={href} label={`Open ${node.title}`} />
              ) : null}
              {kids.length > 0 ? (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-label={`${open ? "Fold" : "Unfold"} ${node.title}`}
                  onClick={() =>
                    setClosed((current) => {
                      const next = new Set(current)
                      if (next.has(node.key)) next.delete(node.key)
                      else next.add(node.key)
                      return next
                    })
                  }
                  // Above the row's link, so it folds instead of opening.
                  className="relative z-[1] grid size-6 shrink-0 cursor-pointer place-items-center rounded-sm text-muted-foreground outline-none hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <ChevronRightIcon
                    aria-hidden
                    className={cn(
                      "size-4 transition-transform motion-reduce:transition-none",
                      open && "rotate-90"
                    )}
                  />
                </button>
              ) : (
                <span aria-hidden className="size-6 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-medium">
                    {node.title}
                  </span>
                  {node.badge}
                </div>
                {node.detail ? (
                  <div className="truncate text-xs text-muted-foreground">
                    {node.detail}
                  </div>
                ) : null}
              </div>
              {node.meta ? (
                <div className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {node.meta}
                </div>
              ) : null}
            </div>
            {kids.length > 0 && open ? branch(kids, depth + 1) : null}
          </li>
        )
      })}
    </ul>
  )
  return (
    <nav aria-label={label} data-slot="tree-list" className={className}>
      {branch(roots, 0)}
    </nav>
  )
}
