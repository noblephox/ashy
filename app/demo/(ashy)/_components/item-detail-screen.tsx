"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  ActivityIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  Trash2Icon,
} from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import { demoEntities } from "@/app/demo/_lib/entities"
import { ITEM_STATUS } from "@/app/demo/_lib/filters"
import { LEVELS, LOAD_WARN, loadTone } from "@/app/demo/_lib/levels"
import type {
  RoutingRule,
  WorkspaceItem,
} from "@/app/demo/_lib/store"
import { ShowAllButton, useCapped } from "@/components/kit/capped-list"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { CopyButton } from "@/components/kit/copy-button"
import { SetCrumb } from "@/components/kit/crumbs"
import { CutText } from "@/components/kit/cut-text"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { Meter, MeterStack } from "@/components/kit/meter"
import { useWayBack } from "@/components/kit/nav-trail"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageHeader, Section } from "@/components/kit/page-header"
import { SecretField } from "@/components/kit/secret-field"
import { BigNumber } from "@/components/kit/stat"
import { EmptyState } from "@/components/kit/states"
import {
  StatusBadge,
  statusOf,
  TONE_ICON,
  TONE_INK,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toastUndo } from "@/components/kit/undo-toast"
import { Alert, AlertAction, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/components/ui/toast"
import { ActivityFeed } from "@/components/widgets/activity-feed"
import { useActionBusy } from "@/hooks/use-pending-phase"
import { describeError } from "@/lib/api"
import { DASH, decimal, plural, withUnit } from "@/lib/format"

const LIST = { href: "/demo/items", label: "Items" }

/**
 * Strictly read-only View screen (`/demo/items/[id]`):
 * - Main column: General, Runtime & scheduling, Routing policy (`CodeBlock`).
 * - Right rail: Metadata (`DefinitionList` + resource `MeterStack`) +
 *   Credentials (`SecretField` + inline runtime/checksum metadata).
 * - Full-width `Recent activity` section below `MainAside`.
 */
export function ItemDetailScreen({
  initial,
  relatedRules = [],
}: {
  initial: WorkspaceItem
  relatedRules?: RoutingRule[]
}) {
  const router = useRouter()
  const [prevInitial, setPrevInitial] = useState(initial)
  const [item, setItem] = useState(initial)
  if (initial !== prevInitial) {
    setPrevInitial(initial)
    setItem(initial)
  }
  const back = useWayBack(LIST)
  const action = useActionBusy()
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function togglePause() {
    try {
      const next = await action.run("pause", async () =>
        item.status === "paused"
          ? demoApi.resumeItem(item.id)
          : demoApi.pauseItem(item.id)
      )
      if (!next) return
      setItem(next)
      router.refresh()
      toast.add({
        title:
          next.status === "paused"
            ? `Paused ${next.name}`
            : `Resumed ${next.name}`,
        type: "success",
      })
    } catch (err) {
      toast.add({
        title: `Could not ${item.status === "paused" ? "resume" : "pause"} ${item.name}`,
        description: describeError(err),
        type: "error",
      })
    }
  }

  async function remove() {
    await action.run(
      "delete",
      async () => {
        await demoApi.deleteItem(item.id)
        toastUndo({
          title: `Deleted ${item.name}`,
          onUndo: async () => {
            await demoApi.restoreItem(item.id)
            router.refresh()
            router.push(`/demo/items/${item.id}`)
          },
        })
        back.leave()
      },
      // ConfirmDialog already enforces MIN_ACTION_MS around onConfirm.
      { minMs: 0 }
    )
  }

  const eventCount = item.events.length
  const events = useCapped(item.events, 5)
  // Why it is failed or degraded: its newest event of that level.
  const { tone: trouble } = ITEM_STATUS[item.status]
  const reason =
    trouble === "danger" || trouble === "warn"
      ? item.events.find((event) => LEVELS[event.kind].tone === trouble)
      : undefined
  const ReasonIcon = TONE_ICON[trouble]
  const checksum = `sha256:9d4f2c8b7a1e305f6a82d1c4e9b703a5f2d8e1c6b4a907d3${item.id.slice(-3)}`

  return (
    <>
      <SetCrumb segment={item.id} label={item.name} />
      <PageHeader
        title={item.name}
        mono
        copy="name"
        back={LIST}
        meta={
          <>
            <StatusBadge look={statusOf(ITEM_STATUS, item.status)} />
            <Tag>{item.category}</Tag>
          </>
        }
        actions={[
          {
            label: item.status === "paused" ? "Resume" : "Pause",
            icon: item.status === "paused" ? PlayIcon : PauseIcon,
            busy: action.busy === "pause",
            onSelect: () => togglePause(),
          },
          {
            label: "Delete",
            icon: Trash2Icon,
            destructive: true,
            busy: action.busy === "delete",
            onSelect: () => setConfirmDelete(true),
          },
          {
            label: "Edit",
            icon: PencilIcon,
            href: `/demo/items/${item.id}/edit`,
            main: true,
          },
        ]}
      />

      <CardStack>
        <Facts
          items={[
            {
              label: "Throughput",
              value: <BigNumber value={item.throughput} suffix="/min" />,
            },
            {
              label: "p95 latency",
              value: withUnit(item.latencyMs, "ms"),
            },
            {
              label: "Error rate",
              value: `${decimal(item.errorRate, 2)}%`,
              tone: loadTone(item.errorRate, LOAD_WARN.errorRate),
            },
            {
              label: "Updated",
              value: <Time iso={item.updatedAt} mode="ago" />,
            },
          ]}
        />

        {reason ? (
          <Alert role="note">
            <ReasonIcon aria-hidden className={TONE_INK[trouble]} />
            <AlertTitle>{reason.summary}</AlertTitle>
            <AlertAction className="text-xs text-muted-foreground">
              <Time iso={reason.at} mode="ago" />
            </AlertAction>
          </Alert>
        ) : null}

        <MainAside
          width="md"
          label="Item metadata"
          aside={
            <>
              <Card>
                <CardHeader>
                  <CardTitle as="h2">Metadata</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <DefinitionList columns={2}>
                    <Definition
                      label="ID"
                      mono
                      valueClassName="whitespace-nowrap"
                    >
                      {item.id}
                    </Definition>
                    <Definition label="Owner">
                      <span>{item.owner}</span>
                    </Definition>
                    <Definition label="Created" span>
                      <Time iso={item.createdAt} />
                    </Definition>
                  </DefinitionList>

                  <Separator />

                  <MeterStack>
                    <Meter
                      variant="inline"
                      label="CPU"
                      value={item.cpuPct}
                      max={100}
                      warnAt={LOAD_WARN.cpu / 100}
                    />
                    <Meter
                      variant="inline"
                      label="Memory"
                      value={item.memPct}
                      max={100}
                      warnAt={LOAD_WARN.memory / 100}
                    />
                  </MeterStack>

                  {relatedRules.length > 0 ? (
                    <>
                      <Separator />
                      <DefinitionList columns={1}>
                        <Definition label="Attached rules">
                          <OverflowList
                            noun="rules"
                            texts={relatedRules.map((rule) => rule.name)}
                          >
                            {relatedRules.map((rule) => (
                              <demoEntities.Chip
                                key={rule.id}
                                to={{ kind: "rule", id: rule.id }}
                              >
                                {rule.name}
                              </demoEntities.Chip>
                            ))}
                          </OverflowList>
                        </Definition>
                      </DefinitionList>
                    </>
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle as="h2">Credentials</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <DefinitionList columns={1}>
                    <Definition label="Webhook secret">
                      <SecretField
                        id="view-webhook-secret"
                        label="Webhook secret"
                        value={item.webhookSecret}
                      />
                    </Definition>
                  </DefinitionList>
                  <Separator />
                  <DefinitionList columns={1}>
                    <Definition label="Runtime" mono>
                      worker-3.2 · linux/amd64
                    </Definition>
                    <Definition label="Checksum" mono>
                      <span className="inline-flex max-w-full min-w-0 items-center gap-1.5">
                        <CutText className="min-w-0">{checksum}</CutText>
                        <CopyButton
                          value={checksum}
                          label="checksum"
                          size="icon-xs"
                        />
                      </span>
                    </Definition>
                  </DefinitionList>
                </CardContent>
              </Card>
            </>
          }
        >
          {/* Card 1: General (Name/Category live in header, Owner in aside) */}
          <Card>
            <CardHeader>
              <CardTitle as="h2">General</CardTitle>
            </CardHeader>
            <CardContent>
              <DefinitionList columns={1}>
                <Definition label="Tags" span>
                  <OverflowList noun="tags" texts={item.tags} empty={DASH}>
                    {item.tags.map((tag) => (
                      <Tag key={tag}>{tag}</Tag>
                    ))}
                  </OverflowList>
                </Definition>
                <Definition
                  label="Description"
                  span
                  valueClassName="max-w-prose"
                >
                  {item.description || DASH}
                </Definition>
              </DefinitionList>
            </CardContent>
          </Card>

          {/* Card 2: Runtime & scheduling */}
          <Card>
            <CardHeader>
              <CardTitle as="h2">Runtime &amp; scheduling</CardTitle>
            </CardHeader>
            <CardContent>
              <DefinitionList columns={3}>
                <Definition label="Concurrency" valueClassName="tabular-nums">
                  {plural(item.concurrency, "worker")}
                </Definition>
                <Definition label="Timeout" valueClassName="tabular-nums">
                  {withUnit(item.timeoutMs, "ms")}
                </Definition>
                <Definition label="Sample rate">
                  <Meter
                    variant="inline"
                    label="Sample rate"
                    hideLabel
                    value={item.sampleRate}
                    max={100}
                  />
                </Definition>
                <Definition label="Auto-retry">
                  {item.autoRetry ? "Enabled" : "Disabled"}
                </Definition>
                <Definition label="Maintenance date">
                  <Time iso={item.maintenanceDate} />
                </Definition>
                <Definition label="Next run (UTC)">
                  {/* A paused item keeps the date for Resume, but will not run. */}
                  <Time iso={item.status === "paused" ? "" : item.nextRunAt} />
                </Definition>
              </DefinitionList>
            </CardContent>
          </Card>

          {/* Card 3: Routing policy (read-only CodeBlock with inline copy) */}
          <Card>
            <CardHeader>
              <CardTitle as="h2">Routing policy</CardTitle>
            </CardHeader>
            <CardContent>
              <CodeBlock size="sm">
                <CodeBlockHeader>
                  <CodeBlockTitle translate="no">policy.json</CodeBlockTitle>
                  <CodeBlockActions>
                    <CopyButton
                      value={item.policyJson}
                      label="JSON policy"
                      size="icon-xs"
                    />
                  </CodeBlockActions>
                </CodeBlockHeader>
                <CodeBlockContent lineNumbers>
                  {item.policyJson}
                </CodeBlockContent>
              </CodeBlock>
            </CardContent>
          </Card>
        </MainAside>
      </CardStack>

      <Section title="Recent activity" note={plural(eventCount, "event")}>
        <Card>
          <CardContent>
            <div className="grid gap-4">
              <ActivityFeed
                label="Recent events"
                empty={
                  <EmptyState
                    icon={ActivityIcon}
                    title="No recent events"
                    description="Status changes and operator actions for this item will appear here."
                  />
                }
                items={events.shown.map((event) => {
                  const { tone, label } = LEVELS[event.kind]
                  return {
                    key: event.id,
                    icon: TONE_ICON[tone],
                    tone,
                    level: label,
                    title: event.summary,
                    detail: `by ${event.actor}`,
                    when: <Time iso={event.at} mode="ago" />,
                  }
                })}
              />
              <ShowAllButton capped={events} noun="events" />
            </div>
          </CardContent>
        </Card>
      </Section>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${item.name}?`}
        description={
          relatedRules.length > 0
            ? `This removes the item from active workspace views and affects ${plural(relatedRules.length, "attached rule")} (${relatedRules.map((r) => r.name).join(", ")}).`
            : "This removes the item from active workspace views."
        }
        typeToConfirm={relatedRules.length > 0 ? item.name : undefined}
        action="Delete"
        destructive
        onConfirm={remove}
      />
    </>
  )
}
