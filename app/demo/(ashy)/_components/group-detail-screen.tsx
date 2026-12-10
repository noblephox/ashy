"use client"

import { useState } from "react"
import {
  ArrowRightIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  RefreshCwIcon,
} from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import { fleetEntities, GROUP_STATUS_MAP } from "@/app/demo/_lib/fleet-entities"
import type { AlertGroup } from "@/app/demo/_lib/fleet-types"
import { SetCrumb } from "@/components/kit/crumbs"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { MainAside } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { Meter } from "@/components/kit/meter"
import { PageHeader } from "@/components/kit/page-header"
import {
  StatusBadge,
  defineStatuses,
  statusOf,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/components/ui/toast"
import { describeError } from "@/lib/api"
import { DASH, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

const REEVAL_STATUS_MAP = defineStatuses<AlertGroup["reEvalJob"]["status"]>({
  idle: { label: "Idle", tone: "neutral" },
  running: { label: "Running", tone: "info" },
  done: { label: "Completed", tone: "ok" },
})

/**
 * Strictly read-only View screen (`/demo/groups/[id]`) matching
 * `GroupFormScreen`'s section structure and field order.
 */
export function GroupDetailScreen({ initial }: { initial: AlertGroup }) {
  const [prevInitial, setPrevInitial] = useState(initial)
  const [group, setGroup] = useState<AlertGroup>(initial)
  if (initial !== prevInitial) {
    setPrevInitial(initial)
    setGroup(initial)
  }

  const [reEvaluating, setReEvaluating] = useState(false)
  // The list's bulk actions, for this one group.
  const [switching, setSwitching] = useState(false)
  async function setStatus(action: "active" | "paused") {
    setSwitching(true)
    try {
      await fleetApi.bulkGroups([group.id], action)
      const updated = await fleetApi.group(group.id)
      setGroup(updated)
      toast.add({
        title: `${action === "active" ? "Activated" : "Paused"} ${updated.name}`,
        type: "success",
      })
    } catch (err) {
      toast.add({
        title: `Could not ${action === "active" ? "activate" : "pause"} the group`,
        description: describeError(err),
        type: "error",
      })
    } finally {
      setSwitching(false)
    }
  }

  async function handleReEval() {
    setReEvaluating(true)
    try {
      const updated = await fleetApi.reEvalGroup(group.id)
      setGroup(updated)
      toast.add({
        title: `Re-evaluated ${updated.name}`,
        description: `${formatNumber(updated.matchedStreams)} streams evaluated under ${updated.policyName}.`,
        type: "success",
      })
    } catch (err) {
      toast.add({
        title: "Re-evaluation failed",
        description: describeError(err),
        type: "error",
      })
    } finally {
      setReEvaluating(false)
    }
  }

  const aside = (
    <Card>
      <CardHeader>
        <CardTitle>Health &amp; coverage</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <DefinitionList columns={1}>
          <Definition label="Health">
            <span
              className={cn(
                "font-medium tabular-nums",
                group.healthPct < 85
                  ? "text-danger-fg"
                  : group.healthPct < 95
                    ? "text-warn-fg"
                    : "text-foreground"
              )}
            >
              {group.healthPct.toFixed(1)}%
            </span>
          </Definition>
          <Definition label="Matched streams">
            <span className="tabular-nums">
              {formatNumber(group.matchedStreams)}
            </span>
          </Definition>
          <Definition label="Open incidents">
            <span
              className={cn(
                "tabular-nums",
                group.openIncidents > 0
                  ? "font-medium text-danger-fg"
                  : "text-muted-foreground"
              )}
            >
              {formatNumber(group.openIncidents)}
            </span>
          </Definition>
          <Definition label="Updated">
            <Time iso={group.updatedAt} mode="ago" />
          </Definition>
        </DefinitionList>

        <Separator />

        <LinkButton
          href={`/demo/reports/groups/${group.id}`}
          variant="outline"
          className="w-full justify-between"
        >
          <span>Group health report</span>
          <ArrowRightIcon aria-hidden />
        </LinkButton>
      </CardContent>
    </Card>
  )

  return (
    <div className="grid gap-6">
      <SetCrumb segment={group.id} label={group.name} />
      <PageHeader
        title={group.name}
        back={{ href: "/demo/groups", label: "Alert groups" }}
        meta={<StatusBadge look={statusOf(GROUP_STATUS_MAP, group.status)} />}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={switching || group.status === "expired"}
              onClick={() =>
                void setStatus(group.status === "active" ? "paused" : "active")
              }
            >
              {group.status === "active" ? (
                <>
                  <PauseIcon aria-hidden />
                  Pause
                </>
              ) : (
                <>
                  <PlayIcon aria-hidden />
                  Activate
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={reEvaluating}
              onClick={() => void handleReEval()}
            >
              <RefreshCwIcon
                data-slot={reEvaluating ? "spinner" : undefined}
                className={reEvaluating ? "animate-spin" : undefined}
                aria-hidden
              />
              {reEvaluating ? "Re-evaluating..." : "Re-evaluate"}
            </Button>
            <LinkButton
              href={`/demo/groups/${group.id}/edit`}
              variant="outline"
            >
              <PencilIcon aria-hidden />
              Edit
            </LinkButton>
          </>
        }
      />

      <MainAside width="sm" aside={aside} label="Health and coverage">
        <div className="grid gap-6">
          {/* Card 1: Scope & routing (matches GroupFormScreen Card 1) */}
          <Card>
            <CardHeader>
              <CardTitle>Scope &amp; routing</CardTitle>
            </CardHeader>
            <CardContent>
              <DefinitionList columns={2}>
                <Definition label="Name" span>
                  {group.name}
                </Definition>
                <Definition label="Description" span>
                  {group.description || DASH}
                </Definition>
                <Definition label="Region">
                  <Tag className="font-mono">
                    {group.region === "ALL" ? "All regions" : group.region}
                  </Tag>
                </Definition>
                <Definition label="Status">
                  {GROUP_STATUS_MAP[group.status].label}
                </Definition>
                <Definition label="Policy">
                  <fleetEntities.Chip
                    to={{ kind: "policy", id: group.policyId }}
                  >
                    {group.policyName}
                  </fleetEntities.Chip>
                </Definition>
                <Definition label="Owner">{group.owner}</Definition>
                <Definition label="Service kinds" span>
                  {group.serviceKinds.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {group.serviceKinds.map((kind) => (
                        <Tag key={kind} className="font-mono">
                          {kind}
                        </Tag>
                      ))}
                    </div>
                  ) : (
                    DASH
                  )}
                </Definition>
                <Definition label="Channels" span>
                  {group.channels.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {group.channels.map((channel) => (
                        <Tag key={channel} className="font-mono">
                          {channel}
                        </Tag>
                      ))}
                    </div>
                  ) : (
                    DASH
                  )}
                </Definition>
                <Definition label="Excluded carve-outs" span>
                  {group.excludedServices.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {group.excludedServices.map((svc) => (
                        <Tag key={svc} className="font-mono">
                          {svc}
                        </Tag>
                      ))}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">None</span>
                  )}
                </Definition>
                <Definition label="Expiry (UTC)" span>
                  {group.expiresAt ? (
                    <Time iso={group.expiresAt} mode="stamp" />
                  ) : (
                    <span className="text-muted-foreground">No expiry</span>
                  )}
                </Definition>
              </DefinitionList>
            </CardContent>
          </Card>

          {/* Card 2: Re-evaluation job */}
          <Card>
            <CardHeader>
              <CardTitle>Re-evaluation job</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Meter
                label="Evaluation progress"
                value={group.reEvalJob.progress}
                max={100}
                format={(n) => `${n}%`}
              />
              <DefinitionList columns={2}>
                <Definition label="Job status">
                  <StatusBadge
                    look={statusOf(REEVAL_STATUS_MAP, group.reEvalJob.status)}
                  />
                </Definition>
                <Definition label="Job ID" valueClassName="font-mono text-xs">
                  {group.reEvalJob.id}
                </Definition>
                <Definition label="Last run">
                  <Time
                    iso={group.reEvalJob.startedAt}
                    mode="stamp"
                    empty="Not yet run"
                  />
                </Definition>
                <Definition label="Updated">
                  <Time iso={group.updatedAt} mode="ago" />
                </Definition>
              </DefinitionList>
            </CardContent>
          </Card>
        </div>
      </MainAside>
    </div>
  )
}
