"use client"

import { useState } from "react"
import { ListChecksIcon, RefreshCwIcon, WrenchIcon } from "lucide-react"

import { LinkButton } from "@/components/kit/link-button"
import { StatusChip } from "@/components/kit/status-chip"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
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
  const [busyAction, setBusyAction] = useState<
    "toggle-maintenance" | "health-check" | null
  >(null)
  const [open, setOpen] = useState(false)

  const state = runtimeState(runtime)
  const look = RUNTIME_STATUS_MAP[state]
  const issueCount = runtime.failed + runtime.degraded

  const detail = runtime.maintenanceMode
    ? "writes paused"
    : issueCount > 0
      ? plural(issueCount, "issue")
      : `${formatNumber(runtime.healthy)} healthy`

  async function runAction(action: "toggle-maintenance" | "health-check") {
    if (busyAction) return
    setBusyAction(action)
    try {
      const next = await demoApi.runtimeAction(action)
      setRuntime(next)
      toast.add({
        title:
          action === "toggle-maintenance"
            ? next.maintenanceMode
              ? "Maintenance mode enabled"
              : "Maintenance mode disabled"
            : "Health check completed",
        type:
          action === "toggle-maintenance" && next.maintenanceMode
            ? "warning"
            : "success",
      })
    } catch (err) {
      toast.add({
        title: "Runtime action failed",
        description: describeError(err),
        type: "error",
      })
    } finally {
      setBusyAction(null)
    }
  }

  return (
    <StatusChip
      tone={look.tone}
      label={look.label}
      detail={detail}
      busy={busyAction !== null}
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
          <Button
            type="button"
            variant="outline"
            disabled={busyAction !== null}
            focusableWhenDisabled
            aria-busy={busyAction === "health-check" || undefined}
            onClick={() => void runAction("health-check")}
          >
            {busyAction === "health-check" ? (
              <Spinner data-icon="inline-start" aria-hidden />
            ) : (
              <RefreshCwIcon data-icon="inline-start" aria-hidden />
            )}
            Probe now
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busyAction !== null}
            focusableWhenDisabled
            aria-busy={busyAction === "toggle-maintenance" || undefined}
            onClick={() => void runAction("toggle-maintenance")}
          >
            {busyAction === "toggle-maintenance" ? (
              <Spinner data-icon="inline-start" aria-hidden />
            ) : (
              <WrenchIcon data-icon="inline-start" aria-hidden />
            )}
            {runtime.maintenanceMode ? "End maintenance" : "Maintenance"}
          </Button>
          <LinkButton href="/demo/items?attention=1" variant="outline">
            <ListChecksIcon data-icon="inline-start" aria-hidden />
            Issues
          </LinkButton>
        </>
      }
    >
      <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Healthy</dt>
          <dd className="font-medium text-foreground">
            {formatNumber(runtime.healthy)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Degraded</dt>
          <dd className="font-medium text-warn-fg">
            {formatNumber(runtime.degraded)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Failed</dt>
          <dd className="font-medium text-danger-fg">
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
