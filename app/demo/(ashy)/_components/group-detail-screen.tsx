"use client"

import { useState } from "react"
import {
  ChartColumnIcon,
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
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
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
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress"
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
 * Strictly read-only View screen (`/demo/groups/[id]`): the key numbers as
 * facts, `GroupFormScreen`'s fields in one card (less the name and status the
 * header shows), and the re-evaluation job at the side.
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

  const job = group.reEvalJob
  const aside = (
    <Card>
      <CardHeader>
        <CardTitle>Re-evaluation job</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {job.status === "running" ? (
          <Progress value={job.progress}>
            <ProgressLabel>Evaluation progress</ProgressLabel>
            <ProgressValue />
          </Progress>
        ) : null}
        <DefinitionList columns={1}>
          <Definition label="Job status">
            <StatusBadge look={statusOf(REEVAL_STATUS_MAP, job.status)} />
          </Definition>
          <Definition label="Job ID" valueClassName="font-mono text-xs">
            {job.id}
          </Definition>
          <Definition label="Last run">
            <Time iso={job.startedAt} empty="Not yet run" />
          </Definition>
        </DefinitionList>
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
              href={`/demo/reports/groups/${group.id}`}
              variant="outline"
            >
              <ChartColumnIcon aria-hidden />
              Health report
            </LinkButton>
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

      <CardStack>
        <Facts
          items={[
            {
              label: "Health",
              value: (
                <span
                  className={cn(
                    group.healthPct < 85
                      ? "text-danger-fg"
                      : group.healthPct < 95
                        ? "text-warn-fg"
                        : undefined
                  )}
                >
                  {group.healthPct.toFixed(1)}%
                </span>
              ),
            },
            {
              label: "Matched streams",
              value: formatNumber(group.matchedStreams),
            },
            {
              label: "Open incidents",
              value: (
                <span
                  className={
                    group.openIncidents > 0
                      ? "text-danger-fg"
                      : "text-muted-foreground"
                  }
                >
                  {formatNumber(group.openIncidents)}
                </span>
              ),
            },
            {
              label: "Updated",
              value: <Time iso={group.updatedAt} mode="ago" />,
            },
          ]}
        />

        <MainAside width="sm" aside={aside} label="Re-evaluation job">
          <Card>
            <CardHeader>
              <CardTitle>Scope &amp; routing</CardTitle>
            </CardHeader>
            <CardContent>
              <DefinitionList columns={2}>
                <Definition label="Description" span>
                  {group.description || DASH}
                </Definition>
                <Definition label="Region">
                  <Tag className="font-mono">
                    {group.region === "ALL" ? "All regions" : group.region}
                  </Tag>
                </Definition>
                <Definition label="Policy">
                  <fleetEntities.Chip
                    to={{ kind: "policy", id: group.policyId }}
                  >
                    {group.policyName}
                  </fleetEntities.Chip>
                </Definition>
                <Definition label="Service kinds">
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
                <Definition label="Channels">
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
                <Definition label="Excluded carve-outs">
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
                <Definition label="Expiry (UTC)">
                  {group.expiresAt ? (
                    <Time iso={group.expiresAt} />
                  ) : (
                    <span className="text-muted-foreground">No expiry</span>
                  )}
                </Definition>
                <Definition label="Owner">{group.owner}</Definition>
              </DefinitionList>
            </CardContent>
          </Card>
        </MainAside>
      </CardStack>
    </div>
  )
}
