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
import { LEVELS } from "@/app/demo/_lib/levels"
import type {
  ItemEvent,
  RoutingRule,
  WorkspaceItem,
} from "@/app/demo/_lib/store"
import { ActionButton } from "@/components/kit/action-button"
import { CappedList } from "@/components/kit/capped-list"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { CopyButton } from "@/components/kit/copy-button"
import { SetCrumb } from "@/components/kit/crumbs"
import { CutText } from "@/components/kit/cut-text"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { Meter, MeterStack } from "@/components/kit/meter"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageHeader, Section } from "@/components/kit/page-header"
import { SecretField } from "@/components/kit/secret-field"
import { BigNumber } from "@/components/kit/stat"
import { EmptyState } from "@/components/kit/states"
import {
  StatusBadge,
  statusOf,
  TONE_CLASS,
  TONE_ICON,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toastUndo } from "@/components/kit/undo-toast"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/components/ui/toast"
import { useActionBusy } from "@/hooks/use-pending-phase"
import { describeError } from "@/lib/api"
import { DASH, decimal, plural, withUnit } from "@/lib/format"
import { cn } from "@/lib/utils"

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/** An event's level as an icon tile: the icon and word of its badge elsewhere. */
function EventLevel({ level }: { level: ItemEvent["kind"] }) {
  const { tone, label } = LEVELS[level]
  const Icon = TONE_ICON[tone]
  return (
    <span
      className={cn(
        "relative grid size-6 place-items-center rounded-full border",
        TONE_CLASS[tone]
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      <span className="sr-only">{label}</span>
    </span>
  )
}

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
        router.refresh()
        router.replace("/demo/items")
      },
      // ConfirmDialog already enforces MIN_ACTION_MS around onConfirm.
      { minMs: 0 }
    )
  }

  const eventCount = item.events.length
  const checksum = `sha256:9d4f2c8b7a1e305f6a82d1c4e9b703a5f2d8e1c6b4a907d3${item.id.slice(-3)}`

  return (
    <>
      <SetCrumb segment={item.id} label={item.name} />
      <PageHeader
        title={item.name}
        mono
        back={{ href: "/demo/items", label: "Items" }}
        meta={
          <>
            <StatusBadge look={statusOf(ITEM_STATUS, item.status)} />
            <Tag>{item.category}</Tag>
            <CopyButton value={item.name} label="name" size="icon-xs" />
          </>
        }
        actions={
          <>
            <ActionButton
              type="button"
              variant="outline"
              icon={item.status === "paused" ? <PlayIcon /> : <PauseIcon />}
              busy={action.busy === "pause"}
              disabled={action.busy !== null && action.busy !== "pause"}
              onClick={() => void togglePause()}
            >
              {item.status === "paused" ? "Resume" : "Pause"}
            </ActionButton>
            <ActionButton
              type="button"
              variant="destructive"
              icon={<Trash2Icon />}
              busy={action.busy === "delete"}
              disabled={action.busy !== null && action.busy !== "delete"}
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </ActionButton>
            <LinkButton href={`/demo/items/${item.id}/edit`} variant="default">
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
              label: "Throughput",
              value: <BigNumber value={item.throughput} suffix="/min" />,
            },
            {
              label: "p95 latency",
              value: withUnit(item.latencyMs, "ms"),
            },
            { label: "Error rate", value: `${decimal(item.errorRate, 2)}%` },
            {
              label: "Updated",
              value: <Time iso={item.updatedAt} mode="ago" />,
            },
          ]}
        />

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
                      <span className="inline-flex items-center gap-2">
                        <Avatar size="sm">
                          <AvatarFallback>
                            {initials(item.owner)}
                          </AvatarFallback>
                        </Avatar>
                        <span>{item.owner}</span>
                      </span>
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
                      warnAt={0.75}
                    />
                    <Meter
                      variant="inline"
                      label="Memory"
                      value={item.memPct}
                      max={100}
                      warnAt={0.8}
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
                  <Time iso={item.nextRunAt} />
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
        <CappedList<ItemEvent>
          items={item.events}
          cap={5}
          noun="events"
          getKey={(ev) => ev.id}
          aria-label="Recent events"
          empty={
            <EmptyState
              icon={ActivityIcon}
              title="No recent events"
              description="Status changes and operator actions for this item will appear here."
            />
          }
          renderItem={(ev) => (
            <Item variant="row" size="sm">
              <ItemMedia>
                <EventLevel level={ev.kind} />
              </ItemMedia>
              <ItemContent className="min-w-0">
                <ItemTitle>
                  <span className="line-clamp-2 min-w-0">{ev.summary}</span>
                </ItemTitle>
                <ItemDescription>by {ev.actor}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Time
                  iso={ev.at}
                  mode="ago"
                  className="shrink-0 text-xs text-muted-foreground"
                />
              </ItemActions>
            </Item>
          )}
        />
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
