"use client"

import { useState } from "react"
import {
  BarChart3Icon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  RefreshCwIcon,
} from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  fleetEntities,
  FLEET_LEVEL_STATUSES,
  GROUP_STATUS_MAP,
} from "@/app/demo/_lib/fleet-entities"
import type { AlertGroup, ReportStream } from "@/app/demo/_lib/fleet-types"
import { SetCrumb } from "@/components/kit/crumbs"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { PageHeader, Section } from "@/components/kit/page-header"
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
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { EntityRow } from "@/components/widgets/entity-row"
import { describeError } from "@/lib/api"
import { DASH, decimal, formatNumber, plural, withUnit } from "@/lib/format"

const REEVAL_STATUS_MAP = defineStatuses<AlertGroup["reEvalJob"]["status"]>({
  idle: { label: "Idle", tone: "neutral" },
  running: { label: "Running", tone: "info", busy: true },
  done: { label: "Completed", tone: "ok" },
})

/**
 * Strictly read-only View screen (`/demo/groups/[id]`): the key numbers as
 * facts, `GroupFormScreen`'s fields in one card (less the name and status the
 * header shows), and the re-evaluation job at the side.
 */
export function GroupDetailScreen({
  initial,
  streams = [],
}: {
  initial: AlertGroup
  streams?: ReportStream[]
}) {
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
        <CardTitle as="h2">Re-evaluation job</CardTitle>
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
          <Definition label="Job ID" valueClassName="font-mono">
            {job.id}
          </Definition>
          <Definition label="Last run">
            <Time iso={job.startedAt} />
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
            <LinkButton
              href={`/demo/reports/groups/${group.id}`}
              variant="outline"
            >
              <BarChart3Icon data-icon="inline-start" aria-hidden />
              Health report
            </LinkButton>
            <Button
              type="button"
              variant="outline"
              disabled={reEvaluating}
              focusableWhenDisabled
              aria-busy={reEvaluating || undefined}
              onClick={() => void handleReEval()}
            >
              {reEvaluating ? (
                <Spinner data-icon="inline-start" aria-hidden />
              ) : (
                <RefreshCwIcon data-icon="inline-start" aria-hidden />
              )}
              {reEvaluating ? "Re-evaluating..." : "Re-evaluate"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={switching || group.status === "expired"}
              focusableWhenDisabled
              aria-busy={switching || undefined}
              onClick={() =>
                void setStatus(group.status === "active" ? "paused" : "active")
              }
            >
              {switching ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden />
                  {group.status === "active" ? "Pausing..." : "Activating..."}
                </>
              ) : group.status === "active" ? (
                <>
                  <PauseIcon data-icon="inline-start" aria-hidden />
                  Pause
                </>
              ) : (
                <>
                  <PlayIcon data-icon="inline-start" aria-hidden />
                  Activate
                </>
              )}
            </Button>
            <LinkButton
              href={`/demo/groups/${group.id}/edit`}
              variant="default"
            >
              <PencilIcon data-icon="inline-start" aria-hidden />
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
              value: `${decimal(group.healthPct, 1)}%`,
              tone:
                group.healthPct < 85
                  ? "danger"
                  : group.healthPct < 95
                    ? "warn"
                    : "default",
            },
            {
              label: "Matched streams",
              value: formatNumber(group.matchedStreams),
            },
            {
              label: "Open incidents",
              value: formatNumber(group.openIncidents),
              tone: group.openIncidents > 0 ? "danger" : "muted",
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
              <CardTitle as="h2">Scope &amp; routing</CardTitle>
            </CardHeader>
            <CardContent>
              <DefinitionList columns={3}>
                <Definition label="Description" span>
                  {group.description || DASH}
                </Definition>
                <Definition label="Region">
                  <Tag mono={group.region !== "ALL"}>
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
                <Definition label="Owner">{group.owner}</Definition>
                <Definition label="Service kinds">
                  {group.serviceKinds.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {group.serviceKinds.map((kind) => (
                        <Tag key={kind}>{kind}</Tag>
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
                        <Tag key={channel} mono>
                          {channel}
                        </Tag>
                      ))}
                    </div>
                  ) : (
                    DASH
                  )}
                </Definition>
                <Definition label="Expires (UTC)">
                  <Time iso={group.expiresAt} />
                </Definition>
                {group.excludedServices.length > 0 ? (
                  <Definition
                    label="Excluded carve-outs"
                    span={group.excludedServices.length > 4}
                  >
                    <div className="flex flex-wrap gap-1.5">
                      {group.excludedServices.map((svc) => (
                        <Tag key={svc} mono>
                          {svc}
                        </Tag>
                      ))}
                    </div>
                  </Definition>
                ) : null}
              </DefinitionList>
            </CardContent>
          </Card>
        </MainAside>

        {streams.length > 0 ? (
          <Section
            title="Matched streams"
            note={plural(streams.length, "stream")}
          >
            <ul className="min-w-0 divide-y divide-border overflow-clip surface">
              {streams.map((stream) => (
                <li key={stream.id}>
                  <EntityRow
                    href={`/demo/reports/streams/${stream.id}`}
                    name={stream.name}
                    mono
                    badges={
                      <>
                        <StatusBadge
                          look={statusOf(FLEET_LEVEL_STATUSES, stream.level)}
                        />
                        <Tag mono>{stream.region}</Tag>
                        <Tag>{stream.kind}</Tag>
                      </>
                    }
                    facts={[
                      `${decimal(stream.errorRate24h, 2)}% errors`,
                      `p95 ${withUnit(stream.p95Ms, "ms")}`,
                      `${formatNumber(stream.records24h)} records`,
                    ]}
                  >
                    <span className="text-sm font-medium tabular-nums">
                      {decimal(stream.healthPct, 1)}%
                    </span>
                  </EntityRow>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </CardStack>
    </div>
  )
}
