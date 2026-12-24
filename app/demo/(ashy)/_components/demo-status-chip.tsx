"use client"

import { useState } from "react"
import { ListChecksIcon, RefreshCwIcon, WrenchIcon } from "lucide-react"

import { ActionButton } from "@/components/kit/action-button"
import { LinkButton } from "@/components/kit/link-button"
import { StatusChip } from "@/components/kit/status-chip"
import { Time } from "@/components/kit/time"
import { toast } from "@/components/ui/toast"
import { useActionBusy } from "@/hooks/use-pending-phase"
import { describeError } from "@/lib/api"
import { formatNumber, plural } from "@/lib/format"
import { demoApi } from "@/app/demo/_lib/api"
import { RUNTIME_STATUS_MAP, runtimeState } from "@/app/demo/_lib/levels"
import type { SystemRuntimeStatus } from "@/app/demo/_lib/store"

/**
 * Global topbar status chip (`AppShell actions`).
 * Per SKILL.md §3, `StatusChip` lives exclusively in the global topbar and
 * provides real actionable controls inside its popover.
 */
export function DemoStatusChip({
  initial,
}: {
  initial: SystemRuntimeStatus
}) {
  const [runtime, setRuntime] = useState(initial)
  const action = useActionBusy()
  const [open, setOpen] = useState(false)

  const state = runtimeState(runtime)
  const look = RUNTIME_STATUS_MAP[state]
  const issueCount = runtime.failed + runtime.degraded

  const detail = runtime.maintenanceMode
    ? "writes paused"
    : issueCount > 0
      ? plural(issueCount, "issue")
      : `${formatNumber(runtime.healthy)} healthy`

  async function runAction(kind: "toggle-maintenance" | "health-check") {
    try {
      const next = await action.run(kind, () => demoApi.runtimeAction(kind))
      if (!next) return
      setRuntime(next)
      toast.add({
        title:
          kind === "toggle-maintenance"
            ? next.maintenanceMode
              ? "Started maintenance"
              : "Ended maintenance"
            : "Checked runtime health",
        type:
          kind === "toggle-maintenance" && next.maintenanceMode
            ? "warning"
            : "success",
      })
    } catch (err) {
      toast.add({
        title:
          kind === "health-check"
            ? "Could not check runtime health"
            : `Could not ${runtime.maintenanceMode ? "end" : "start"} maintenance`,
        description: describeError(err),
        type: "error",
      })
    }
  }

  return (
    <StatusChip
      tone={look.tone}
      label={look.label}
      detail={detail}
      busy={action.busy !== null}
      open={open}
      onOpenChange={setOpen}
      accessibleLabel={`Workspace runtime: ${look.label} (${detail}). Open controls.`}
      title="Workspace runtime"
      description={
        <>
          Last checked <Time iso={runtime.lastCheckAt} mode="ago" />
        </>
      }
      actions={
        <>
          <ActionButton
            type="button"
            variant="outline"
            icon={<RefreshCwIcon />}
            busy={action.busy === "health-check"}
            disabled={action.busy !== null && action.busy !== "health-check"}
            onClick={() => void runAction("health-check")}
          >
            Probe now
          </ActionButton>
          <ActionButton
            type="button"
            variant="outline"
            icon={<WrenchIcon />}
            busy={action.busy === "toggle-maintenance"}
            disabled={
              action.busy !== null && action.busy !== "toggle-maintenance"
            }
            onClick={() => void runAction("toggle-maintenance")}
          >
            {runtime.maintenanceMode ? "End maintenance" : "Maintenance"}
          </ActionButton>
          <LinkButton href="/demo/items?attention=1" variant="outline">
            <ListChecksIcon data-icon="inline-start" aria-hidden />
            Issues
          </LinkButton>
        </>
      }
    >
      <dl className="grid grid-cols-2 gap-2 rounded-md bg-subtle px-3 py-2 text-xs tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Healthy</dt>
          <dd className="font-medium text-foreground">
            {formatNumber(runtime.healthy)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Degraded</dt>
          <dd
            className={
              runtime.degraded > 0
                ? "font-medium text-warn-fg"
                : "font-medium text-muted-foreground"
            }
          >
            {formatNumber(runtime.degraded)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Failed</dt>
          <dd
            className={
              runtime.failed > 0
                ? "font-medium text-danger-fg"
                : "font-medium text-muted-foreground"
            }
          >
            {formatNumber(runtime.failed)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Paused</dt>
          <dd className="font-medium text-muted-foreground">
            {formatNumber(runtime.paused)}
          </dd>
        </div>
      </dl>
    </StatusChip>
  )
}
