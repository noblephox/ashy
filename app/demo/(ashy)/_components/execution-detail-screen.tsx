"use client"

import { useMemo, useState } from "react"
import { CheckIcon, RotateCcwIcon } from "lucide-react"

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
import { levelRank } from "@/app/demo/_lib/levels"
import { ActionButton } from "@/components/kit/action-button"
import { CopyButton } from "@/components/kit/copy-button"
import { SetCrumb } from "@/components/kit/crumbs"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { Facts } from "@/components/kit/facts"
import { NameLine } from "@/components/kit/name-line"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageHeader, Section } from "@/components/kit/page-header"
import { BigNumber } from "@/components/kit/stat"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { CardStack, MainAside } from "@/components/kit/layout"
import { Separator } from "@/components/ui/separator"
import { Time } from "@/components/kit/time"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import { DASH, decimal, dur, num, plural, withUnit } from "@/lib/format"
import { DEFAULT_SORT, sortOption } from "@/lib/sort-options"

const shardRowId = (row: ExecutionShard) => row.id

const SHARD_SORT_OPTIONS = [
  DEFAULT_SORT,
  sortOption("partition", "Partition", "number"),
  sortOption("-partition", "Partition", "number"),
  sortOption("host", "Host"),
  sortOption("status", "Level", "level"),
  sortOption("-records", "Records", "number"),
  sortOption("-errorRate", "Errors", "number"),
  sortOption("-p95Ms", "p95", "number"),
  sortOption("-durationSec", "Duration", "duration"),
]

/** Keys already rendered in PageHeader or Facts, omitted from Raw execution metrics. */
const REDUNDANT_METRIC_KEYS = new Set([
  "execution_key",
  "region",
  "service",
  "tier",
  "source",
  "records_emitted",
  "error_rate_pct",
  "duration_sec",
])

const METRIC_ORDER = [
  "partitions",
  "cpu_avg_pct",
  "mem_peak_mb",
  "policy_eval_ms",
] as const

