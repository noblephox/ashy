"use client"

import { useMemo, useState } from "react"
import { CheckCircle2Icon, CheckIcon, RotateCcwIcon } from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"

import {
  EXECUTION_SHARDS_TABLE_KEY,
  FLEET_LEVEL_STATUSES,
  fleetEntities,
} from "@/app/demo/_lib/fleet-entities"
import type {
  ExecutionShard,
  FleetExecution,
} from "@/app/demo/_lib/fleet-types"
import { ActionButton } from "@/components/kit/action-button"
import { CopyButton } from "@/components/kit/copy-button"
import { SetCrumb } from "@/components/kit/crumbs"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { Disclosure } from "@/components/kit/disclosure"
import { Facts } from "@/components/kit/facts"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader, Section } from "@/components/kit/page-header"
import { EmptyState } from "@/components/kit/states"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Card, CardContent } from "@/components/ui/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import { toast } from "@/components/ui/toast"
import { useActionBusy } from "@/hooks/use-pending-phase"
import { describeError } from "@/lib/api"
import { decimal, dur, plural, withUnit } from "@/lib/format"
import { BigNumber } from "@/components/kit/stat"

const shardRowId = (row: ExecutionShard) => row.id

export function ExecutionDetailScreen({
  execution: initial,
}: {
  execution: FleetExecution
}) {
  const [prevInitial, setPrevInitial] = useState(initial)
  const [execution, setExecution] = useState(initial)
  if (initial !== prevInitial) {
    setPrevInitial(initial)
    setExecution(initial)
  }
  // The list's bulk actions, for this one execution.
  const action = useActionBusy()
  async function act(kind: "ack" | "replay") {
    try {
      const updated = await action.run(kind, async () => {
        await fleetApi.bulkExecutions([execution.key], kind)
        return fleetApi.execution(execution.region, execution.key)
      })
      if (!updated) return
      setExecution(updated)
      toast.add({
        title:
          kind === "ack"
            ? `Acknowledged ${execution.key}`
            : `Queued replay for ${execution.key}`,
        type: "success",
      })
    } catch (err) {
      toast.add({
        title:
          kind === "ack" ? "Could not acknowledge" : "Could not queue replay",
        description: describeError(err),
        type: "error",
      })
    }
  }
  const metricCount = useMemo(
    () => Object.keys(JSON.parse(execution.metricsJson)).length,
    [execution.metricsJson]
  )
  const shardColumns = useMemo<Columns<ExecutionShard>>(
    () => [
      {
        accessorKey: "partition",
        header: "Part",
        meta: {
          width: "w-20",
          priority: 1,
          hideable: false,
        },
        cell: ({ row }) => (
          <span className="font-mono text-muted-foreground tabular-nums">
            #{row.original.partition}
          </span>
        ),
      },
      {
        accessorKey: "host",
        header: "Host",
        meta: {
          minWidth: 140,
          priority: 1,
          hideable: false,
          wrap: "truncate",
        },
        cell: ({ row }) => <NameLine mono>{row.original.host}</NameLine>,
      },
      {
        accessorKey: "status",
        header: "Level",
        meta: {
          width: "fit",
          priority: 1,
        },
        cell: ({ row }) => (
          <StatusBadge
            look={statusOf(FLEET_LEVEL_STATUSES, row.original.status)}
          />
        ),
      },
      {
        accessorKey: "records",
        header: "Records",
        meta: {
          width: "w-24",
          align: "end",
          priority: 2,
        },
        cell: ({ row }) => <BigNumber value={row.original.records} />,
      },
      {
        accessorKey: "errorRate",
        header: "Errors",
        meta: {
          width: "w-20",
          align: "end",
          priority: 2,
        },
        cell: ({ row }) => `${decimal(row.original.errorRate, 2)}%`,
      },
      {
        accessorKey: "p95Ms",
        header: "p95",
        meta: {
          width: "w-20",
          align: "end",
          priority: 3,
        },
        cell: ({ row }) => withUnit(row.original.p95Ms, "ms"),
      },
      {
        accessorKey: "durationSec",
        header: "Duration",
        meta: {
          width: "w-24",
          align: "end",
          priority: 4,
        },
        cell: ({ row }) => dur(row.original.durationSec),
      },
    ],
    []
  )

  return (
    <div className="grid gap-6">
      <SetCrumb
        segment={execution.key}
        label={`${execution.service} · ${execution.key}`}
      />

      <PageHeader
        title={execution.service}
        mono
        back={{ href: "/demo/executions", label: "Executions" }}
        meta={
          <>
            <StatusBadge
              look={statusOf(FLEET_LEVEL_STATUSES, execution.level)}
            />
            <span className="inline-flex max-w-full min-w-0 items-center gap-1.5">
              <Tag mono>{execution.key}</Tag>
              <CopyButton
                value={execution.key}
                label="execution key"
                size="icon-xs"
              />
            </span>
          </>
        }
        actions={
          <>
            <ActionButton
              type="button"
              variant="outline"
              icon={<RotateCcwIcon />}
              busy={action.busy === "replay"}
              disabled={action.busy !== null && action.busy !== "replay"}
              onClick={() => void act("replay")}
            >
              Queue replay
            </ActionButton>
            <ActionButton
              type="button"
              variant="default"
              icon={<CheckIcon />}
              busy={action.busy === "ack"}
              disabled={
                !execution.unjudged ||
                (action.busy !== null && action.busy !== "ack")
              }
              onClick={() => void act("ack")}
            >
              {execution.unjudged ? "Acknowledge" : "Acknowledged"}
            </ActionButton>
          </>
        }
      />

      <Facts
        items={[
          { label: "Region", value: execution.region },
          { label: "Kind", value: execution.kind },
          { label: "Tier", value: execution.tier },
          { label: "Source", value: execution.source },
          { label: "Records", value: execution.records },
          {
            label: "Error rate",
            value: `${decimal(execution.errorRate, 2)}%`,
          },
          { label: "Duration", value: dur(execution.durationSec) },
          {
            label: "Fired",
            value: <Time iso={execution.firedAt} mode="slot" />,
          },
        ]}
      />

      <Section
        title="Fired check evidence"
        note={
          execution.firedChecks.length > 0
            ? plural(execution.firedChecks.length, "fired check")
            : undefined
        }
      >
        {execution.firedChecks.length === 0 ? (
          <EmptyState
            icon={CheckCircle2Icon}
            title="All checks passed"
            description="No policy thresholds were breached during this execution."
          />
        ) : (
          // The rows carry the card's own 16px, so every edge is the same.
          <Card className="py-0">
            <CardContent>
              <Accordion defaultValue={[execution.firedChecks[0].slug]}>
                {execution.firedChecks.map((chk) => (
                  <AccordionItem key={chk.slug} value={chk.slug}>
                    <AccordionTrigger className="items-center gap-3 py-4">
                      <span
                        data-badge-size="regular"
                        className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                      >
                        <StatusBadge
                          look={statusOf(FLEET_LEVEL_STATUSES, chk.level)}
                        />
                        <span className="truncate font-medium">
                          {chk.label}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {chk.reading} ({chk.threshold})
                        </span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="grid gap-3 pb-4">
                      <p className="text-sm text-muted-foreground">
                        {chk.summary}
                      </p>
                      <CodeBlock size="sm">
                        <CodeBlockHeader>
                          <CodeBlockTitle>{chk.slug}.json</CodeBlockTitle>
                          <CodeBlockActions>
                            <CopyButton
                              value={chk.payloadJson}
                              label={`${chk.label} payload`}
                              size="icon-xs"
                            />
                          </CodeBlockActions>
                        </CodeBlockHeader>
                        <CodeBlockContent lineNumbers>
                          {chk.payloadJson}
                        </CodeBlockContent>
                      </CodeBlock>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        )}
      </Section>

      <Section
        title="Shard breakdown"
        note={plural(execution.shards.length, "partition")}
      >
        <DataTable<ExecutionShard>
          label="Execution shards"
          columns={shardColumns}
          data={execution.shards}
          getRowId={shardRowId}
          urlState
          columnsKey={EXECUTION_SHARDS_TABLE_KEY}
          pageSize={10}
          showPageSize={false}
          empty="No shard metrics recorded."
        />
      </Section>

      <Section title="Alert groups">
        {execution.groupIds.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {execution.groupIds.map((gid, idx) => (
              <fleetEntities.Chip key={gid} to={{ kind: "group", id: gid }}>
                {execution.groupNames[idx] ?? gid}
              </fleetEntities.Chip>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Not matched by any alert group.
          </p>
        )}
      </Section>

      <Disclosure
        summary="Raw execution metrics"
        meta={plural(metricCount, "value")}
      >
        <CodeBlock size="sm">
          <CodeBlockHeader>
            <CodeBlockTitle>{execution.key}.json</CodeBlockTitle>
            <CodeBlockActions>
              <CopyButton
                value={execution.metricsJson}
                label="raw execution metrics"
                size="icon-xs"
              />
            </CodeBlockActions>
          </CodeBlockHeader>
          <CodeBlockContent lineNumbers>
            {execution.metricsJson}
          </CodeBlockContent>
        </CodeBlock>
      </Disclosure>
    </div>
  )
}
