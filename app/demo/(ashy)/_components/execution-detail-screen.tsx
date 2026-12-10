"use client"

import { useMemo, useState } from "react"
import { CheckCircle2Icon, CheckIcon, RotateCcwIcon } from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"

import {
  FLEET_LEVEL_STATUSES,
  fleetEntities,
} from "@/app/demo/_lib/fleet-entities"
import type {
  ExecutionShard,
  FleetExecution,
} from "@/app/demo/_lib/fleet-types"
import { CopyButton } from "@/components/kit/copy-button"
import { SetCrumb } from "@/components/kit/crumbs"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { Disclosure } from "@/components/kit/disclosure"
import { Facts } from "@/components/kit/facts"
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
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { toast } from "@/components/ui/toast"
import { describeError } from "@/lib/api"
import { decimal, dur, formatNumber, plural } from "@/lib/format"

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
  const [busy, setBusy] = useState<"ack" | "replay" | null>(null)
  async function act(action: "ack" | "replay") {
    setBusy(action)
    try {
      await fleetApi.bulkExecutions([execution.key], action)
      setExecution(await fleetApi.execution(execution.region, execution.key))
      toast.add({
        title:
          action === "ack"
            ? `Acknowledged ${execution.key}`
            : `Queued replay for ${execution.key}`,
        type: "success",
      })
    } catch (err) {
      toast.add({
        title:
          action === "ack" ? "Could not acknowledge" : "Could not queue replay",
        description: describeError(err),
        type: "error",
      })
    } finally {
      setBusy(null)
    }
  }
  const shardColumns = useMemo<Columns<ExecutionShard>>(
    () => [
      {
        accessorKey: "partition",
        header: "Part",
        meta: {
          width: "w-16",
          priority: 1,
          hideable: false,
        },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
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
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">
            {row.original.host}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        meta: {
          width: "w-28",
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
        cell: ({ row }) => formatNumber(row.original.records),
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
        cell: ({ row }) => `${formatNumber(row.original.p95Ms)} ms`,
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
            <Tag>{execution.key}</Tag>
            <CopyButton
              value={execution.key}
              label="execution key"
              size="icon-xs"
            />
          </>
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={busy !== null || !execution.unjudged}
              onClick={() => void act("ack")}
            >
              <CheckIcon aria-hidden />
              {execution.unjudged ? "Acknowledge" : "Acknowledged"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy !== null}
              onClick={() => void act("replay")}
            >
              <RotateCcwIcon aria-hidden />
              Queue replay
            </Button>
          </>
        }
      />

      <Facts
        items={[
          { label: "Region", value: execution.region },
          { label: "Kind", value: execution.kind },
          { label: "Tier", value: execution.tier },
          { label: "Source", value: execution.source },
          { label: "Records", value: formatNumber(execution.records) },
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
        description={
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
          <Card>
            <CardContent className="pt-2">
              <Accordion defaultValue={[execution.firedChecks[0].slug]}>
                {execution.firedChecks.map((chk) => (
                  <AccordionItem key={chk.slug} value={chk.slug}>
                    <AccordionTrigger className="items-center gap-3">
                      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <StatusBadge
                          look={statusOf(FLEET_LEVEL_STATUSES, chk.level)}
                        />
                        <span className="truncate font-medium">
                          {chk.label}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground tabular-nums">
                          {chk.reading} ({chk.threshold})
                        </span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="grid gap-3 pt-1">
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

      <div className="overflow-clip surface">
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel defaultSize="55%" minSize="35%">
            <div className="grid min-w-0 gap-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-base font-semibold">
                  Shard breakdown
                </h2>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {plural(execution.shards.length, "partition")}
                </span>
              </div>
              <DataTable<ExecutionShard>
                label="Execution shards"
                columns={shardColumns}
                data={execution.shards}
                getRowId={shardRowId}
                urlState
                pageSize={10}
                showPageSize={false}
                empty="No shard metrics recorded."
              />
            </div>
          </ResizablePanel>

          <ResizableHandle withHandle />

          <ResizablePanel defaultSize="45%" minSize="30%">
            <div className="grid min-w-0 gap-4 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-base font-semibold">
                  Raw execution metrics
                </h2>
                <CopyButton
                  value={execution.metricsJson}
                  label="raw execution metrics"
                  size="icon-xs"
                />
              </div>

              <CodeBlock size="sm">
                <CodeBlockContent lineNumbers>
                  {execution.metricsJson}
                </CodeBlockContent>
              </CodeBlock>

              <Disclosure
                summary="Alert group links"
                meta={plural(execution.groupIds.length, "group")}
                defaultOpen
              >
                {execution.groupIds.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {execution.groupIds.map((gid, idx) => (
                      <fleetEntities.Chip
                        key={gid}
                        to={{ kind: "group", id: gid }}
                      >
                        {execution.groupNames[idx] ?? gid}
                      </fleetEntities.Chip>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Not matched by any alert group.
                  </p>
                )}
              </Disclosure>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  )
}