const METRIC_LABELS: Record<string, string> = {
  partitions: "Partitions",
  cpu_avg_pct: "Avg CPU",
  mem_peak_mb: "Peak memory",
  policy_eval_ms: "Policy eval",
}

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
          kind === "ack"
            ? `Could not acknowledge ${execution.key}`
            : "Could not queue replay",
        description: describeError(err),
        type: "error",
      })
    }
  }
  const rawMetrics = useMemo<Record<string, unknown>>(() => {
    const parsed = JSON.parse(execution.metricsJson) as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (REDUNDANT_METRIC_KEYS.has(key)) continue
      if (key === "cpu_avg_pct" && typeof value === "number") {
        out[key] = `${num(value)}%`
      } else if (key === "mem_peak_mb" && typeof value === "number") {
        out[key] = withUnit(value, "MB")
      } else if (key === "policy_eval_ms" && typeof value === "number") {
        out[key] = withUnit(value, "ms")
      } else {
        out[key] = value
      }
    }
    return out
  }, [execution.metricsJson])
  const metricFacts = useMemo(() => {
    const ordered = [
      ...METRIC_ORDER.filter((key) => Object.hasOwn(rawMetrics, key)),
      ...Object.keys(rawMetrics)
        .filter((key) => !(METRIC_ORDER as readonly string[]).includes(key))
        .sort(),
    ]
    return ordered.map((key) => {
      const value = rawMetrics[key]
      return {
        label: METRIC_LABELS[key] ?? key,
        value:
          typeof value === "number"
            ? num(value)
            : typeof value === "boolean"
              ? value
                ? "Yes"
                : "No"
              : String(value ?? DASH),
      }
    })
  }, [rawMetrics])
  const shardColumns = useMemo<Columns<ExecutionShard>>(
    () => [
      {
        accessorKey: "partition",
        header: "Partition",
        meta: {
          width: "fit",
          priority: 1,
          hideable: false,
        },
        cell: ({ row }) => (
          <span
            translate="no"
            className="font-mono text-xs leading-5 text-muted-foreground tabular-nums"
          >
            #{row.original.partition}
          </span>
        ),
      },
      {
        accessorKey: "host",
        header: "Host",
        meta: {
          minWidth: 160,
          grow: 2,
          priority: 1,
          hideable: false,
          wrap: "truncate",
        },
        cell: ({ row }) => <NameLine mono>{row.original.host}</NameLine>,
      },
      {
        accessorKey: "status",
        header: "Level",
        sortFn: (a, b) =>
          levelRank(a.original.status) - levelRank(b.original.status),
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
          minWidth: 96,
          grow: 1,
          align: "end",
          priority: 2,
        },
        cell: ({ row }) => <BigNumber value={row.original.records} />,
      },
      {
        accessorKey: "errorRate",
        header: "Errors",
        meta: {
          minWidth: 80,
          grow: 0.8,
          align: "end",
          priority: 2,
        },
        cell: ({ row }) => `${decimal(row.original.errorRate, 2)}%`,
      },
      {
        accessorKey: "p95Ms",
        header: "p95",
        meta: {
          minWidth: 80,
          grow: 0.8,
          align: "end",
          priority: 3,
        },
        cell: ({ row }) => withUnit(row.original.p95Ms, "ms"),
      },
      {
        accessorKey: "durationSec",
        header: "Duration",
        meta: {
          minWidth: 96,
          grow: 1,
          align: "end",
          priority: 4,
        },
        cell: ({ row }) => dur(row.original.durationSec),
      },
    ],
    []
  )

  const figures = (
    <Facts
      items={[
        { label: "Region", value: execution.region, mono: true },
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
  )
  const alertGroups = (lines: number) => (
    <OverflowList
      lines={lines}
      noun="alert groups"
      texts={execution.groupIds.map(
        (gid, idx) => execution.groupNames[idx] ?? gid
      )}
      empty="Not matched by any alert group"
    >
      {execution.groupIds.map((gid, idx) => (
        <fleetEntities.Chip key={gid} to={{ kind: "group", id: gid }}>
          {execution.groupNames[idx] ?? gid}
        </fleetEntities.Chip>
      ))}
    </OverflowList>
  )
  // Without a fired check there is no evidence to stand beside the metrics:
  // they are a strip, not a rail next to a hole.
  const quiet = execution.firedChecks.length === 0

  return (
    <>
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

      {quiet ? (
        <>
          {figures}
          <Section
            title="Metrics"
            actions={
              <CopyButton
                value={execution.metricsJson}
                label="raw execution metrics"
                text="Copy JSON"
                variant="outline"
              />
            }
          >
            <Facts
              items={[
                { label: "Fired checks", value: "None" },
                ...metricFacts,
                { label: "Alert groups", wide: true, value: alertGroups(1) },
              ]}
            />
          </Section>
        </>
      ) : (
        <CardStack>
          {figures}
          <MainAside
            label="Execution metrics"
            aside={
              <Card>
                <CardHeader>
                  <CardTitle as="h2">Metrics</CardTitle>
                  <CardAction>
                    <CopyButton
                      value={execution.metricsJson}
                      label="raw execution metrics"
                    />
                  </CardAction>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <DefinitionList columns={2}>
                    {metricFacts.map((metric) => (
                      <Definition key={metric.label} label={metric.label}>
                        {metric.value}
                      </Definition>
                    ))}
                  </DefinitionList>
                  <Separator />
                  <DefinitionList columns={1}>
                    <Definition label="Alert groups">
                      {alertGroups(2)}
                    </Definition>
                  </DefinitionList>
                </CardContent>
              </Card>
            }
          >
            {execution.firedChecks.length === 1 ? (
              (() => {
                const chk = execution.firedChecks[0]
                return (
                  <Card>
                    <CardHeader>
                      <CardTitle as="h2">
                        <span
                          data-badge-size="regular"
                          className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
                        >
                          <StatusBadge
                            look={statusOf(FLEET_LEVEL_STATUSES, chk.level)}
                          />
                          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span>{chk.label}</span>
                            <span className="text-xs font-normal text-muted-foreground tabular-nums">
                              {chk.reading} ({chk.threshold})
                            </span>
                          </span>
                        </span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-3">
                      <p className="text-sm text-muted-foreground">
                        {chk.summary}
                      </p>
                      <CodeBlock size="sm">
                        <CodeBlockHeader>
                          <CodeBlockTitle translate="no">
                            {chk.slug}.json
                          </CodeBlockTitle>
                          <CodeBlockActions>
                            <CopyButton
                              value={chk.payloadJson}
                              label={`${chk.label} payload`}
                              size="icon-xs"
                            />
                          </CodeBlockActions>
                        </CodeBlockHeader>
                        <CodeBlockContent lineNumbers className="max-h-72">
                          {chk.payloadJson}
                        </CodeBlockContent>
                      </CodeBlock>
                    </CardContent>
                  </Card>
                )
              })()
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle as="h2">
                    {plural(execution.firedChecks.length, "fired check")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Accordion defaultValue={[execution.firedChecks[0].slug]}>
                    {execution.firedChecks.map((chk) => (
                      <AccordionItem key={chk.slug} value={chk.slug}>
                        <AccordionTrigger>
                          <span
                            data-badge-size="regular"
                            className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1"
                          >
                            <StatusBadge
                              look={statusOf(FLEET_LEVEL_STATUSES, chk.level)}
                            />
                            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span className="font-medium">{chk.label}</span>
                              <span className="text-xs font-normal text-muted-foreground tabular-nums">
                                {chk.reading} ({chk.threshold})
                              </span>
                            </span>
                          </span>
                        </AccordionTrigger>
                        <AccordionContent className="grid gap-3">
                          <p className="text-sm text-muted-foreground">
                            {chk.summary}
                          </p>
                          <CodeBlock size="sm">
                            <CodeBlockHeader>
                              <CodeBlockTitle translate="no">
                                {chk.slug}.json
                              </CodeBlockTitle>
                              <CodeBlockActions>
                                <CopyButton
                                  value={chk.payloadJson}
                                  label={`${chk.label} payload`}
                                  size="icon-xs"
                                />
                              </CodeBlockActions>
                            </CodeBlockHeader>
                            <CodeBlockContent lineNumbers className="max-h-72">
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
          </MainAside>
        </CardStack>
      )}

      <Section
        title="Partition breakdown"
        note={plural(execution.shards.length, "partition")}
      >
        <DataTable<ExecutionShard>
          label="Execution partitions"
          columns={shardColumns}
          data={execution.shards}
          getRowId={shardRowId}
          urlState
          sortOptions={SHARD_SORT_OPTIONS}
          columnsKey={EXECUTION_SHARDS_TABLE_KEY}
          density="compact"
          pageSize={10}
          showPageSize={false}
          empty="No partition metrics recorded."
        />
      </Section>
    </>
  )
}
