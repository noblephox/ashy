"use client"

import { useState } from "react"
import { ActivityIcon, RefreshCwIcon, WrenchIcon } from "lucide-react"

import { LinkButton } from "@/components/kit/link-button"
import { StatusChip } from "@/components/kit/status-chip"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { describeError } from "@/lib/api"
import { demoApi } from "@/app/demo/_lib/api"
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
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)

  const tone = runtime.maintenanceMode
    ? "warn"
    : runtime.failed > 0
      ? "danger"
      : runtime.degraded > 0
        ? "warn"
        : "ok"

  const label = runtime.maintenanceMode
    ? "Maintenance"
    : runtime.failed > 0
      ? "Degraded"
      : "Nominal"

  const detail = runtime.maintenanceMode
    ? "writes paused"
    : runtime.failed + runtime.degraded > 0
      ? `${runtime.failed + runtime.degraded} issues`
      : `${runtime.healthy} healthy`

  async function runAction(action: "toggle-maintenance" | "health-check") {
    setBusy(true)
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
        type: action === "toggle-maintenance" && next.maintenanceMode ? "warning" : "success",
      })
    } catch (err) {
      toast.add({
        title: "Runtime action failed",
        description: describeError(err),
        type: "error",
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <StatusChip
      tone={tone}
      label={label}
      detail={detail}
      busy={busy}
      open={open}
      onOpenChange={setOpen}
      accessibleLabel={`Workspace runtime: ${label} (${detail}). Open controls.`}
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
            disabled={busy}
            onClick={() => void runAction("health-check")}
          >
            <RefreshCwIcon data-icon="inline-start" aria-hidden />
            Probe now
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void runAction("toggle-maintenance")}
          >
            <WrenchIcon data-icon="inline-start" aria-hidden />
            {runtime.maintenanceMode ? "End maintenance" : "Maintenance"}
          </Button>
          <LinkButton href="/demo/items?attention=1" variant="outline">
            <ActivityIcon data-icon="inline-start" aria-hidden />
            Issues
          </LinkButton>
        </>
      }
    >
      <dl className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-2.5 text-xs tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Healthy</dt>
          <dd className="font-medium text-foreground">{runtime.healthy}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Degraded</dt>
          <dd className="font-medium text-warn-fg">{runtime.degraded}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Failed</dt>
          <dd className="font-medium text-danger-fg">{runtime.failed}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Paused</dt>
          <dd className="font-medium text-muted-foreground">{runtime.paused}</dd>
        </div>
      </dl>
    </StatusChip>
  )
}
