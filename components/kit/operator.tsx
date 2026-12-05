import { UserRoundIcon } from "lucide-react"

import { DEFAULT_OPERATOR_NAME } from "@/lib/panel-meta"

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
  return (
    <div className="flex min-w-0 items-center gap-2 overflow-hidden rounded-md p-2 transition-[padding] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[collapsible=icon]:overflow-visible group-data-[collapsible=icon]:p-0">
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted"
        title={displayName}
      >
        <UserRoundIcon className="size-4.5" aria-hidden />
      </span>
      <span className="grid min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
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
