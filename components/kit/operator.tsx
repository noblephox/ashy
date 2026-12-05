import { UserRoundIcon } from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { DEFAULT_OPERATOR_NAME } from "@/lib/panel-meta"

function initialsFor(name: string): string {
  const parts = name
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/**
 * Sidebar footer identity badge (lib/operator.ts).
 * Display only: shows the authenticated username from `X-(*-)Auth-Username`
 * headers, falling back to `"Anonymous"` when no header is provided.
 */
export function OperatorBadge({
  name,
  detail,
}: {
  name?: string | null
  /** Second line: optional panel context (e.g. "Production"). */
  detail?: string
}) {
  const displayName = name?.trim() || DEFAULT_OPERATOR_NAME
  const isAnonymous = displayName === DEFAULT_OPERATOR_NAME
  return (
    <div className="flex min-w-0 items-center gap-2 overflow-hidden rounded-md p-2 transition-[padding] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[collapsible=icon]:overflow-visible group-data-[collapsible=icon]:p-0">
      <Avatar title={displayName} className="rounded-lg after:rounded-lg">
        <AvatarFallback className="rounded-lg text-xs font-medium text-foreground">
          {isAnonymous ? (
            <UserRoundIcon className="size-4 text-muted-foreground" aria-hidden />
          ) : (
            initialsFor(displayName)
          )}
        </AvatarFallback>
      </Avatar>
      <span className="grid min-w-0 leading-tight transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[collapsible=icon]:pointer-events-none group-data-[collapsible=icon]:w-0 group-data-[collapsible=icon]:overflow-hidden group-data-[collapsible=icon]:opacity-0">
        <span className="truncate text-sm font-medium">{displayName}</span>
        {detail ? (
          <span className="truncate text-xs text-muted-foreground">
            {detail}
          </span>
        ) : null}
      </span>
    </div>
  )
}
