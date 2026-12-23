"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ActivityIcon,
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
import { healthClass, healthTone } from "@/app/demo/_lib/levels"
import { ActionButton } from "@/components/kit/action-button"
import { CappedList } from "@/components/kit/capped-list"
import { SetCrumb } from "@/components/kit/crumbs"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageHeader, Section } from "@/components/kit/page-header"
import { EmptyState } from "@/components/kit/states"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress"
import { toast } from "@/components/ui/toast"
import { MoreIcon } from "@/components/ui/more-icon"
import { EntityRow } from "@/components/widgets/entity-row"
import { useActionBusy } from "@/hooks/use-pending-phase"
import { describeError } from "@/lib/api"
import {
  DASH,
  compact,
  decimal,
  plural,
  withUnit,
} from "@/lib/format"
import { cn } from "@/lib/utils"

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
  const router = useRouter()
  const [prevInitial, setPrevInitial] = useState(initial)
  const [group, setGroup] = useState<AlertGroup>(initial)
  if (initial !== prevInitial) {
    setPrevInitial(initial)
    setGroup(initial)
  }

  const action = useActionBusy()

  // A group still in its first evaluation was never paused: it activates.
  const resumeVerb = group.status === "evaluating" ? "Activate" : "Resume"

  // Pause this alert group, or start it again.
  async function setStatus(target: "active" | "paused") {
    try {
      const updated = await action.run("status", async () => {
        await fleetApi.bulkGroups([group.id], target)
        return fleetApi.group(group.id)
      })
      if (!updated) return
      setGroup(updated)
      router.refresh()
      toast.add({
        title: `${target === "active" ? `${resumeVerb}d` : "Paused"} ${updated.name}`,
        type: "success",
      })
    } catch (err) {
      toast.add({
        title: `Could not ${target === "active" ? resumeVerb.toLowerCase() : "pause"} ${group.name}`,
        description: describeError(err),
        type: "error",
      })
    }
  }

  async function handleReEval() {
    try {
      const updated = await action.run("reeval", () =>
        fleetApi.reEvalGroup(group.id)
      )
      if (!updated) return
      setGroup(updated)
      router.refresh()
      toast.add({
        title: `Re-evaluated ${updated.name}`,
        description: `${plural(updated.matchedStreams, "stream")} evaluated under ${updated.policyName}.`,
        type: "success",
      })
    } catch (err) {
      toast.add({
        title: `Could not re-evaluate ${group.name}`,
        description: describeError(err),
        type: "error",
      })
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
        <DefinitionList columns={2}>
          <Definition label="Job status">
            <StatusBadge look={statusOf(REEVAL_STATUS_MAP, job.status)} />
          </Definition>
          <Definition label="Job ID" mono>
            {job.id}
          </Definition>
          <Definition label="Last run" span>
            <Time iso={job.startedAt} />
          </Definition>
        </DefinitionList>
      </CardContent>
    </Card>
  )

  return (
    <>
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
              className="max-sm:hidden"
            >
              <BarChart3Icon data-icon="inline-start" aria-hidden />
              Health report
            </LinkButton>
            <ActionButton
              type="button"
              variant="outline"
              className="max-sm:hidden"
              icon={<RefreshCwIcon />}
              busy={action.busy === "reeval"}
              disabled={
                group.status === "expired" ||
                (action.busy !== null && action.busy !== "reeval")
              }
              onClick={() => void handleReEval()}
            >
              Re-evaluate
            </ActionButton>
            <ActionButton
              type="button"
              variant="outline"
              className="max-sm:hidden"
              icon={group.status === "active" ? <PauseIcon /> : <PlayIcon />}
              busy={action.busy === "status"}
              disabled={
                group.status === "expired" ||
                (action.busy !== null && action.busy !== "status")
              }
              onClick={() =>
                void setStatus(group.status === "active" ? "paused" : "active")
              }
            >
              {group.status === "active" ? "Pause" : resumeVerb}
            </ActionButton>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="sm:hidden"
                    aria-label="More group actions"
                  />
                }
              >
                <MoreIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  render={<Link href={`/demo/reports/groups/${group.id}`} />}
                >
                  <BarChart3Icon aria-hidden />
                  Health report
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={
                    group.status === "expired" || action.busy !== null
                  }
                  onClick={() => void handleReEval()}
                >
                  <RefreshCwIcon aria-hidden />
                  Re-evaluate
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={
                    group.status === "expired" || action.busy !== null
                  }
                  onClick={() =>
                    void setStatus(
                      group.status === "active" ? "paused" : "active"
                    )
                  }
                >
                  {group.status === "active" ? (
                    <PauseIcon aria-hidden />
                  ) : (
                    <PlayIcon aria-hidden />
                  )}
                  {group.status === "active" ? "Pause" : resumeVerb}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
              tone: healthTone(group.healthPct),
            },
            {
              label: "Matched streams",
              value: group.matchedStreams,
            },
            {
              label: "Incidents",
              value: group.openIncidents,
              tone: group.openIncidents > 0 ? "danger" : "muted",
            },
            {
              label: "Updated",
              value: <Time iso={group.updatedAt} mode="ago" />,
            },
          ]}
        />

        <MainAside width="md" aside={aside} label="Re-evaluation job">
          <Card>
            <CardHeader>
              <CardTitle as="h2">Scope &amp; routing</CardTitle>
            </CardHeader>
            <CardContent>
              <DefinitionList columns={4}>
                <Definition
                  label="Description"
                  span
                  valueClassName="max-w-prose"
                >
                  {group.description || DASH}
                </Definition>
                <Definition label="Region">
                  <Tag mono={group.region !== "ALL"}>
                    {group.region === "ALL" ? "All regions" : group.region}
                  </Tag>
                </Definition>
                {/* The one long name: two of the four columns, so it is not cut. */}
                <Definition label="Policy" className="@[42rem]:col-span-2">
                  <fleetEntities.Chip
                    to={{ kind: "policy", id: group.policyId }}
                  >
                    {group.policyName}
                  </fleetEntities.Chip>
                </Definition>
                <Definition label="Owner">{group.owner}</Definition>
                <Definition label="Service kinds">
                  <OverflowList
                    noun="service kinds"
                    texts={group.serviceKinds}
                    empty={DASH}
                  >
                    {group.serviceKinds.map((kind) => (
                      <Tag key={kind}>{kind}</Tag>
                    ))}
                  </OverflowList>
                </Definition>
                <Definition label="Channels">
                  <OverflowList
                    noun="channels"
                    texts={group.channels}
                    empty={DASH}
                  >
                    {group.channels.map((channel) => (
                      <Tag key={channel} mono>
                        {channel}
                      </Tag>
                    ))}
                  </OverflowList>
                </Definition>
                <Definition label="Expires (UTC)">
                  <Time iso={group.expiresAt} />
                </Definition>
                {group.excludedServices.length > 0 ? (
                  <Definition label="Excluded services">
                    <OverflowList
                      noun="excluded services"
                      texts={group.excludedServices}
                    >
                      {group.excludedServices.map((svc) => (
                        <Tag key={svc} mono>
                          {svc}
                        </Tag>
                      ))}
                    </OverflowList>
                  </Definition>
                ) : null}
              </DefinitionList>
            </CardContent>
          </Card>
        </MainAside>
      </CardStack>

      <Section
        title="Matched streams"
        note={plural(streams.length, "stream")}
      >
        <CappedList<ReportStream>
          items={streams}
          cap={6}
          noun="streams"
          moreHref={`/demo/reports/groups/${group.id}`}
          moreLabel="Open health report"
          getKey={(stream) => stream.id}
          aria-label="Matched streams"
          empty={
            <EmptyState
              icon={ActivityIcon}
              title="No matched streams"
              description="Streams matching this group's region and service filters will appear here."
            />
          }
          renderItem={(stream) => (
            <EntityRow
              href={`/demo/reports/streams/${stream.id}`}
              name={stream.name}
              mono
              badges={
                <>
                  <StatusBadge
                    look={statusOf(FLEET_LEVEL_STATUSES, stream.level)}
                  />
                  {/* The region is already the name's first word. */}
                  <Tag>{stream.kind}</Tag>
                </>
              }
              facts={[
                `${decimal(stream.errorRate24h, 2)}% errors`,
                `p95 ${withUnit(stream.p95Ms, "ms")}`,
                stream.records24h === 1
                  ? "1 record"
                  : `${compact(stream.records24h)} records`,
              ]}
            >
              <span
                className={cn(
                  "text-sm font-medium tabular-nums",
                  healthClass(stream.healthPct)
                )}
              >
                <span className="sr-only">Health </span>
                {decimal(stream.healthPct, 1)}%
              </span>
            </EntityRow>
          )}
        />
      </Section>
    </>
  )
}
